"""Inputs and deterministic models for the first lesson: a brushed DC motor."""

from math import pi
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

Module = Literal["explore", "lab", "construct", "what-if", "investigate"]
Part = Literal["housing", "armature", "cap"]
EvidenceId = Literal["supply", "current", "lead-a", "lead-b"]
Direction = Literal["rise", "fall", "same"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Observation(Input):
    module: Literal["explore"]
    principle: Literal["electromagnetism", "gravity", "thermal expansion"]


class Circuit(Input):
    module: Literal["lab"]
    volts: float = Field(ge=0, le=12, multiple_of=0.5)
    ohms: Literal[100, 220, 330, 470, 680, 1000]
    links: tuple[bool, bool, bool]
    forward: bool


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

    @model_validator(mode="after")
    def supported_range(self):
        if self.model == "motor":
            if not 0 <= self.setting <= 12:
                raise ValueError("The motor supply must be between 0 and 12 V.")
        elif not 5 <= self.setting <= 80:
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
    Observation | Circuit | Assembly | Prediction | Diagnosis, Field(discriminator="module")
]


class Submission(Input):
    request_id: UUID
    activity: Activity


class Plot(BaseModel):
    x_label: str
    y_label: str
    points: list[tuple[float, float]]
    baseline: tuple[float, float]
    trial: tuple[float, float]


class Result(BaseModel):
    passed: bool
    headline: str
    detail: str
    readings: dict[str, str] = Field(default_factory=dict)
    plot: Plot | None = None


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


def circuit_result(activity: Circuit) -> Result:
    current = 0.0
    if not all(activity.links):
        detail = "At least one wire is open, so the series loop carries no current."
    elif not activity.forward:
        detail = "The LED is reversed. This simplified LED blocks reverse current."
    elif activity.volts <= 2:
        detail = "The supply does not exceed the modelled 2 V forward drop."
    else:
        current = 1000 * (activity.volts - 2) / activity.ohms
        detail = f"({activity.volts:g} V − 2 V) / {activity.ohms} Ω = {current:.2f} mA."
    passed = 5 <= current <= 15
    return Result(
        passed=passed,
        headline="Operating range reached" if passed else "Outside the 5–15 mA target",
        detail=detail,
        readings={"Current": f"{current:.2f} mA", "Supply": f"{activity.volts:g} V"},
    )


def motor_rpm(voltage: float) -> float:
    # Fixed load demands 0.5 A; winding R = 2 Ω and back-EMF constant = 0.02 V·s/rad.
    # Ignore friction/transients. Below the required load torque the motor stalls.
    return max(0, voltage - 0.5 * 2) / 0.02 * 60 / (2 * pi)


def resistor_ma(resistance: float) -> float:
    return 12000 / resistance


def model_preview(activity: ModelSetting) -> dict:
    if activity.model == "motor":
        return {"value": motor_rpm(activity.setting), "unit": "rpm"}
    return {"value": resistor_ma(activity.setting), "unit": "mA"}


def prediction_result(activity: Prediction, reference_voltage: float) -> Result:
    if activity.model == "motor":
        model = motor_rpm
        baseline, inputs, unit = reference_voltage, range(13), "rpm"
        x_label, y_label = "Supply (V)", "Speed (rpm)"
        detail = "Fixed-load model: ω = max(0, V − I·R) / kₑ, converted to rpm."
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
