from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator


def _require_non_blank(value: str, field_name: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError(f"{field_name} cannot be empty")
    return stripped


class HintRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    missionTitle: str = Field(min_length=1, max_length=200)
    missionDescription: str = Field(min_length=1, max_length=2000)
    learnerCode: str = Field(min_length=1, max_length=5000)
    hintLevel: StrictInt = Field(ge=1, le=3)

    @field_validator("missionTitle")
    @classmethod
    def validate_mission_title(cls, value: str) -> str:
        return _require_non_blank(value, "missionTitle")

    @field_validator("missionDescription")
    @classmethod
    def validate_mission_description(cls, value: str) -> str:
        return _require_non_blank(value, "missionDescription")

    @field_validator("learnerCode")
    @classmethod
    def validate_learner_code(cls, value: str) -> str:
        return _require_non_blank(value, "learnerCode")


class ExplainRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str | None = Field(default=None, max_length=3000)
    topic: str | None = Field(default=None, max_length=3000)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _require_non_blank(value, "code")

    @field_validator("topic")
    @classmethod
    def validate_topic(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _require_non_blank(value, "topic")

    @model_validator(mode="after")
    def require_code_or_topic(self) -> "ExplainRequest":
        if self.code is None and self.topic is None:
            raise ValueError("At least one of code or topic is required")
        return self


class MistakeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    missionTitle: str = Field(min_length=1, max_length=200)
    missionDescription: str = Field(min_length=1, max_length=2000)
    learnerCode: str = Field(min_length=1, max_length=5000)
    errorOutput: str | None = Field(default=None, max_length=2000)

    @field_validator("missionTitle")
    @classmethod
    def validate_mission_title(cls, value: str) -> str:
        return _require_non_blank(value, "missionTitle")

    @field_validator("missionDescription")
    @classmethod
    def validate_mission_description(cls, value: str) -> str:
        return _require_non_blank(value, "missionDescription")

    @field_validator("learnerCode")
    @classmethod
    def validate_learner_code(cls, value: str) -> str:
        return _require_non_blank(value, "learnerCode")

    @field_validator("errorOutput")
    @classmethod
    def validate_error_output(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None
