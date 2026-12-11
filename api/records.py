"""The input and notebook formats shared by all workbenches."""

from pydantic import BaseModel, ConfigDict, Field


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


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
