"""Client Claude : le cerveau de JARVIS. Reponses en streaming + tool use."""
from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from typing import Any

from anthropic import AsyncAnthropic

from brain.tools import ALL_TOOLS, execute_tool
from config import settings
from memory.manager import MemoryManager

client = AsyncAnthropic(api_key=settings.anthropic_api_key or "missing")

MAX_TOKENS = 1024


async def stream_reply(
    system: str,
    messages: list[dict[str, Any]],
    model: str,
    memory: MemoryManager,
    cancel_event: asyncio.Event | None = None,
) -> AsyncIterator[dict[str, Any]]:
    """Genere la reponse de Claude en streaming.

    Emet des evenements: {"type": "delta", "text": ...}, {"type": "done", "text": full},
    {"type": "cancelled"} ou {"type": "error", "message": ...}.
    """
    full_text = ""
    try:
        async with client.messages.stream(
            model=model,
            max_tokens=MAX_TOKENS,
            system=system,
            messages=messages,
            tools=ALL_TOOLS,
        ) as stream:
            async for chunk in stream.text_stream:
                if cancel_event is not None and cancel_event.is_set():
                    yield {"type": "cancelled", "text": full_text}
                    return
                full_text += chunk
                yield {"type": "delta", "text": chunk}
            final_message = await stream.get_final_message()

        for block in final_message.content:
            if block.type == "tool_use":
                execute_tool(memory, block.name, block.input)

        yield {"type": "done", "text": full_text}
    except Exception as exc:  # noqa: BLE001 - on remonte l'erreur au websocket, pas de crash serveur
        yield {"type": "error", "message": str(exc)}
