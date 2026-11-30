from dataclasses import dataclass, field
from typing import Protocol


@dataclass
class StructuredAuditResult:
    summary: str
    score: float
    findings: list[str] = field(default_factory=list)
    # Structured call-summary fields shown on the audit detail screen
    # (Reason for this call / Key Issues / Pain Points / Resolution /
    # Sentiment) — additive to the original summary/score/findings shape,
    # never required, so older callers/tests are unaffected.
    reason_for_call: str = ""
    key_issues: list[str] = field(default_factory=list)
    pain_points: list[str] = field(default_factory=list)
    resolution: str = ""
    sentiment: str = "neutral"  # one of: positive, neutral, negative
    # Sidebar insight panels — additive, same rules as above.
    outcomes: list[str] = field(default_factory=list)
    strengths: list[str] = field(default_factory=list)
    weaknesses: list[str] = field(default_factory=list)
    missed_opportunities: list[str] = field(default_factory=list)
    topics: list[str] = field(default_factory=list)
    agent_name: str = ""
    customer_name: str = ""
    customer_phone: str = ""


class LlmProvider(Protocol):
    def audit(self, transcript: str, instructions: str) -> StructuredAuditResult: ...
