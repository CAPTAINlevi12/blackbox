"""Three ideal tabletop experiments: a pendulum, a spur gear train and a hydraulic lift."""

from math import cos, degrees, pi, radians, sin, sqrt
from typing import Literal

from pydantic import Field, model_validator

from .records import Input, Result


class PendulumSettings(Input):
    length_m: float = Field(ge=0.25, le=2, multiple_of=0.05)
    mass_g: int = Field(ge=50, le=500)
    angle_deg: int = Field(ge=-75, le=75)
    world: Literal["earth", "moon", "mars"]


class GearSettings(Input):
    driver: Literal[12, 18, 24]
    driven: Literal[18, 24, 36, 48]
    rpm: int = Field(ge=-120, le=120)
    torque_nm: float = Field(ge=0.1, le=2, multiple_of=0.1)
    idler: bool


class LiftSettings(Input):
    input_cm2: Literal[2, 4, 6]
    ram_cm2: Literal[12, 20, 32]
    effort_n: int = Field(ge=0, le=150)
    load_kg: int = Field(ge=5, le=100)
    volume_ml: int = Field(ge=0)

    @model_validator(mode="after")
    def within_travel(self):
        if self.volume_ml > self.ram_cm2 * 8:
            raise ValueError("The ram cannot travel beyond its 80 mm stop.")
        return self


class PendulumTrial(PendulumSettings):
    module: Literal["pendulum"]


class GearTrial(GearSettings):
    module: Literal["gears"]


class LiftTrial(LiftSettings):
    module: Literal["hydraulics"]


def pendulum_preview(s: PendulumSettings) -> dict:
    g = {"earth": 9.81, "moon": 1.62, "mars": 3.71}[s.world]
    angle = radians(s.angle_deg)
    small_period = 2 * pi * sqrt(s.length_m / g)
    # T = 4√(L/g)K(sin²(θ₀/2)); compute K via its arithmetic-geometric mean.
    a, b = 1.0, cos(angle / 2)
    for _ in range(5):
        a, b = (a + b) / 2, sqrt(a * b)
    period = small_period / a
    drop = s.length_m * (1 - cos(angle))
    # One complete nonlinear orbit. The renderer interpolates its phase, never advances physics on the GPU.
    theta, omega = angle, 0.0
    angles = [float(s.angle_deg)]
    dt = period / 160

    def acceleration(position):
        return -g / s.length_m * sin(position)

    for _ in range(159):
        a1 = acceleration(theta)
        w2 = omega + dt * a1 / 2
        a2 = acceleration(theta + dt * omega / 2)
        w3 = omega + dt * a2 / 2
        a3 = acceleration(theta + dt * w2 / 2)
        w4 = omega + dt * a3
        a4 = acceleration(theta + dt * w3)
        theta += dt * (omega + 2 * w2 + 2 * w3 + w4) / 6
        omega += dt * (a1 + 2 * a2 + 2 * a3 + a4) / 6
        angles.append(degrees(theta))
    angles.append(float(s.angle_deg))
    return {
        "period_s": period if angle else None,
        "small_period_s": small_period,
        "peak_m_s": sqrt(2 * g * drop),
        "energy_j": s.mass_g / 1000 * g * drop,
        "gravity": g,
        "angles": angles,
    }


def gear_preview(s: GearSettings) -> dict:
    reduction = s.driven / s.driver
    return {
        "ratio": reduction,
        "output_rpm": s.rpm / reduction * (1 if s.idler else -1),
        "output_torque_nm": s.torque_nm * reduction,
        "power_w": abs(s.rpm) * 2 * pi / 60 * s.torque_nm,
    }


def lift_preview(s: LiftSettings) -> dict:
    ratio = s.ram_cm2 / s.input_cm2
    required = s.load_kg * 9.81 / ratio
    capacity_ml = s.ram_cm2 * 8
    can_pump = s.effort_n > required and s.volume_ml < capacity_ml
    delivery = min(5 * s.input_cm2, capacity_ml - s.volume_ml) if can_pump else 0
    return {
        "ratio": ratio,
        "available_kpa": 10 * s.effort_n / s.input_cm2,
        "required_n": required,
        "capacity_n": s.effort_n * ratio,
        "height_mm": 10 * s.volume_ml / s.ram_cm2,
        "next_volume_ml": s.volume_ml + delivery,
        "stroke_ml": 5 * s.input_cm2,
        "status": "At upper stop"
        if s.volume_ml == capacity_ml
        else "Ready to pump"
        if can_pump
        else "More effort needed",
    }


def mechanics_result(activity: PendulumTrial | GearTrial | LiftTrial) -> Result:
    if isinstance(activity, PendulumTrial):
        r = pendulum_preview(activity)
        period = f"{r['period_s']:.3f} s" if r["period_s"] is not None else "At rest"
        return Result(
            passed=True,
            headline=f"Pendulum · {period}",
            detail="Undamped point bob released from rest. The period includes the finite release angle.",
            readings={
                "Period": period,
                "Peak speed": f"{r['peak_m_s']:.3f} m/s",
                "Energy": f"{r['energy_j']:.3f} J",
            },
        )
    if isinstance(activity, GearTrial):
        r = gear_preview(activity)
        return Result(
            passed=True,
            headline=f"Gear train · {r['output_rpm']:+.1f} rpm",
            detail="Ideal external gears. Positive rotation is counterclockwise viewed from the front; torque is a magnitude.",
            readings={
                "Reduction": f"{r['ratio']:.2f}:1",
                "Output speed": f"{r['output_rpm']:+.1f} rpm",
                "Output torque": f"{r['output_torque_nm']:.2f} N·m",
                "Transmitted power": f"{r['power_w']:.2f} W",
            },
        )
    r = lift_preview(activity)
    return Result(
        passed=True,
        headline=f"Hydraulic lift · {r['height_mm']:.1f} mm",
        detail="An ideal check valve retains the delivered fluid until the release valve opens.",
        readings={
            "Ram travel": f"{r['height_mm']:.1f} mm",
            "Available pressure": f"{r['available_kpa']:.1f} kPa",
            "Required effort": f"{r['required_n']:.2f} N",
            "Delivered oil": f"{activity.volume_ml} mL",
        },
    )
