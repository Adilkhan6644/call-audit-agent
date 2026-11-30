import json

import pytest

from app.core.exceptions import AppError
from app.core.provider_exceptions import ProviderQuotaExceededError
from app.services.llm.factory import get_llm_provider
from app.services.llm.gemini_provider import GeminiLlmProvider
from app.services.llm.groq_provider import GroqLlmProvider
from app.services.llm.mock import MockLlmProvider
from app.services.llm.openai_provider import OpenAiLlmProvider
from app.services.llm.prompt import build_structured_result, parse_audit_json, truncate_transcript


def test_factory_returns_requested_provider_explicitly():
    assert isinstance(get_llm_provider("mock"), MockLlmProvider)
    assert isinstance(get_llm_provider("openai"), OpenAiLlmProvider)
    assert isinstance(get_llm_provider("gemini"), GeminiLlmProvider)
    assert isinstance(get_llm_provider("groq"), GroqLlmProvider)


def test_factory_rejects_unknown_provider():
    with pytest.raises(AppError):
        get_llm_provider("claude")


def test_factory_uses_api_key_override_when_given():
    provider = get_llm_provider("groq", api_key_override="override-key")
    assert provider._api_key == "override-key"


def test_factory_falls_back_to_settings_key_when_no_override_given():
    provider = get_llm_provider("groq")
    assert provider._api_key != "override-key"


def test_parse_audit_json_extracts_object_wrapped_in_markdown_fences():
    text = '```json\n{"summary": "ok", "score": 8, "findings": ["a"]}\n```'
    assert parse_audit_json(text) == {"summary": "ok", "score": 8, "findings": ["a"]}


def test_parse_audit_json_raises_app_error_on_non_json():
    with pytest.raises(AppError):
        parse_audit_json("not json at all")


def test_build_structured_result_fills_defaults_for_missing_fields():
    result = build_structured_result({"summary": "ok", "score": 5, "findings": []})

    assert result.reason_for_call == ""
    assert result.key_issues == []
    assert result.pain_points == []
    assert result.resolution == ""
    assert result.sentiment == "neutral"
    assert result.outcomes == []
    assert result.strengths == []
    assert result.weaknesses == []
    assert result.missed_opportunities == []
    assert result.topics == []
    assert result.agent_name == ""
    assert result.customer_name == ""
    assert result.customer_phone == ""


def test_build_structured_result_passes_through_structured_fields():
    result = build_structured_result(
        {
            "summary": "ok",
            "score": 5,
            "findings": [],
            "reason_for_call": "billing dispute",
            "key_issues": ["unresolved balance"],
            "pain_points": ["bounced emails"],
            "resolution": "callback promised",
            "sentiment": "negative",
            "outcomes": ["callback scheduled"],
            "strengths": ["stayed calm"],
            "weaknesses": ["did not verify identity"],
            "missed_opportunities": ["could have offered a payment plan"],
            "topics": ["billing"],
            "agent_name": "Marina",
            "customer_name": "Myra",
            "customer_phone": "555-0100",
        }
    )

    assert result.reason_for_call == "billing dispute"
    assert result.key_issues == ["unresolved balance"]
    assert result.pain_points == ["bounced emails"]
    assert result.resolution == "callback promised"
    assert result.sentiment == "negative"
    assert result.outcomes == ["callback scheduled"]
    assert result.strengths == ["stayed calm"]
    assert result.weaknesses == ["did not verify identity"]
    assert result.missed_opportunities == ["could have offered a payment plan"]
    assert result.topics == ["billing"]
    assert result.agent_name == "Marina"
    assert result.customer_name == "Myra"
    assert result.customer_phone == "555-0100"


def test_truncate_transcript_leaves_short_transcripts_untouched():
    assert truncate_transcript("short transcript", max_tokens=1000) == "short transcript"


def test_truncate_transcript_cuts_the_middle_and_keeps_both_ends():
    transcript = ("A" * 100) + ("B" * 1000) + ("Z" * 100)

    truncated = truncate_transcript(transcript, max_tokens=60)  # 60 tokens * 4 chars/token = 240 chars budget

    assert len(truncated) < len(transcript)
    assert truncated.startswith("A" * 100)
    assert truncated.endswith("Z" * 100)
    assert "omitted from the middle" in truncated


class _FakeResponse:
    def __init__(self, status_code, payload):
        self.status_code = status_code
        self._payload = payload
        self.text = json.dumps(payload) if not isinstance(payload, str) else payload

    def json(self):
        return self._payload


def test_openai_provider_parses_response_into_structured_result(monkeypatch):
    payload = {"choices": [{"message": {"content": '{"summary": "Good call", "score": 9, "findings": []}'}}]}
    monkeypatch.setattr("app.services.llm.openai_provider.httpx.post", lambda *a, **k: _FakeResponse(200, payload))

    result = OpenAiLlmProvider(api_key="k", model="gpt-4o-mini").audit("transcript", "instructions")

    assert result.summary == "Good call"
    assert result.score == 9
    assert result.findings == []


def test_openai_provider_raises_app_error_on_failure(monkeypatch):
    monkeypatch.setattr("app.services.llm.openai_provider.httpx.post", lambda *a, **k: _FakeResponse(401, {}))

    with pytest.raises(AppError):
        OpenAiLlmProvider(api_key="bad", model="gpt-4o-mini").audit("t", "i")


def test_openai_provider_raises_quota_exceeded_on_insufficient_quota(monkeypatch):
    payload = {"error": {"code": "insufficient_quota", "message": "You exceeded your current quota"}}
    monkeypatch.setattr("app.services.llm.openai_provider.httpx.post", lambda *a, **k: _FakeResponse(429, payload))

    with pytest.raises(ProviderQuotaExceededError):
        OpenAiLlmProvider(api_key="bad", model="gpt-4o-mini").audit("t", "i")


def test_gemini_provider_parses_response_into_structured_result(monkeypatch):
    payload = {"candidates": [{"content": {"parts": [{"text": '{"summary": "Fine", "score": 7, "findings": ["late reply"]}'}]}}]}
    monkeypatch.setattr("app.services.llm.gemini_provider.httpx.post", lambda *a, **k: _FakeResponse(200, payload))

    result = GeminiLlmProvider(api_key="k", model="gemini-2.0-flash").audit("transcript", "instructions")

    assert result.summary == "Fine"
    assert result.score == 7
    assert result.findings == ["late reply"]


def test_gemini_provider_raises_app_error_on_failure(monkeypatch):
    monkeypatch.setattr("app.services.llm.gemini_provider.httpx.post", lambda *a, **k: _FakeResponse(403, {}))

    with pytest.raises(AppError):
        GeminiLlmProvider(api_key="bad", model="gemini-2.0-flash").audit("t", "i")


def test_gemini_provider_raises_quota_exceeded_on_resource_exhausted(monkeypatch):
    payload = {"error": {"status": "RESOURCE_EXHAUSTED", "message": "Quota exceeded"}}
    monkeypatch.setattr("app.services.llm.gemini_provider.httpx.post", lambda *a, **k: _FakeResponse(429, payload))

    with pytest.raises(ProviderQuotaExceededError):
        GeminiLlmProvider(api_key="bad", model="gemini-2.0-flash").audit("t", "i")


def test_gemini_provider_raises_quota_exceeded_on_402(monkeypatch):
    monkeypatch.setattr("app.services.llm.gemini_provider.httpx.post", lambda *a, **k: _FakeResponse(402, {}))

    with pytest.raises(ProviderQuotaExceededError):
        GeminiLlmProvider(api_key="bad", model="gemini-2.0-flash").audit("t", "i")


def test_groq_provider_parses_response_into_structured_result(monkeypatch):
    payload = {"choices": [{"message": {"content": '{"summary": "Solid", "score": 6, "findings": ["interrupted caller"]}'}}]}
    monkeypatch.setattr("app.services.llm.groq_provider.httpx.post", lambda *a, **k: _FakeResponse(200, payload))

    result = GroqLlmProvider(api_key="k", model="openai/gpt-oss-120b", max_input_tokens=110000).audit(
        "transcript", "instructions"
    )

    assert result.summary == "Solid"
    assert result.score == 6
    assert result.findings == ["interrupted caller"]


def test_groq_provider_raises_app_error_on_failure(monkeypatch):
    monkeypatch.setattr("app.services.llm.groq_provider.httpx.post", lambda *a, **k: _FakeResponse(500, {}))

    with pytest.raises(AppError):
        GroqLlmProvider(api_key="bad", model="openai/gpt-oss-120b", max_input_tokens=110000).audit("t", "i")


def test_groq_provider_raises_app_error_not_quota_on_a_plain_rate_limit(monkeypatch):
    payload = {"error": {"code": "rate_limit_exceeded", "message": "Too many requests"}}
    monkeypatch.setattr("app.services.llm.groq_provider.httpx.post", lambda *a, **k: _FakeResponse(429, payload))

    with pytest.raises(AppError) as excinfo:
        GroqLlmProvider(api_key="bad", model="openai/gpt-oss-120b", max_input_tokens=110000).audit("t", "i")
    assert not isinstance(excinfo.value, ProviderQuotaExceededError)


def test_groq_provider_raises_quota_exceeded_on_insufficient_quota(monkeypatch):
    payload = {"error": {"code": "insufficient_quota", "message": "You exceeded your current quota"}}
    monkeypatch.setattr("app.services.llm.groq_provider.httpx.post", lambda *a, **k: _FakeResponse(429, payload))

    with pytest.raises(ProviderQuotaExceededError):
        GroqLlmProvider(api_key="bad", model="openai/gpt-oss-120b", max_input_tokens=110000).audit("t", "i")


def test_groq_provider_truncates_a_transcript_too_large_for_the_context_window(monkeypatch):
    payload = {"choices": [{"message": {"content": '{"summary": "ok", "score": 5, "findings": []}'}}]}
    captured = {}

    def fake_post(url, headers, json, timeout):
        captured["sent_content"] = json["messages"][1]["content"]
        return _FakeResponse(200, payload)

    monkeypatch.setattr("app.services.llm.groq_provider.httpx.post", fake_post)

    huge_transcript = "word " * 200000  # far larger than a 1000-token budget allows
    GroqLlmProvider(api_key="k", model="openai/gpt-oss-120b", max_input_tokens=1000).audit(
        huge_transcript, "instructions"
    )

    assert len(captured["sent_content"]) < len(huge_transcript)
    assert "omitted from the middle" in captured["sent_content"]
