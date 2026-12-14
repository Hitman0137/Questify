import math
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator
from app.models.adaptive import AttemptSummary


def _require_non_blank(value: str, field_name: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError(f"{field_name} cannot be empty")
    return stripped


class TopicStat(BaseModel):
    model_config = ConfigDict(extra="forbid")

    topicTag: str = Field(min_length=1, max_length=64)
    accuracy: float | int = Field(ge=0.0, le=1.0)
    attempts: StrictInt = Field(ge=0, le=10000)

    @field_validator("topicTag")
    @classmethod
    def validate_topic_tag(cls, value: str) -> str:
        return _require_non_blank(value, "topicTag")

    @field_validator("accuracy", mode="before")
    @classmethod
    def reject_bool_and_non_finite(cls, value: object) -> object:
        if isinstance(value, bool):
            raise ValueError("accuracy must be a number, not boolean")
        if isinstance(value, float) and not math.isfinite(value):
            raise ValueError("accuracy must be finite")
        return value


class MissionScore(BaseModel):
    model_config = ConfigDict(extra="forbid")

    missionId: str = Field(min_length=1, max_length=64)
    score: float | int = Field(ge=0.0, le=100.0)

    @field_validator("missionId")
    @classmethod
    def validate_mission_id(cls, value: str) -> str:
        return _require_non_blank(value, "missionId")

    @field_validator("score", mode="before")
    @classmethod
    def reject_bool_and_non_finite_score(cls, value: object) -> object:
        if isinstance(value, bool):
            raise ValueError("score must be a number, not boolean")
        if isinstance(value, float) and not math.isfinite(value):
            raise ValueError("score must be finite")
        return value


class RecommendationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    userId: str = Field(min_length=1, max_length=64)
    completedMissions: list[str] = Field(default_factory=list, max_length=100)
    unlockedMissions: list[str] = Field(default_factory=list, max_length=100)
    topicStats: list[TopicStat] = Field(default_factory=list, max_length=50)
    missionScores: list[MissionScore] = Field(default_factory=list, max_length=50)
    recentAttempts: list[AttemptSummary] = Field(default_factory=list, max_length=50)
    difficultyFilter: Literal["easy"] | None = None

    @field_validator("userId")
    @classmethod
    def validate_user_id(cls, value: str) -> str:
        return _require_non_blank(value, "userId")

    @field_validator("completedMissions", "unlockedMissions")
    @classmethod
    def validate_mission_ids(cls, values: list[str]) -> list[str]:
        return [_require_non_blank(item, "missionId") for item in values]


class ConceptStat(BaseModel):
    model_config = ConfigDict(extra="forbid")

    concept: str = Field(min_length=1, max_length=64)
    attempts: StrictInt = Field(ge=0, le=10000)
    accuracy: float | int = Field(ge=0.0, le=1.0)

    @field_validator("concept")
    @classmethod
    def validate_concept(cls, value: str) -> str:
        return _require_non_blank(value, "concept")

    @field_validator("accuracy", mode="before")
    @classmethod
    def reject_bool_and_non_finite_acc(cls, value: object) -> object:
        if isinstance(value, bool):
            raise ValueError("accuracy must be a number, not boolean")
        if isinstance(value, float) and not math.isfinite(value):
            raise ValueError("accuracy must be finite")
        return value


class BossMixRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    concepts: list[ConceptStat] = Field(min_length=1, max_length=50)
    recentAttempts: list[AttemptSummary] = Field(default_factory=list, max_length=50)
    difficultyFilter: Literal["easy"] | None = None