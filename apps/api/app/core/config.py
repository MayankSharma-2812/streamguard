from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or local .env."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    web_origin: str = "http://localhost:5173"
    database_url: str = "postgresql+psycopg://streamguard:streamguard@127.0.0.1:5432/streamguard"
    redis_url: str = "redis://127.0.0.1:6379/0"
    data_root: Path = Path("./data")
    artifact_root: Path = Path("./artifacts")
    max_upload_mb: int = 1024
    default_batch_size_reads: int = 250
    default_replay_speed_factor: int = 5
    log_level: str = "INFO"


settings = Settings()
