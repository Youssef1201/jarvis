"""Routes REST : sante systeme, synthese vocale, memoire consultable/modifiable."""
from __future__ import annotations

import psutil
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel

from config import settings
from memory.manager import CATEGORIES, create_default_manager
from voice.tts import TTSError, synthesize

router = APIRouter()
memory = create_default_manager()


@router.get("/health")
async def health():
    return {
        "status": "ok",
        "claude_configured": settings.claude_configured,
        "elevenlabs_configured": settings.elevenlabs_configured,
    }


@router.get("/system")
async def system_stats():
    """Stats systeme legeres pour le HUD (pas de surcharge, juste CPU/RAM)."""
    return {
        "cpu_percent": psutil.cpu_percent(interval=None),
        "ram_percent": psutil.virtual_memory().percent,
    }


class TTSRequest(BaseModel):
    text: str


@router.post("/tts")
async def tts(payload: TTSRequest):
    try:
        audio = await synthesize(payload.text)
    except TTSError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return Response(content=audio, media_type="audio/mpeg")


@router.get("/memory")
async def get_memory():
    return memory.get_all()


class MemoryWrite(BaseModel):
    category: str
    key: str
    value: str


@router.post("/memory")
async def write_memory(payload: MemoryWrite):
    if payload.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Categorie invalide")
    memory.remember(payload.category, payload.key, payload.value)
    return {"status": "ok"}


@router.delete("/memory/{category}/{key}")
async def delete_memory(category: str, key: str):
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Categorie invalide")
    if not memory.forget(category, key):
        raise HTTPException(status_code=404, detail="Cle introuvable")
    return {"status": "ok"}
