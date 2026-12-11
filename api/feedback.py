"""Workbench feedback and a server-side JSON Lines export."""

import json
from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import Field, model_validator
from sqlalchemy import (
    JSON,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    inspect,
    select,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from .lesson import Module
from .records import Input
from .storage import Base, Learner, database


class FeedbackSubmission(Input):
    request_id: UUID
    page: Module | Literal["overview", "bulb", "solar", "pendulum", "gears", "hydraulics"]
    category: Literal["experience", "idea", "issue"]
    rating: int | None = Field(default=None, strict=True, ge=1, le=5)
    comment: str = Field(default="", max_length=1200)

    @model_validator(mode="after")
    def check_details(self):
        self.comment = self.comment.strip()
        if self.category == "experience":
            if self.rating is None:
                raise ValueError("Choose an experience rating from 1 to 5.")
        elif not self.comment or self.rating is not None:
            raise ValueError("Ideas and issues require a comment and do not take a rating.")
        return self


class Feedback(Base):
    __tablename__ = "feedback"
    __table_args__ = (UniqueConstraint("learner_id", "request_id"),)

    seq: Mapped[int] = mapped_column(Integer, primary_key=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id"))
    request_id: Mapped[str] = mapped_column(String(36))
    details: Mapped[dict] = mapped_column(JSON)
    recorded_at: Mapped[str] = mapped_column(String(40))


def save_feedback(db: Session, learner: Learner, submission: FeedbackSubmission) -> Feedback:
    key = str(submission.request_id)
    details = submission.model_dump(exclude={"request_id"})
    existing = select(Feedback).where(Feedback.learner_id == learner.id, Feedback.request_id == key)

    def replay(report: Feedback) -> Feedback:
        if report.details != details:
            raise HTTPException(409, "This request ID already belongs to different feedback.")
        return report

    previous = db.scalar(existing)
    if previous is not None:
        return replay(previous)

    report = Feedback(
        learner_id=learner.id,
        request_id=key,
        details=details,
        recorded_at=datetime.now(UTC).isoformat(timespec="seconds"),
    )
    db.add(report)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        winner = db.scalar(existing)
        if winner is None:
            raise
        return replay(winner)
    return report


def export_feedback() -> None:
    engine = database(None)
    try:
        if not inspect(engine).has_table(Feedback.__tablename__):
            return
        statement = select(Feedback).order_by(Feedback.seq).execution_options(yield_per=100)
        with Session(engine) as db:
            for report in db.scalars(statement):
                print(
                    json.dumps({
                        "id": report.request_id,
                        "recorded_at": report.recorded_at,
                        **report.details,
                    })
                )
    finally:
        engine.dispose()


if __name__ == "__main__":
    export_feedback()
