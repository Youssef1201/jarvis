"""Definition des outils exposes a Claude (tool use / function calling).

Un seul outil pour l'instant : remember_fact, pour la memoire long terme.
D'autres outils (calendrier, meteo, fichiers, controle du Mac...) viendront
se brancher ici plus tard sans toucher au reste du cerveau.
"""
from __future__ import annotations

from typing import Any

from memory.manager import CATEGORIES, MemoryManager

REMEMBER_FACT_TOOL = {
    "name": "remember_fact",
    "description": (
        "Enregistre durablement une information sur l'utilisateur dans la memoire "
        "locale de JARVIS, pour pouvoir la reutiliser dans de futures conversations. "
        "A utiliser uniquement quand l'utilisateur demande explicitement de retenir "
        "quelque chose, ou partage une information clairement destinee a etre gardee "
        "(ex: date d'examen, preference d'apprentissage, projet en cours)."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "category": {
                "type": "string",
                "enum": list(CATEGORIES),
                "description": "profile=identite/contexte perso, preferences=facons d'apprendre/interagir, study=infos etudes (examens, matieres), projects=projets personnels",
            },
            "key": {
                "type": "string",
                "description": "Identifiant court en snake_case pour cette information, ex: 'examen_anatomie'",
            },
            "value": {
                "type": "string",
                "description": "La valeur a retenir, en une phrase claire",
            },
        },
        "required": ["category", "key", "value"],
    },
}

ALL_TOOLS = [REMEMBER_FACT_TOOL]


def execute_tool(memory: MemoryManager, name: str, tool_input: dict[str, Any]) -> str:
    if name == "remember_fact":
        memory.remember(tool_input["category"], tool_input["key"], tool_input["value"])
        return "ok"
    return f"outil inconnu: {name}"
