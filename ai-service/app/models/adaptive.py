from datetime import datetime
import math
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator


def _require_non_blank(value: str, field_name: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError(f"{field_name} cannot be empty")
    return stripped


class AttemptSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    questionId: str = Field(min_length=1, max_length=64)
    topicTag: str = Field(min_length=1, max_length=64)
    difficulty: Literal["easy", "medium", "hard"]
    isCorrect: StrictBool
    timeTakenSec: float | int = Field(ge=0, le=3600)
    createdAt: datetime | None = None

    @field_validator("questionId")
    @classmethod
    def validate_question_id(cls, value: str) -> str:
        return _require_non_blank(value, "questionId")

    @field_validator("topicTag")
    @classmethod
    def validate_topic_tag(cls, value: str) -> str:
        return _require_non_blank(value, "topicTag")

    @field_validator("timeTakenSec", mode="before")
    @classmethod
    def reject_bool_and_non_finite(cls, value: object) -> object:
        if isinstance(value, bool):
            raise ValueError("timeTakenSec must be a number, not boolean")
        if isinstance(value, float) and not math.isfinite(value):
            raise ValueError("timeTakenSec must be finite")
        return value


class NextDifficultyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    userId: str = Field(min_length=1, max_length=64)
    missionId: str = Field(min_length=1, max_length=64)
    recentAttempts: list[AttemptSummary] = Field(
        default_factory=list,
        max_length=50,
        description="Ordered oldest first, newest last (the last item is the most recent attempt).",
    )
    currentDifficulty: Literal["easy", "medium", "hard"] = "easy"

    @field_validator("userId")
    @classmethod
    def validate_user_id(cls, value: str) -> str:
        return _require_non_blank(value, "userId")

    @field_validator("missionId")
    @classmethod
    def validate_mission_id(cls, value: str) -> str:
        return _require_non_blank(value, "missionId")