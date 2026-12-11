"""Inputs and deterministic models for the first lesson: a brushed DC motor."""

from functools import partial
from math import pi
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, model_validator

from .energy import BulbTrial, SolarTrial, bulb_result, solar_result
from .mechanics import GearTrial, LiftTrial, PendulumTrial, mechanics_result
from .records import Input, Plot, Result

Module = Literal["explore", "lab", "construct", "what-if", "investigate"]
Part = Literal["housing", "armature", "cap"]
EvidenceId = Literal["supply", "current", "lead-a", "lead-b"]
Direction = Literal["rise", "fall", "same"]


class Observation(Input):
    module: Literal["explore"]
    principle: Literal["electromagnetism", "gravity", "thermal expansion"]


class Circuit(Input):
    module: Literal["lab"]
    volts: float = Field(ge=0, le=12, multiple_of=0.5)
    ohms: Literal[100, 220, 330, 470, 680, 1000]
    links: tuple[bool, bool, bool]
    forward: bool


Terminal = Literal["positive", "resistor-in", "resistor-out", "led-in", "led-out", "negative"]


class MeterTest(Input):
    circuit: Circuit
    red: Terminal
    black: Terminal


class Assembly(Input):
    module: Literal["construct"]
    slots: tuple[Part | None, Part | None, Part | None]
    shaft_angle: Literal[0, 90]

    @model_validator(mode="after")
    def distinct_parts(self):
        placed = [part for part in self.slots if part is not None]
        if len(placed) != len(set(placed)):
            raise ValueError("Each part can occupy only one station.")
        return self


class ModelSetting(Input):
    model: Literal["motor", "resistor"]
    setting: float
    load_mnm: float = Field(default=10, ge=1, le=120)

    @model_validator(mode="after")
    def supported_range(self):
        if self.model == "motor":
            if not 0 <= self.setting <= 12:
                raise ValueError("The motor supply must be between 0 and 12 V.")
        elif not 5 <= self.setting <= 80 or self.load_mnm != 10:
            raise ValueError("The resistor model uses 5–80 Ω and a fixed 12 V supply.")
        return self


class Prediction(ModelSetting):
    module: Literal["what-if"]
    prediction: Direction
    lab_run: UUID | None = None

    @model_validator(mode="after")
    def supported_reference(self):
        if self.model == "resistor" and self.lab_run is not None:
            raise ValueError("Only a motor trial can use a saved Lab voltage.")
        return self


class Diagnosis(Input):
    module: Literal["investigate"]
    cause: Literal["lead-a-open", "dead-supply", "jammed-shaft"]
    evidence: list[EvidenceId] = Field(max_length=4)


Activity = Annotated[
    Observation
    | Circuit
    | Assembly
    | Prediction
    | Diagnosis
    | BulbTrial
    | SolarTrial
    | PendulumTrial
    | GearTrial
    | LiftTrial,
    Field(discriminator="module"),
]


class Submission(Input):
    request_id: UUID
    activity: Activity


EVIDENCE = [
    {
        "id": "supply",
        "name": "Supply terminals",
        "reading": "12.0 V",
        "note": "Measured with the supply on.",
    },
    {
        "id": "current",
        "name": "Series current",
        "reading": "0.00 A",
        "note": "Measured before disconnecting power.",
    },
    {
        "id": "lead-a",
        "name": "Lead A continuity",
        "reading": "Open",
        "note": "Power off; isolated lead tested end to end.",
    },
    {
        "id": "lead-b",
        "name": "Lead B continuity",
        "reading": "Pass",
        "note": "Power off; isolated lead tested end to end.",
    },
]

HINTS: dict[str, str] = {
    "explore": "A current-carrying coil sits between magnets. Which interaction could make that coil turn?",
    "lab": "Follow the complete loop and check LED polarity. With a 2 V LED drop, current is (supply − 2 V) / resistance.",
    "construct": "The magnet housing provides the field, the armature spins inside it, and the brush cap closes the assembly. Check the shaft direction.",
    "what-if": "Compare the new input to the reference. At fixed load, more motor voltage gives more speed; at fixed voltage, more resistance means less current.",
    "investigate": "Zero current alone does not locate a break. Compare the two isolated leads, then cite a reading that corroborates your diagnosis.",
}


def led_current_ma(activity: Circuit) -> float:
    if not all(activity.links) or not activity.forward:
        return 0.0
    return 1000 * max(0, activity.volts - 2) / activity.ohms


def meter_voltage(test: MeterTest) -> float | None:
    """Find V(red) − V(black) using only known voltage differences. No path means floating."""
    circuit = test.circuit
    amps = led_current_ma(circuit) / 1000
    edges = [
        ("positive", "negative", circuit.volts),
        ("resistor-in", "resistor-out", amps * circuit.ohms),
    ]
    wire_ends = [("positive", "resistor-in"), ("resistor-out", "led-in"), ("led-out", "negative")]
    edges.extend(
        (a, b, 0.0) for (a, b), connected in zip(wire_ends, circuit.links, strict=True) if connected
    )
    if amps > 0:
        edges.append(("led-in", "led-out", 2.0))
    adjacent: dict[str, list[tuple[str, float]]] = {}
    for a, b, drop in edges:
        adjacent.setdefault(a, []).append((b, -drop))
        adjacent.setdefault(b, []).append((a, drop))
    pending = [(test.black, 0.0)]
    visited = set()
    while pending:
        node, voltage = pending.pop()
        if node == test.red:
            return round(voltage, 6)
        if node in visited:
            continue
        visited.add(node)
        pending.extend(
            (other, voltage + change)
            for other, change in adjacent.get(node, [])
            if other not in visited
        )
    return None


def circuit_result(activity: Circuit) -> Result:
    current = led_current_ma(activity)
    if not all(activity.links):
        detail = "At least one wire is open, so the series loop carries no current."
    elif not activity.forward:
        detail = "The LED is reversed. This simplified LED blocks reverse current."
    elif activity.volts <= 2:
        detail = "The supply does not exceed the modelled 2 V forward drop."
    else:
        detail = f"({activity.volts:g} V − 2 V) / {activity.ohms} Ω = {current:.2f} mA."
    passed = 5 <= current <= 15
    return Result(
        passed=passed,
        headline="Operating range reached" if passed else "Outside the 5–15 mA target",
        detail=detail,
        readings={"Current": f"{current:.2f} mA", "Supply": f"{activity.volts:g} V"},
    )


WINDING_OHMS = 2.0
MOTOR_K = 0.02  # Both Kt (N·m/A) and Ke (V·s/rad), in SI units.
ROTOR_INERTIA = 0.0002  # kg·m², including the bench flywheel
RPM_PER_RAD_S = 60 / (2 * pi)


def equilibrium_rpm(voltage: float, load_mnm: float) -> float:
    load_amps = load_mnm / (1000 * MOTOR_K)
    return (voltage - load_amps * WINDING_OHMS) / MOTOR_K * RPM_PER_RAD_S


def motor_rpm(voltage: float, load_mnm: float = 10) -> float:
    return max(0.0, equilibrium_rpm(voltage, load_mnm))


def resistor_ma(resistance: float) -> float:
    return 12000 / resistance


def model_preview(activity: ModelSetting) -> dict:
    if activity.model == "motor":
        # The client evaluates the analytic step response locally between control changes.
        # Keep the unclamped equilibrium: an overloaded shaft decelerates to zero in finite time.
        equilibrium = equilibrium_rpm(activity.setting, activity.load_mnm)
        return {
            "value": max(0, equilibrium),
            "unit": "rpm",
            "drive": {
                "volts": activity.setting,
                "equilibrium_rpm": equilibrium,
                "time_constant_s": ROTOR_INERTIA * WINDING_OHMS / MOTOR_K**2,
                "coast_rpm_s": activity.load_mnm / 1000 / ROTOR_INERTIA * RPM_PER_RAD_S,
                "ohms": WINDING_OHMS,
                "emf_v_per_rpm": MOTOR_K / RPM_PER_RAD_S,
            },
        }
    return {"value": resistor_ma(activity.setting), "unit": "mA"}


def prediction_result(activity: Prediction, reference_voltage: float) -> Result:
    if activity.model == "motor":
        model = partial(motor_rpm, load_mnm=activity.load_mnm)
        baseline, inputs, unit = reference_voltage, range(13), "rpm"
        x_label, y_label = "Supply (V)", "Speed (rpm)"
        detail = f"Both steady-state readings use {activity.load_mnm:g} mN·m of opposing torque. Below the torque needed to start, the shaft stalls."
    else:
        model = resistor_ma
        baseline, inputs, unit = 20.0, range(5, 81), "mA"
        x_label, y_label = "Resistance (Ω)", "Current (mA)"
        detail = (
            "At a fixed 12 V, current is 12 / R amperes. Doubling resistance halves the current."
        )

    before, after = model(baseline), model(activity.setting)
    direction = "rise" if after > before else "fall" if after < before else "same"
    changed = activity.setting != baseline
    passed = changed and activity.prediction == direction
    heading = (
        "Prediction matches the model" if passed else "Compare your prediction with the readings"
    )
    if not changed:
        heading = "Change the reference input to test a prediction"
    points = sorted({*inputs, baseline, activity.setting})
    return Result(
        passed=passed,
        headline=heading,
        detail=detail,
        readings={"Reference": f"{before:.1f} {unit}", "Trial": f"{after:.1f} {unit}"},
        plot=Plot(
            x_label=x_label,
            y_label=y_label,
            points=[(x, round(model(x), 3)) for x in points],
            baseline=(baseline, round(before, 3)),
            trial=(activity.setting, round(after, 3)),
        ),
    )


def evaluate(activity: Activity, reference_voltage: float = 6.0) -> Result:
    if isinstance(activity, (PendulumTrial, GearTrial, LiftTrial)):
        return mechanics_result(activity)
    if isinstance(activity, BulbTrial):
        return bulb_result(activity)
    if isinstance(activity, SolarTrial):
        return solar_result(activity)
    if isinstance(activity, Observation):
        passed = activity.principle == "electromagnetism"
        return Result(
            passed=passed,
            headline="Motor principle identified" if passed else "Revisit the coil and magnets",
            detail="Current in the armature interacts with the magnetic field to produce torque."
            if passed
            else "Look for what applies a turning force to the current-carrying coil.",
        )
    if isinstance(activity, Circuit):
        return circuit_result(activity)
    if isinstance(activity, Assembly):
        if activity.slots != ("housing", "armature", "cap"):
            return Result(
                passed=False,
                headline="Check the assembly stations",
                detail="Fit the fixed field housing, the rotating armature and the brush cap in that order.",
            )
        if activity.shaft_angle != 0:
            return Result(
                passed=False,
                headline="The shaft is misaligned",
                detail="Rotate the armature parallel to the motor axis.",
            )
        return Result(
            passed=True,
            headline="Assembly fits",
            detail="The shaft is aligned and the brush cap closes the motor.",
        )
    if isinstance(activity, Prediction):
        return prediction_result(activity, reference_voltage)
    if activity.cause != "lead-a-open":
        return Result(
            passed=False,
            headline="The evidence does not support that cause",
            detail="Check the voltage at the source and compare the two isolated leads.",
        )
    if not {"lead-a", "current"}.issubset(activity.evidence):
        return Result(
            passed=False,
            headline="Support the diagnosis with two readings",
            detail="Cite the measurement locating the break and the reading showing its effect on the loop.",
        )
    return Result(
        passed=True,
        headline="Open lead confirmed",
        detail="Lead A failed continuity. Its break explains the zero loop current despite a live supply.",
    )
