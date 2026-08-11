"""Configuration centralisee de JARVIS. Charge les secrets depuis .env, jamais en dur."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


@dataclass(frozen=True)
class Settings:
    anthropic_api_key: str = field(default_factory=lambda: os.getenv("ANTHROPIC_API_KEY", ""))
    claude_model_fast: str = field(default_factory=lambda: os.getenv("CLAUDE_MODEL_FAST", "claude-haiku-4-5-20251001"))
    claude_model_study: str = field(default_factory=lambda: os.getenv("CLAUDE_MODEL_STUDY", "claude-sonnet-5"))

    elevenlabs_api_key: str = field(default_factory=lambda: os.getenv("ELEVENLABS_API_KEY", ""))
    elevenlabs_voice_id: str = field(default_factory=lambda: os.getenv("ELEVENLABS_VOICE_ID", ""))
    elevenlabs_model_id: str = field(default_factory=lambda: os.getenv("ELEVENLABS_MODEL_ID", "eleven_turbo_v2_5"))

    whisper_model_size: str = field(default_factory=lambda: os.getenv("WHISPER_MODEL_SIZE", "small"))
    whisper_language: str = field(default_factory=lambda: os.getenv("WHISPER_LANGUAGE", "fr"))
    whisper_device: str = field(default_factory=lambda: os.getenv("WHISPER_DEVICE", "cpu"))
    whisper_compute_type: str = field(default_factory=lambda: os.getenv("WHISPER_COMPUTE_TYPE", "int8"))

    host: str = field(default_factory=lambda: os.getenv("HOST", "127.0.0.1"))
    port: int = field(default_factory=lambda: int(os.getenv("PORT", "8000")))

    memory_dir: Path = field(default_factory=lambda: BASE_DIR / os.getenv("MEMORY_DIR", "data/memory"))

    @property
    def claude_configured(self) -> bool:
        return bool(self.anthropic_api_key)

    @property
    def elevenlabs_configured(self) -> bool:
        return bool(self.elevenlabs_api_key and self.elevenlabs_voice_id)


settings = Settings()
settings.memory_dir.mkdir(parents=True, exist_ok=True)
