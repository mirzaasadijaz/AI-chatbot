"""Multi-provider LLM factory.

Groq, Google Gemini and Hugging Face all expose OpenAI-compatible endpoints,
so one `ChatOpenAI` client covers all three – only base_url / key / model change.
If no key is configured the bot runs in an offline "extractive" mode.
"""
from langchain_openai import ChatOpenAI

from ..config import get_settings

PROVIDERS: dict[str, dict] = {
    "groq": {
        "label": "Groq (Llama 3.3 70B)",
        "base_url": "https://api.groq.com/openai/v1",
        "key": "groq_api_key",
        "default_model": "llama-3.3-70b-versatile",
        "models": ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "openai/gpt-oss-120b"],
    },
    "gemini": {
        "label": "Google Gemini",
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai/",
        "key": "gemini_api_key",
        "default_model": "gemini-3.5-flash-lite",
        "models": ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.1-flash-lite", "gemini-pro-latest"],
    },
    "huggingface": {
        "label": "Hugging Face Inference",
        "base_url": "https://router.huggingface.co/v1",
        "key": "hf_token",
        "default_model": "meta-llama/Llama-3.1-8B-Instruct",
        "models": ["meta-llama/Llama-3.1-8B-Instruct", "Qwen/Qwen2.5-72B-Instruct", "mistralai/Mistral-7B-Instruct-v0.3"],
    },
}


def _key(provider: str) -> str:
    cfg = PROVIDERS.get(provider)
    return getattr(get_settings(), cfg["key"], "") if cfg else ""


def available_providers() -> list[dict]:
    out = [{"id": pid, "label": c["label"], "models": c["models"], "default_model": c["default_model"],
            "configured": bool(_key(pid))} for pid, c in PROVIDERS.items()]
    out.append({"id": "offline", "label": "Offline (extractive, no LLM)", "models": ["extractive"],
                "default_model": "extractive", "configured": True})
    return out


def resolve_provider(provider: str | None) -> str:
    """Pick the requested provider if it has a key, else the first configured one, else offline."""
    s = get_settings()
    for p in (provider, s.default_provider, *PROVIDERS):
        if p == "offline":
            return "offline"
        if p in PROVIDERS and _key(p):
            return p
    return "offline"


def model_candidates(provider: str, model: str = "") -> list[str]:
    """The chosen model first, then the provider's other models as automatic fallbacks
    (used when a model is overloaded (503), rate-limited (429) or retired (404))."""
    cfg = PROVIDERS.get(provider)
    if not cfg:
        return []
    first = model or cfg["default_model"]
    return [first] + [m for m in [cfg["default_model"], *cfg["models"]] if m != first][:3]


def get_chat_model(provider: str, model: str = "", temperature: float = 0.2) -> ChatOpenAI | None:
    if provider not in PROVIDERS or not _key(provider):
        return None
    cfg = PROVIDERS[provider]
    return ChatOpenAI(
        model=model or cfg["default_model"], api_key=_key(provider), base_url=cfg["base_url"],
        temperature=temperature, streaming=True, max_retries=1, timeout=60,
    )
