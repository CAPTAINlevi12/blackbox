"""Low-voltage tungsten lamp and direct-beam photovoltaic teaching experiments."""

from bisect import bisect_right
from functools import lru_cache
from math import ceil, cos, expm1, radians
from typing import Literal

from pydantic import Field

from .records import Input, Plot, Result

# Selected R(T)/R(300 K) values from TCU Physics, Stefan–Boltzmann Law, table 1.
TEMPERATURES = (300, 600, 900, 1200, 1500, 1800, 2100, 2400, 2700)
RATIOS = (1.0, 2.34, 3.88, 5.48, 7.14, 8.86, 10.63, 12.46, 14.34)
ROOM_K, RATED_K = TEMPERATURES[0], TEMPERATURES[-1]
RATED_V, RATED_W = 6.0, 3.0
COLD_OHMS = RATED_V**2 / RATED_W / RATIOS[-1]
HEAT_CAPACITY = 0.0006  # J/K; illustrative filament thermal mass
SAMPLE_TIMES = (0.0, 0.005, 0.01, 0.02, 0.04, 0.08, *(i / 10 for i in range(1, 51)))


class BulbSettings(Input):
    volts: float = Field(ge=0, le=6, multiple_of=0.25)
    event: Literal["switch-on", "switch-off"]


class BulbTrial(BulbSettings):
    module: Literal["bulb"]
    sample: int = Field(ge=0, lt=len(SAMPLE_TIMES))


class SolarSettings(Input):
    irradiance: int = Field(ge=0, le=1000)
    elevation: int = Field(ge=5, le=90)
    tilt: int = Field(ge=0, le=90)
    shade: int = Field(ge=0, le=100)
    cell_c: int = Field(ge=-10, le=75)


class SolarTrial(SolarSettings):
    module: Literal["solar"]


def tungsten_ohms(kelvin: float) -> float:
    t = max(ROOM_K, min(RATED_K, kelvin))
    i = min(len(TEMPERATURES) - 2, bisect_right(TEMPERATURES, t) - 1)
    fraction = (t - TEMPERATURES[i]) / (TEMPERATURES[i + 1] - TEMPERATURES[i])
    return COLD_OHMS * (RATIOS[i] + fraction * (RATIOS[i + 1] - RATIOS[i]))


def net_heat(kelvin: float, volts: float) -> float:
    # Both losses are zero at ambient. At the nameplate operating point they sum to 3 W.
    radiation = (kelvin**4 - ROOM_K**4) / (RATED_K**4 - ROOM_K**4)
    conduction = (kelvin - ROOM_K) / (RATED_K - ROOM_K)
    return volts**2 / tungsten_ohms(kelvin) - RATED_W * (0.9 * radiation + 0.1 * conduction)


@lru_cache(maxsize=25)
def equilibrium_kelvin(volts: float) -> float:
    cold, hot = float(ROOM_K), float(RATED_K)
    for _ in range(40):
        middle = (cold + hot) / 2
        if net_heat(middle, volts) > 0:
            cold = middle
        else:
            hot = middle
    return (cold + hot) / 2


@lru_cache(maxsize=50)
def lamp_recording(volts: float, event: str) -> list[dict[str, float]]:
    applied = volts if event == "switch-on" else 0.0
    temperature = float(ROOM_K) if event == "switch-on" else equilibrium_kelvin(volts)
    target = equilibrium_kelvin(applied)
    elapsed = 0.0
    readings = []
    for time in SAMPLE_TIMES:
        count = max(1, ceil((time - elapsed) / 0.002))
        step = (time - elapsed) / count
        # Midpoint integration resolves inrush; bound the trajectory by its physical equilibrium.
        for _ in range(count):
            mid = temperature + 0.5 * step * net_heat(temperature, applied) / HEAT_CAPACITY
            next_temp = temperature + step * net_heat(mid, applied) / HEAT_CAPACITY
            temperature = max(min(temperature, target), min(max(temperature, target), next_temp))
        elapsed = time
        resistance = tungsten_ohms(temperature)
        current = applied / resistance
        # Relative 600 nm spectral radiance; a rendering cue, not a lumen estimate.
        glow = expm1(23980 / RATED_K) / expm1(23980 / temperature)
        readings.append(
            {
                "time": time,
                "kelvin": temperature,
                "ohms": resistance,
                "amps": current,
                "watts": applied * current,
                "glow": glow,
            }
        )
    return readings


def bulb_preview(settings: BulbSettings) -> dict:
    return {"samples": lamp_recording(settings.volts, settings.event)}


def bulb_result(trial: BulbTrial) -> Result:
    samples = lamp_recording(trial.volts, trial.event)
    reading = samples[trial.sample]
    current = reading["amps"]
    event = "Switch-on" if trial.event == "switch-on" else "Switch-off"
    return Result(
        passed=True,
        headline=f"Bulb · {event} at {reading['time']:g} s",
        detail="The resistance follows the temperature of the tungsten. With the switch open, current is zero even while the filament remains hot.",
        readings={
            "Current": f"{current:.3f} A",
            "Filament": f"{reading['kelvin']:.0f} K",
            "Resistance": f"{reading['ohms']:.2f} Ω",
            "Power": f"{reading['watts']:.2f} W",
        },
        plot=Plot(
            x_label="Time (s)",
            y_label="Filament temperature (K)",
            points=[(p["time"], p["kelvin"]) for p in samples],
            baseline=(0, samples[0]["kelvin"]),
            trial=(reading["time"], reading["kelvin"]),
        ),
    )


def solar_readings(settings: SolarSettings, tilt: float) -> dict[str, float]:
    # Panel and source share an azimuth. "Shade" is a uniform light filter, not cell mismatch.
    incidence = abs(90 - settings.elevation - tilt)
    cosine = 0.0 if incidence >= 90 else cos(radians(incidence))
    plane = settings.irradiance * cosine
    effective = plane * (1 - settings.shade / 100)
    power = 100 * effective / 1000 * (1 - 0.004 * (settings.cell_c - 25))
    return {"incidence": incidence, "plane": plane, "effective": effective, "watts": power}


def solar_preview(settings: SolarSettings) -> dict:
    angles = sorted({*range(0, 91, 3), settings.tilt, 90 - settings.elevation})
    return {
        **solar_readings(settings, settings.tilt),
        "curve": [(a, solar_readings(settings, a)["watts"]) for a in angles],
    }


def solar_result(trial: SolarTrial) -> Result:
    reading = solar_preview(trial)
    optimum = 90 - trial.elevation
    return Result(
        passed=True,
        headline=f"Solar panel · {reading['watts']:.1f} W DC",
        detail="Available maximum-power DC output for a direct beam, uniform filter and specified cell temperature.",
        readings={
            "DC output": f"{reading['watts']:.2f} W",
            "At cells": f"{reading['effective']:.1f} W/m²",
            "Incidence": f"{reading['incidence']:.0f}°",
            "Cell temperature": f"{trial.cell_c} °C",
        },
        plot=Plot(
            x_label="Panel tilt (°)",
            y_label="DC power (W)",
            points=reading["curve"],
            baseline=(optimum, solar_readings(trial, optimum)["watts"]),
            trial=(trial.tilt, reading["watts"]),
        ),
    )
