from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Database
    database_url: str = "postgresql+asyncpg://bueroapp:bueroapp@localhost:5432/bueroapp"
    database_url_sync: str = "postgresql://bueroapp:bueroapp@localhost:5432/bueroapp"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # AI — extraction provider: openai | azure | ollama | gemini
    ai_provider: str = "openai"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    ollama_url: str = "http://localhost:11434"
    azure_openai_endpoint: str = ""
    azure_openai_key: str = ""
    azure_openai_deployment: str = "gpt-4o-mini"
    gemini_api_key: str = ""

    # Web search (for research feature)
    serper_api_key: str = ""  # serper.dev — 2500 free searches

    # Scraper
    scrape_interval_minutes: int = 30

    # Security
    admin_token: str = "change-me-in-production"
    cors_origins: list[str] = ["http://localhost:3000"]

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
