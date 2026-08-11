"""Point d'entree de JARVIS.

Lancement local :
    source .venv/bin/activate
    uvicorn app:app --reload
"""
from __future__ import annotations

import asyncio
import logging
from pathlib import Path

from fastapi import FastAPI, WebSocket
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from api.routes import memory, router as api_router
from api.websocket import handle_connection
from config import settings
from voice.stt import preload as preload_whisper

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("jarvis")

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"

app = FastAPI(title="JARVIS")
app.include_router(api_router, prefix="/api")
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")


@app.on_event("startup")
async def on_startup() -> None:
    if not settings.claude_configured:
        logger.warning("ANTHROPIC_API_KEY manquant : configure .env pour activer le cerveau de JARVIS.")
    if not settings.elevenlabs_configured:
        logger.warning("ElevenLabs non configure : JARVIS repondra en texte uniquement, sans voix.")
    asyncio.create_task(preload_whisper())


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(FRONTEND_DIR / "index.html")


@app.websocket("/ws")
async def ws_endpoint(websocket: WebSocket) -> None:
    await handle_connection(websocket, memory)
