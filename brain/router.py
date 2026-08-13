"""Routage d'intention : mode NORMAL (conversation) vs mode ETUDE (pedagogie).

Deux niveaux :
1. Heuristique rapide (regex) pour les cas evidents -> latence quasi nulle.
2. Sinon, un appel au modele rapide de Claude qui classe l'INTENTION reelle
   du message (pas juste la presence d'un mot-cle), comme demande.
"""
from __future__ import annotations

import re

from anthropic import AsyncAnthropic

from brain.prompts import ROUTER_SYSTEM
from config import settings

STUDY_KEYWORDS = re.compile(
    r"\b("
    r"anatomie\w*|physiologi\w*|histologi\w*|biochimi\w*|"
    r"biologie cellulaire|genetiqu\w*|biophysiqu\w*|pharmacologi\w*|patholog\w*|"
    r"neurosciences?|potentiel d'action|cycle de krebs|systeme nerveux|"
    r"debit cardiaque|mitochondri\w*|membrane plasmique|synapse\w*|neurone\w*|"
    r"hormone\w*|enzyme\w*|glycolyse|chromosome\w*|ADN|ARN|"
    r"appareil (digestif|respiratoire|urinaire|cardiovasculaire)|"
    r"cours de|revise\w*|revision\w*|examen d[e']|qcm|fiche de revision"
    r")\b",
    re.IGNORECASE,
)

CASUAL_GREETING = re.compile(
    r"^\s*(salut|coucou|bonjour|bonsoir|hey|yo|ca va|ça va|merci|stop|arrete|arrête)\W*\s*\w{0,15}\s*$",
    re.IGNORECASE,
)


async def classify_mode(client: AsyncAnthropic, text: str) -> str:
    """Retourne 'study' ou 'normal'."""
    if STUDY_KEYWORDS.search(text):
        return "study"
    if CASUAL_GREETING.match(text) or len(text.strip()) < 3:
        return "normal"

    try:
        response = await client.messages.create(
            model=settings.claude_model_fast,
            max_tokens=5,
            temperature=0,
            system=ROUTER_SYSTEM,
            messages=[{"role": "user", "content": text}],
        )
        label = "".join(
            block.text for block in response.content if block.type == "text"
        ).strip().lower()
        return "study" if "etude" in label else "normal"
    except Exception:
        # En cas de souci reseau/API, on reste en mode normal plutot que de bloquer.
        return "normal"


def model_for_mode(mode: str) -> str:
    return settings.claude_model_study if mode == "study" else settings.claude_model_fast
