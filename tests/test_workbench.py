import io
import json
from concurrent.futures import ThreadPoolExecutor
from itertools import pairwise
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from api.feedback import export_feedback
from api.guide import GuideUnavailable
from api.main import create_app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    url = f"sqlite:///{(tmp_path / 'lesson.db').as_posix()}"
    with TestClient(create_app(url)) as browser:
        browser.post("/api/session").raise_for_status()
        yield browser


def trial(client, activity, key=None):
    return client.post(
        "/api/attempts", json={"request_id": key or str(uuid4()), "activity": activity}
    )


LAB = {"module": "lab", "volts": 5, "ohms": 330, "links": [True, True, True], "forward": True}
OBSERVATION = {"module": "explore", "principle": "electromagnetism"}
DIAGNOSIS = {"module": "investigate", "cause": "lead-a-open", "evidence": ["current", "lead-a"]}


@pytest.mark.parametrize(
    ("changes", "expected", "passed"),
    [
        ({}, "9.09 mA", True),
        ({"links": [True, False, True]}, "0.00 mA", False),
        ({"forward": False}, "0.00 mA", False),
        ({"volts": 2}, "0.00 mA", False),
        ({"volts": 12, "ohms": 100}, "100.00 mA", False),
    ],
)
def test_preview_matches_saved_circuit_and_does_not_write(client, changes, expected, passed):
    inputs = LAB | changes
    preview = client.post("/api/lab/preview", json=inputs).json()
    assert preview["readings"]["Current"] == expected
    assert preview["passed"] is passed
    assert client.post("/api/session").json()["progress"]["total"] == 0
    assert trial(client, inputs).json()["attempt"]["result"] == preview


def test_journey_reuses_own_lab_run_and_retains_earlier_success(client):
    trial(client, OBSERVATION).raise_for_status()
    lab = trial(client, LAB).json()["attempt"]
    assembly = {"module": "construct", "slots": ["housing", "armature", "cap"], "shaft_angle": 0}
    trial(client, assembly).raise_for_status()
    run = {
        "module": "what-if",
        "model": "motor",
        "setting": 9,
        "prediction": "rise",
        "lab_run": lab["id"],
    }
    predicted = trial(client, run).json()["attempt"]["result"]
    assert predicted["passed"] and predicted["plot"]["baseline"][0] == 5
    assert predicted["readings"]["Reference"] == "1909.9 rpm"
    trial(client, DIAGNOSIS).raise_for_status()
    trial(client, assembly | {"shaft_angle": 90}).raise_for_status()
    profile = client.post("/api/session").json()["progress"]
    assert len(profile["completed"]) == 5
    assert profile["total"] == 6
    assert not profile["latest"]["construct"]["result"]["passed"]
    assert profile["completed"]["construct"]["inputs"]["shaft_angle"] == 0


def test_notebook_is_per_browser_and_baselines_are_owned(client):
    saved = trial(client, LAB).json()["attempt"]["id"]
    client.cookies.clear()
    assert trial(client, LAB).status_code == 401
    assert client.post("/api/session").json()["progress"]["history"] == []
    assert (
        trial(
            client,
            {
                "module": "what-if",
                "model": "motor",
                "setting": 8,
                "prediction": "rise",
                "lab_run": saved,
            },
        ).status_code
        == 422
    )


def test_concurrent_retry_is_one_attempt_and_conflicting_reuse_is_rejected(client):
    key = str(uuid4())
    with ThreadPoolExecutor(max_workers=3) as pool:
        codes = list(pool.map(lambda _: trial(client, OBSERVATION, key).status_code, range(3)))
    assert codes == [200, 200, 200]
    assert client.post("/api/session").json()["progress"]["total"] == 1
    assert trial(client, OBSERVATION | {"principle": "gravity"}, key).status_code == 409


def test_feedback_concurrent_retries_export_one_report_without_altering_notebook(
    client, monkeypatch, capsys
):
    notebook = trial(client, LAB).json()["progress"]
    key = str(uuid4())
    report = {
        "request_id": key,
        "page": "lab",
        "category": "issue",
        "comment": "  I couldn't tell which wire was selected.  ",
    }
    with ThreadPoolExecutor(max_workers=3) as pool:
        responses = list(pool.map(lambda _: client.post("/api/feedback", json=report), range(3)))
    for response in responses:
        assert response.status_code == 200
        assert response.json() == {"id": key}
    conflict = client.post("/api/feedback", json=report | {"comment": "Different issue"})
    assert conflict.status_code == 409
    assert client.post("/api/session").json()["progress"] == notebook

    monkeypatch.setenv("DATABASE_URL", str(client.app.state.engine.url))
    export_feedback()
    saved = json.loads(capsys.readouterr().out)
    assert saved.pop("recorded_at").endswith("+00:00")
    assert saved == {
        "id": key,
        "page": "lab",
        "category": "issue",
        "rating": None,
        "comment": "I couldn't tell which wire was selected.",
    }


def test_quick_feedback_requires_a_session_but_accepts_a_rating_on_its_own(client):
    report = {
        "request_id": str(uuid4()),
        "page": "overview",
        "category": "experience",
        "rating": 5,
    }
    assert client.post("/api/feedback", json=report).status_code == 200
    client.cookies.clear()
    assert client.post("/api/feedback", json=report).status_code == 401


@pytest.mark.parametrize(
    "changes",
    [
        {"rating": None},
        {"rating": True},
        {"rating": 6},
        {"page": "unknown"},
        {"comment": "x" * 1201},
        {"category": "idea", "rating": None, "comment": "  "},
        {"category": "issue", "comment": "An issue with an unexpected rating"},
    ],
)
def test_feedback_rejects_invalid_reports(client, changes):
    report = {"request_id": str(uuid4()), "page": "lab", "category": "experience", "rating": 5}
    assert client.post("/api/feedback", json=report | changes).status_code == 422


def test_investigation_requires_root_cause_and_supporting_evidence(client):
    for change in [
        {"evidence": ["current", "current"]},
        {"evidence": ["lead-a"]},
        {"cause": "dead-supply"},
    ]:
        assert not trial(client, DIAGNOSIS | change).json()["attempt"]["result"]["passed"]
    assert trial(client, DIAGNOSIS).json()["attempt"]["result"]["passed"]


def test_resistor_prediction_and_input_boundaries(client):
    run = {"module": "what-if", "model": "resistor", "setting": 40, "prediction": "fall"}
    outcome = trial(client, run).json()["attempt"]["result"]
    assert (
        outcome["passed"]
        and outcome["plot"]["baseline"] == [20, 600]
        and outcome["plot"]["trial"] == [40, 300]
    )
    assert not trial(client, run | {"setting": 20, "prediction": "same"}).json()["attempt"][
        "result"
    ]["passed"]
    for invalid in [
        run | {"setting": 0},
        LAB | {"ohms": 0},
        LAB | {"links": [True]},
        {"module": "construct", "slots": ["cap", "cap", None], "shaft_angle": 0},
    ]:
        assert trial(client, invalid).status_code == 422


def test_guide_without_credentials_never_pretends_to_recognise_an_image(client):
    assert not client.post("/api/session").json()["gemini"]
    assert client.post("/api/hints/lab").json()["source"] == "Field guide"
    assert (
        client.post(
            "/api/explore/image", content=b"unused", headers={"content-type": "image/png"}
        ).status_code
        == 503
    )


def test_image_validation_and_guide_failure(tmp_path):
    class StubGuide:
        key = "enabled-for-test"

        def __init__(self):
            self.received = []

        async def explain(self, prompt, image=None):
            if image is None:
                raise GuideUnavailable
            self.received.append(image)
            return "This looks like a small electric motor."

    guide = StubGuide()
    with TestClient(
        create_app(f"sqlite:///{(tmp_path / 'vision.db').as_posix()}", guide)
    ) as client:
        client.post("/api/session")
        binary = io.BytesIO()
        Image.new("RGB", (4, 4)).save(binary, format="PNG")
        headers = {"content-type": "image/png"}
        assert (
            client.post("/api/explore/image", content=b"invalid", headers=headers).status_code
            == 422
        )
        assert (
            client.post(
                "/api/explore/image", content=b"x" * (4 * 1024 * 1024 + 1), headers=headers
            ).status_code
            == 413
        )
        assert not guide.received
        assert (
            client.post("/api/explore/image", content=binary.getvalue(), headers=headers).json()[
                "source"
            ]
            == "Gemini"
        )
        assert (
            len(guide.received) == 1 and Image.open(io.BytesIO(guide.received[0])).format == "JPEG"
        )
        assert client.post("/api/hints/lab").json()["source"] == "Field guide"
        assert client.post("/api/session").json()["progress"]["total"] == 0


def test_completed_trials_survive_notebook_pagination(client):
    passed = trial(client, LAB).json()["attempt"]
    for _ in range(13):
        trial(client, LAB | {"forward": False}).raise_for_status()
    profile = client.post("/api/session").json()["progress"]
    assert profile["total"] == 14 and len(profile["history"]) == 12
    assert all(not attempt["result"]["passed"] for attempt in profile["history"])
    assert profile["completed"]["lab"]["id"] == passed["id"]
    assert profile["latest"]["lab"] == profile["history"][0]


@pytest.mark.parametrize(
    ("model", "setting", "unit"), [("motor", 0, "rpm"), ("motor", 9, "rpm"), ("resistor", 40, "mA")]
)
def test_3d_preview_matches_saved_model_without_recording_a_trial(client, model, setting, unit):
    controls = {"model": model, "setting": setting}
    preview = client.post("/api/what-if/preview", json=controls)
    preview.raise_for_status()
    assert preview.json()["unit"] == unit
    assert client.post("/api/session").json()["progress"]["total"] == 0
    saved = trial(client, controls | {"module": "what-if", "prediction": "rise"}).json()["attempt"]
    assert round(preview.json()["value"], 3) == saved["result"]["plot"]["trial"][1]
    assert client.post("/api/what-if/preview", json=controls | {"setting": -1}).status_code == 422


@pytest.mark.parametrize(
    ("red", "black", "changes", "expected"),
    [
        ("positive", "negative", {}, 5.0),
        ("resistor-in", "resistor-out", {}, 3.0),
        ("led-in", "led-out", {}, 2.0),
        ("resistor-out", "resistor-in", {}, -3.0),
        ("negative", "negative", {}, 0.0),
        ("led-in", "led-out", {"forward": False}, 5.0),
        ("resistor-in", "resistor-out", {"links": [False, False, False]}, 0.0),
        ("resistor-in", "negative", {"links": [False, False, False]}, None),
        ("positive", "negative", {"links": [False, False, False]}, 5.0),
    ],
)
def test_voltmeter_measures_between_selected_contacts(client, red, black, changes, expected):
    response = client.post(
        "/api/lab/voltmeter", json={"circuit": LAB | changes, "red": red, "black": black}
    )
    response.raise_for_status()
    assert response.json()["volts"] == expected
    assert client.post("/api/session").json()["progress"]["total"] == 0


def test_motor_load_changes_preview_and_saved_prediction(client):
    controls = {"model": "motor", "setting": 6, "load_mnm": 35}
    preview = client.post("/api/what-if/preview", json=controls).json()
    drive = preview["drive"]
    assert preview["value"] == pytest.approx(1193.662, abs=0.001)
    assert (6 - drive["emf_v_per_rpm"] * preview["value"]) / drive["ohms"] == pytest.approx(1.75)
    assert drive["coast_rpm_s"] > 0 and drive["time_constant_s"] > 0
    saved = trial(client, controls | {"module": "what-if", "prediction": "rise"}).json()["attempt"]
    assert saved["inputs"]["load_mnm"] == 35
    assert saved["result"]["plot"]["trial"][1] == round(preview["value"], 3)
    stalled = client.post("/api/what-if/preview", json=controls | {"load_mnm": 120}).json()
    assert stalled["value"] == 0 and stalled["drive"]["equilibrium_rpm"] < 0
    for invalid in [{"load_mnm": 0}, {"load_mnm": 121}, {"model": "resistor"}]:
        assert client.post("/api/what-if/preview", json=controls | invalid).status_code == 422


LAMP = {"volts": 6, "event": "switch-on"}
SUN = {"irradiance": 1000, "elevation": 45, "tilt": 45, "shade": 0, "cell_c": 25}


def test_lamp_heating_cooling_and_nameplate(client):
    trace = client.post("/api/models/bulb/preview", json=LAMP).json()["samples"]
    assert trace[0]["time"] == 0 and trace[-1]["time"] == 5
    assert trace[0]["amps"] == pytest.approx(7.17)
    assert trace[-1]["watts"] == pytest.approx(3) and trace[-1]["ohms"] == pytest.approx(12)
    assert trace[-1]["kelvin"] == pytest.approx(2700)
    for prev, point in pairwise(trace):
        assert point["time"] > prev["time"] and point["kelvin"] >= prev["kelvin"]
        assert point["watts"] == pytest.approx(point["amps"] ** 2 * point["ohms"])
    cooling = client.post("/api/models/bulb/preview", json=LAMP | {"event": "switch-off"}).json()[
        "samples"
    ]
    assert all(p["amps"] == 0 and p["watts"] == 0 for p in cooling)
    assert cooling[0]["kelvin"] == pytest.approx(2700)
    assert all(a["kelvin"] >= b["kelvin"] >= 300 for a, b in pairwise(cooling))
    no_power = client.post("/api/models/bulb/preview", json=LAMP | {"volts": 0}).json()["samples"]
    assert all(p["amps"] == 0 and p["kelvin"] == pytest.approx(300) for p in no_power)
    assert client.post("/api/session").json()["progress"]["total"] == 0


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        ({}, 100),
        ({"tilt": 0}, 70.710678),
        ({"irradiance": 0}, 0),
        ({"shade": 100}, 0),
        ({"elevation": 90, "tilt": 90}, 0),
        ({"shade": 50, "cell_c": 50}, 45),
        ({"cell_c": -10}, 114),
    ],
)
def test_solar_angle_filter_and_temperature(client, change, expected):
    controls = SUN | change
    r = client.post("/api/models/solar/preview", json=controls)
    r.raise_for_status()
    reading = r.json()
    assert reading["watts"] == pytest.approx(expected, abs=1e-5)
    assert dict(reading["curve"])[controls["tilt"]] == reading["watts"]
    assert dict(reading["curve"])[90 - controls["elevation"]] == max(p for _, p in reading["curve"])


def test_model_notebook_roundtrip_does_not_complete_motor_activities(client):
    trial(client, LAB).raise_for_status()
    # Save a sample before the filament settles, not just a snapshot of the final temperature.
    sample = 3
    preview = client.post("/api/models/bulb/preview", json=LAMP).json()["samples"][sample]
    lamp = trial(client, LAMP | {"module": "bulb", "sample": sample}).json()["attempt"]
    assert lamp["result"]["readings"]["Current"] == f"{preview['amps']:.3f} A"
    key = str(uuid4())
    inputs = SUN | {"module": "solar", "shade": 50}
    recorded = trial(client, inputs, key).json()["attempt"]
    assert recorded["result"]["readings"]["DC output"] == "50.00 W"
    assert trial(client, inputs, key).json()["attempt"]["id"] == recorded["id"]
    assert trial(client, inputs | {"cell_c": 50}, key).status_code == 409
    progress = client.post("/api/session").json()["progress"]
    assert progress["total"] == 3 and set(progress["completed"]) == {"lab"}
    assert (
        set(progress["models"]) == {"solar", "bulb"}
        and progress["models"]["bulb"]["inputs"]["sample"] == sample
    )
    assert [entry["inputs"]["module"] for entry in progress["history"]] == ["solar", "bulb", "lab"]
    client.cookies.clear()
    assert client.post("/api/session").json()["progress"]["models"] == {}


@pytest.mark.parametrize(
    ("route", "payload"),
    [
        ("bulb", LAMP | {"volts": 6.5}),
        ("bulb", LAMP | {"event": "invalid"}),
        ("solar", SUN | {"shade": -1}),
        ("solar", SUN | {"tilt": 91}),
        ("solar", SUN | {"cell_c": 90}),
    ],
)
def test_energy_controls_reject_invalid_trials(client, route, payload):
    assert client.post(f"/api/models/{route}/preview", json=payload).status_code == 422
    assert trial(client, payload | {"module": route}).status_code == 422
    assert trial(client, LAMP | {"module": "bulb", "sample": 1000}).status_code == 422


PENDULUM = {"length_m": 1, "mass_g": 150, "angle_deg": 30, "world": "earth"}
GEARS = {"driver": 12, "driven": 36, "rpm": 90, "torque_nm": 0.5, "idler": False}
LIFT = {"input_cm2": 2, "ram_cm2": 20, "effort_n": 50, "load_kg": 40, "volume_ml": 0}


def bench_read(client, bench, settings):
    response = client.post(f"/api/models/{bench}/preview", json=settings)
    response.raise_for_status()
    return response.json()


def test_pendulum_nonlinear_period_and_motion(client):
    reading = bench_read(client, "pendulum", PENDULUM)
    assert reading["period_s"] > reading["small_period_s"]
    assert len(reading["angles"]) == 161 and reading["angles"][0] == reading["angles"][-1] == 30
    assert abs(reading["angles"][40]) < 0.001 and reading["angles"][80] == pytest.approx(
        -30, abs=0.001
    )
    double_mass = bench_read(client, "pendulum", PENDULUM | {"mass_g": 300})
    assert double_mass["period_s"] == reading["period_s"] and double_mass[
        "energy_j"
    ] == pytest.approx(2 * reading["energy_j"])
    quarter_length = bench_read(client, "pendulum", PENDULUM | {"length_m": 0.25})
    assert quarter_length["period_s"] == pytest.approx(reading["period_s"] / 2)
    assert (
        bench_read(client, "pendulum", PENDULUM | {"world": "moon"})["period_s"]
        > reading["period_s"]
    )
    assert bench_read(client, "pendulum", PENDULUM | {"angle_deg": 0})["period_s"] is None


def test_gear_train_ratio_direction_and_power(client):
    pair = bench_read(client, "gears", GEARS)
    assert pair["output_rpm"] == -30 and pair["output_torque_nm"] == 1.5 and pair["ratio"] == 3
    idler = bench_read(client, "gears", GEARS | {"idler": True})
    assert idler["output_rpm"] == 30 and idler["power_w"] == pair["power_w"]
    assert bench_read(client, "gears", GEARS | {"rpm": -90})["output_rpm"] == 30
    assert bench_read(client, "gears", GEARS | {"rpm": 0})["power_w"] == 0


def test_hydraulic_stroke_blocked_load_and_upper_stop(client):
    pump = bench_read(client, "hydraulics", LIFT)
    assert pump["required_n"] == pytest.approx(39.24) and pump["capacity_n"] == 500
    assert pump["available_kpa"] == 250 and pump["next_volume_ml"] == 10
    held = bench_read(client, "hydraulics", LIFT | {"volume_ml": 10, "effort_n": 20})
    assert (
        held["height_mm"] == 5
        and held["next_volume_ml"] == 10
        and held["status"] == "More effort needed"
    )
    stop = bench_read(client, "hydraulics", LIFT | {"volume_ml": 157})
    assert stop["next_volume_ml"] == 160
    assert bench_read(client, "hydraulics", LIFT | {"volume_ml": 160})["status"] == "At upper stop"


@pytest.mark.parametrize(
    ("bench", "settings", "invalid"),
    [
        ("pendulum", PENDULUM, {"length_m": 0}),
        ("gears", GEARS, {"driver": 0}),
        ("hydraulics", LIFT, {"volume_ml": 161}),
    ],
)
def test_mechanics_persistence_and_limits(client, bench, settings, invalid):
    assert client.post(f"/api/models/{bench}/preview", json=settings | invalid).status_code == 422
    assert trial(client, settings | invalid | {"module": bench}).status_code == 422
    response = trial(client, settings | {"module": bench})
    response.raise_for_status()
    progress = client.post("/api/session").json()["progress"]
    assert progress["total"] == 1 and progress["completed"] == {}
    assert progress["models"][bench] == progress["history"][0] == response.json()["attempt"]
