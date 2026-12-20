from typing import Literal
from urllib.parse import urlsplit
import re

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)
    app_env: Literal["development", "production", "test"] = "development"
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.1-flash-lite"
    gemini_fallback_models: str = "gemini-2.5-flash,gemini-flash-latest"
    allowed_origins: str | None = None
    render_external_url: str | None = None
    ai_daily_attempts: int = Field(100, gt=0, le=100000)
    ai_request_timeout: float = Field(40, gt=0, le=300)
    ai_max_retries: int = Field(2, ge=0, le=5)
    rate_limit_per_minute: int = Field(5, gt=0)
    rate_limit_per_hour: int = Field(30, gt=0)
    ai_max_concurrency: int = Field(4, gt=0, le=100)
    max_request_body_size: int = Field(262144, gt=0, le=10485760)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    port: int = Field(8080, gt=0, le=65535)

    @property
    def models(self):
        return list(dict.fromkeys([self.gemini_model] + [
            m.strip() for m in self.gemini_fallback_models.split(",") if m.strip()
        ]))

    @property
    def origins(self):
        if self.allowed_origins is None and self.render_external_url:
            return [self.render_external_url.rstrip("/")]
        if self.allowed_origins is None and self.app_env == "development":
            return ["http://localhost:5173", "http://127.0.0.1:5173"]
        return [x.strip() for x in (self.allowed_origins or "").split(",") if x.strip()]

    @property
    def ready(self):
        return self.gemini_api_key.get_secret_value().strip() not in ("", "replace-me")

    @model_validator(mode="after")
    def validate_settings(self):
        if self.app_env == "production" and not (self.ready and self.origins):
            raise ValueError("Production requires GEMINI_API_KEY and ALLOWED_ORIGINS")
        for origin in self.origins:
            url = urlsplit(origin)
            if (url.scheme not in ("http", "https") or not url.hostname or url.username is not None
                    or "*" in origin or origin != f"{url.scheme}://{url.netloc}" or url.port == 0):
                raise ValueError("Use explicit HTTP(S) origins without paths")
        if not all(re.fullmatch(r"[A-Za-z0-9._-]+", m) for m in self.models):
            raise ValueError("Invalid model ID")
        return self


settings = Settings()
