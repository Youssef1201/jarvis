"""Etat de conversation par connexion : historique court + gestion de l'interruption.

On ne renvoie pas tout l'historique a Claude a chaque tour (couteux et inutile) :
on garde une fenetre glissante des derniers echanges, suffisante pour le fil
de la conversation ("et le sympathique ?" -> comprend qu'on parle toujours du
systeme nerveux autonome).
"""
from __future__ import annotations

import asyncio
from collections import deque
from dataclasses import dataclass, field

MAX_TURNS = 8  # ~8 echanges user/assistant conserves en contexte


@dataclass
class ConversationState:
    history: deque[dict[str, str]] = field(default_factory=lambda: deque(maxlen=MAX_TURNS * 2))
    cancel_event: asyncio.Event = field(default_factory=asyncio.Event)
    last_mode: str = "normal"

    def add_user(self, text: str) -> None:
        self.history.append({"role": "user", "content": text})

    def add_assistant(self, text: str) -> None:
        if text.strip():
            self.history.append({"role": "assistant", "content": text})

    def messages_with(self, user_text: str) -> list[dict[str, str]]:
        return [*self.history, {"role": "user", "content": user_text}]

    def request_cancel(self) -> None:
        self.cancel_event.set()

    def reset_cancel(self) -> None:
        self.cancel_event = asyncio.Event()
