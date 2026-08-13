"""Speech-to-text local via faster-whisper.

Role unique : transformer la voix en texte. Ce n'est PAS le cerveau de
JARVIS, juste son systeme auditif. Tourne localement sur le Mac (CPU,
compute_type int8), pas d'appel reseau, faible latence pour de courtes
phrases.
"""
from __future__ import annotations

import asyncio
import logging
import tempfile
from pathlib import Path

from config import settings

logger = logging.getLogger("jarvis.voice.stt")

_model = None
_model_lock = asyncio.Lock()


def _load_model():
    from faster_whisper import WhisperModel

    logger.info("Chargement du modele Whisper '%s' (%s/%s)...", settings.whisper_model_size, settings.whisper_device, settings.whisper_compute_type)
    return WhisperModel(
        settings.whisper_model_size,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )


async def get_model():
    global _model
    if _model is None:
        async with _model_lock:
            if _model is None:
                loop = asyncio.get_running_loop()
                _model = await loop.run_in_executor(None, _load_model)
    return _model


def _transcribe_sync(model, path: str) -> str:
    segments, _info = model.transcribe(
        path,
        language=settings.whisper_language,
        vad_filter=True,
        beam_size=5,
    )
    return " ".join(segment.text.strip() for segment in segments).strip()


async def transcribe_audio(audio_bytes: bytes, suffix: str = ".webm") -> str:
    """Transcrit un blob audio (webm/opus, mp4, wav...) en texte francais."""
    if not audio_bytes:
        return ""

    model = await get_model()
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=True) as tmp:
        tmp.write(audio_bytes)
        tmp.flush()
        loop = asyncio.get_running_loop()
        text = await loop.run_in_executor(None, _transcribe_sync, model, tmp.name)
    return text


async def preload() -> None:
    """Precharge le modele au demarrage du serveur pour eviter la latence au premier message."""
    try:
        await get_model()
    except Exception:
        logger.exception("Impossible de precharger le modele Whisper")
