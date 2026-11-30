from pydantic import BaseModel, ValidationError

from app.core.exceptions import AppError


class AuditResultSchema(BaseModel):
    summary: str
    score: float
    findings: list[str] = []
    reason_for_call: str = ""
    key_issues: list[str] = []
    pain_points: list[str] = []
    resolution: str = ""
    sentiment: str = "neutral"
    outcomes: list[str] = []
    strengths: list[str] = []
    weaknesses: list[str] = []
    missed_opportunities: list[str] = []
    topics: list[str] = []
    agent_name: str = ""
    customer_name: str = ""
    customer_phone: str = ""

    model_config = {"extra": "forbid"}


def validate_audit_result(data: dict) -> AuditResultSchema:
    try:
        return AuditResultSchema(**data)
    except ValidationError as exc:
        raise AppError(f"Invalid AI provider output: {exc}", status_code=502) from exc
