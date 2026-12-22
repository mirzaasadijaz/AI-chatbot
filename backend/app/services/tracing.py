"""LangSmith setup. LangGraph/LangChain read these env vars and trace every run automatically."""
import logging
import os

from ..config import get_settings

log = logging.getLogger("tracing")


def setup_langsmith() -> bool:
    s = get_settings()
    enabled = s.langsmith_tracing.lower() == "true" and bool(s.langsmith_api_key)
    os.environ["LANGSMITH_TRACING"] = "true" if enabled else "false"
    if enabled:
        os.environ["LANGSMITH_API_KEY"] = s.langsmith_api_key
        os.environ["LANGSMITH_PROJECT"] = s.langsmith_project
        os.environ["LANGSMITH_ENDPOINT"] = s.langsmith_endpoint
        log.info("LangSmith tracing ON -> project '%s'", s.langsmith_project)
    return enabled
