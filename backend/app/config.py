import os
from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    # App
    PROJECT_NAME: str = "FaceMatch Digital Attendance API"
    VERSION: str = "1.0.1"
    API_V1_STR: str = "/api"

    # Database: Supports cloud PostgreSQL via DATABASE_URL or defaults to local SQLite
    DATABASE_URL: str = f"sqlite:///{BASE_DIR}/attendance.db"

    # Local Storage paths (used for caching or local development)
    STORAGE_DIR: Path = BASE_DIR / "storage"
    ENROLLMENT_DIR: Path = STORAGE_DIR / "enrollments"
    SESSIONS_DIR: Path = STORAGE_DIR / "sessions"

    # Firebase Cloud Storage (checks both firebase-key.json and firebase-key.json.json)
    FIREBASE_CREDENTIALS_PATH: str = str(BASE_DIR / "firebase-key.json")
    FIREBASE_STORAGE_BUCKET: Optional[str] = None

    # Biometric Model paths
    DETECTOR_MODEL: Path = BASE_DIR / "models/face_detection_yunet_2026may.onnx"
    RECOGNIZER_MODEL: Path = BASE_DIR / "models/face_recognition_sface_2021dec.onnx"

    # Recognition thresholds
    COSINE_THRESHOLD: float = 0.45
    MINIMUM_MARGIN: float = 0.05

    # CORS Allowed Origins (comma-separated, e.g. https://my-app.vercel.app)
    CORS_ORIGINS: str = ""

    @field_validator("DATABASE_URL", mode="before")
    def clean_database_url(cls, v: str) -> str:
        if isinstance(v, str):
            v = v.strip()
            # If postgresql:// is provided without driver, psycopg2 works with postgresql://
            # Neon usually provides postgresql://
        return v

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()

# Check if user saved firebase key as firebase-key.json.json (common Windows extension issue)
if not Path(settings.FIREBASE_CREDENTIALS_PATH).exists():
    alt_key = BASE_DIR / "firebase-key.json.json"
    if alt_key.exists():
        settings.FIREBASE_CREDENTIALS_PATH = str(alt_key)

# Auto-detect bucket if not set in .env
if not settings.FIREBASE_STORAGE_BUCKET:
    key_p = Path(settings.FIREBASE_CREDENTIALS_PATH)
    if key_p.exists():
        try:
            import json
            with open(key_p, "r", encoding="utf-8") as f:
                key_data = json.load(f)
                proj_id = key_data.get("project_id")
                if proj_id:
                    # In Firebase, default bucket is <project_id>.firebasestorage.app or <project_id>.appspot.com
                    settings.FIREBASE_STORAGE_BUCKET = f"{proj_id}.firebasestorage.app"
        except Exception:
            pass

# Ensure local storage directories exist
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
settings.ENROLLMENT_DIR.mkdir(parents=True, exist_ok=True)
settings.SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
