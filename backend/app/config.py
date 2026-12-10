from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings read from environment variables or backend/.env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://logistix:logistix@localhost:5434/logistix"
    # Better Auth runs in Next.js; it signs the JWT and publishes the public keys (JWKS)
    auth_url: str = "http://localhost:3000"
    allowed_origins: str = "http://localhost:3000"

    @property
    def jwks_url(self) -> str:
        return f"{self.auth_url}/api/auth/jwks"

    @property
    def origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",")]


settings = Settings()
