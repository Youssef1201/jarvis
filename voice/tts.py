"""Synthese vocale via ElevenLabs. La voix de JARVIS."""
from __future__ import annotations

import logging

import httpx

from config import settings

logger = logging.getLogger("jarvis.voice.tts")

ELEVENLABS_URL = "https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"


class TTSError(RuntimeError):
    pass


def _masked(key: str) -> str:
    """Apercu inoffensif d'une cle pour le diagnostic (jamais la cle entiere)."""
    if len(key) <= 8:
        return "***"
    return f"{key[:4]}...{key[-4:]} ({len(key)} car.)"


async def synthesize(text: str) -> bytes:
    """Renvoie l'audio (mp3) genere par ElevenLabs pour le texte donne."""
    if not settings.elevenlabs_configured:
        logger.warning("[VOICE] ElevenLabs non configure (cle API ou voice ID manquant dans .env)")
        raise TTSError("ElevenLabs n'est pas configure (cle API ou voice ID manquant dans .env)")
    if not text.strip():
        raise TTSError("Texte vide")

    url = ELEVENLABS_URL.format(voice_id=settings.elevenlabs_voice_id)
    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }
    payload = {
        "text": text,
        "model_id": settings.elevenlabs_model_id,
        "voice_settings": {"stability": 0.45, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True},
    }

    logger.info(
        "[VOICE] Requete ElevenLabs -> voice_id=%s model=%s cle=%s texte=%d car.",
        settings.elevenlabs_voice_id,
        settings.elevenlabs_model_id,
        _masked(settings.elevenlabs_api_key),
        len(text),
    )

    try:
        async with httpx.AsyncClient(timeout=30.0) as http_client:
            response = await http_client.post(url, headers=headers, json=payload)
    except httpx.HTTPError as exc:
        logger.error("[VOICE] Echec reseau vers ElevenLabs: %s", exc.__class__.__name__)
        raise TTSError(f"Impossible de contacter ElevenLabs ({exc.__class__.__name__})") from exc

    if response.status_code != 200:
        # On ne loggue jamais le contenu qui pourrait inclure la cle -> on ne remonte que le statut.
        logger.error("[VOICE] ElevenLabs a repondu %s: %s", response.status_code, response.text[:200])
        raise TTSError(f"ElevenLabs a repondu {response.status_code}: {response.text[:200]}")

    content_type = response.headers.get("content-type", "?")
    logger.info(
        "[VOICE] Audio recu : %.1f KB, content-type=%s",
        len(response.content) / 1024,
        content_type,
    )
    return response.content
