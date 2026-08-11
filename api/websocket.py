"""Boucle temps reel : audio/texte -> STT -> routage -> Claude (streaming) -> HUD.

Le protocole est volontairement simple :
  Client -> serveur : frames binaires (audio enregistre) ou JSON
                       {"type": "text_message", "text": ...} | {"type": "interrupt"} | {"type": "ping"}
  Serveur -> client : JSON uniquement
                       {"type": "state", "state": "idle|listening|thinking|speaking|error"}
                       {"type": "transcript", "text": ...}
                       {"type": "mode", "mode": "normal|study"}
                       {"type": "response_delta", "text": ...}
                       {"type": "response_done", "text": ..., "mode": ...}
                       {"type": "response_cancelled"}
                       {"type": "error", "message": ...}
"""
from __future__ import annotations

import asyncio
import json
import logging

from fastapi import WebSocket, WebSocketDisconnect

from brain.claude import client as anthropic_client
from brain.claude import stream_reply
from brain.prompts import build_system_prompt
from brain.router import classify_mode, model_for_mode
from core.conversation import ConversationState
from memory.manager import MemoryManager
from voice.stt import transcribe_audio

logger = logging.getLogger("jarvis.ws")


async def send_state(ws: WebSocket, state: str) -> None:
    await ws.send_json({"type": "state", "state": state})


async def handle_connection(ws: WebSocket, memory: MemoryManager) -> None:
    await ws.accept()
    conv = ConversationState()
    await send_state(ws, "idle")

    try:
        while True:
            message = await ws.receive()
            if message.get("type") == "websocket.disconnect":
                break
            if message.get("bytes") is not None:
                await handle_audio(ws, conv, memory, message["bytes"])
            elif message.get("text") is not None:
                await handle_text_frame(ws, conv, memory, message["text"])
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("Erreur inattendue sur la connexion websocket")


async def handle_text_frame(ws: WebSocket, conv: ConversationState, memory: MemoryManager, raw: str) -> None:
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        return

    mtype = payload.get("type")
    if mtype == "text_message":
        text = (payload.get("text") or "").strip()
        if text:
            await run_claude_turn(ws, conv, memory, text)
    elif mtype == "interrupt":
        conv.request_cancel()
        await send_state(ws, "idle")
    elif mtype == "ping":
        await ws.send_json({"type": "pong"})


async def handle_audio(ws: WebSocket, conv: ConversationState, memory: MemoryManager, audio_bytes: bytes) -> None:
    await send_state(ws, "thinking")
    try:
        text = await transcribe_audio(audio_bytes)
    except Exception as exc:
        logger.exception("Erreur de transcription")
        await ws.send_json({"type": "error", "message": f"Je n'ai pas pu comprendre l'audio ({exc})."})
        await send_state(ws, "error")
        await asyncio.sleep(1.0)
        await send_state(ws, "idle")
        return

    if not text:
        await ws.send_json({"type": "error", "message": "Je n'ai rien entendu de comprehensible."})
        await send_state(ws, "idle")
        return

    await ws.send_json({"type": "transcript", "text": text})
    await run_claude_turn(ws, conv, memory, text)


async def run_claude_turn(ws: WebSocket, conv: ConversationState, memory: MemoryManager, text: str) -> None:
    conv.reset_cancel()
    conv.add_user(text)

    mode = await classify_mode(anthropic_client, text)
    conv.last_mode = mode
    model = model_for_mode(mode)
    system = build_system_prompt(mode, memory.context_string())
    messages = list(conv.history)

    await ws.send_json({"type": "mode", "mode": mode})
    await send_state(ws, "thinking")

    first_chunk = True
    async for event in stream_reply(system, messages, model, memory, conv.cancel_event):
        etype = event["type"]
        if etype == "delta":
            if first_chunk:
                await send_state(ws, "speaking")
                first_chunk = False
            await ws.send_json({"type": "response_delta", "text": event["text"]})
        elif etype == "done":
            conv.add_assistant(event["text"])
            await ws.send_json({"type": "response_done", "text": event["text"], "mode": mode})
            await send_state(ws, "idle")
        elif etype == "cancelled":
            conv.add_assistant(event.get("text", ""))
            await ws.send_json({"type": "response_cancelled"})
            await send_state(ws, "idle")
        elif etype == "error":
            logger.error("Erreur Claude: %s", event["message"])
            await ws.send_json({"type": "error", "message": "Le cerveau de JARVIS ne repond pas. Verifie ANTHROPIC_API_KEY."})
            await send_state(ws, "error")
            await asyncio.sleep(1.0)
            await send_state(ws, "idle")
