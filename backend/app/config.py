"""Central application settings, loaded from environment variables / .env file."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent          # .../backend
ROOT_DIR = BASE_DIR.parent                                  # project root


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(ROOT_DIR / ".env", BASE_DIR / ".env"), extra="ignore"
    )

    app_name: str = "KnowledgeBot AI"
    secret_key: str = "dev-secret-change-me"
    access_token_minutes: int = 60 * 24 * 7
    database_url: str = f"sqlite:///{(BASE_DIR / 'data' / 'app.db').as_posix()}"
    cors_origins: str = "http://localhost:5173,http://localhost:8000"
    public_base_url: str = "http://localhost:8000"

    # LLM providers
    groq_api_key: str = ""
    gemini_api_key: str = ""
    hf_token: str = ""
    default_provider: str = "groq"

    # LangSmith
    langsmith_tracing: str = "false"
    langsmith_api_key: str = ""
    langsmith_project: str = "knowledgebot-ai"
    langsmith_endpoint: str = "https://api.smith.langchain.com"

    # Usage limits (free plan)
    free_max_bots: int = 3
    free_max_docs_per_bot: int = 10
    free_monthly_messages: int = 500
    max_upload_mb: int = 10

    # RAG
    embedding_backend: str = "auto"   # auto = MiniLM ONNX when downloaded, hash fallback meanwhile | hash
    chunk_size: int = 900
    chunk_overlap: int = 150
    top_k: int = 5

    @property
    def data_dir(self) -> Path:
        d = BASE_DIR / "data"
        d.mkdir(parents=True, exist_ok=True)
        return d

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
