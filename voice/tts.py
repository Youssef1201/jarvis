"""Synthese vocale via ElevenLabs. La voix de JARVIS."""
from __future__ import annotations

import httpx

from config import settings

ELEVENLABS_URL = "https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"


class TTSError(RuntimeError):
    pass


async def synthesize(text: str) -> bytes:
    """Renvoie l'audio (mp3) genere par ElevenLabs pour le texte donne."""
    if not settings.elevenlabs_configured:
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

    try:
        async with httpx.AsyncClient(timeout=30.0) as http_client:
            response = await http_client.post(url, headers=headers, json=payload)
    except httpx.HTTPError as exc:
        raise TTSError(f"Impossible de contacter ElevenLabs ({exc.__class__.__name__})") from exc

    if response.status_code != 200:
        # On ne loggue jamais le contenu qui pourrait inclure la cle -> on ne remonte que le statut.
        raise TTSError(f"ElevenLabs a repondu {response.status_code}: {response.text[:200]}")

    return response.content
