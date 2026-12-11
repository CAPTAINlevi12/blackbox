import io
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from PIL import Image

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
