from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings read from environment variables or backend/.env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://logistix:logistix@localhost:5434/logistix"
    # Better Auth runs in Next.js; it signs the JWT and publishes the public keys (JWKS)
    auth_url: str = "http://localhost:3000"
    allowed_origins: str = "http://localhost:3000"
    # Links in mails point here
    app_url: str = "http://localhost:3000"
    # Mail for notifications, the same settings as the frontend's .env.local. Without them mails go to the log.
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 465
    smtp_user: str | None = None
    smtp_pass: str | None = None
    mail_from: str | None = None
    # Signs notifications to phones and browsers (python -m scripts.vapid_key). Without it they are off.
    vapid_private_key: str | None = None
    # The only e-mails that may be admins (comma separated). The is_admin flag alone is not enough:
    # the account's verified e-mail must also be on this list, and the list lives only on the server.
    admin_emails: str = ""

    @property
    def jwks_url(self) -> str:
        return f"{self.auth_url}/api/auth/jwks"

    # Vercel sets VERCEL=1 in its functions
    vercel: str | None = None

    @property
    def serverless(self) -> bool:
        return bool(self.vercel)

    @property
    def sqlalchemy_url(self) -> str:
        """Hosted databases hand out postgres:// URLs; SQLAlchemy needs to be told to use psycopg 3."""
        url = self.database_url
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix) :]
        return url

    @property
    def admins(self) -> set[str]:
        return {email.strip().lower() for email in self.admin_emails.split(",") if email.strip()}

    @property
    def origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",")]


settings = Settings()
