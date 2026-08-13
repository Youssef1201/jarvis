"""Gestion de la memoire personnelle et locale de JARVIS.

Quatre categories simples, chacune un fichier JSON sous data/memory/ :
  - profile      : qui est l'utilisateur (nom, cursus, etc.)
  - preferences  : comment il aime apprendre / interagir
  - study        : infos liees aux etudes (examens, matieres, notes a retenir)
  - projects     : projets personnels en cours

Chaque entree est {cle: {"value": ..., "updated_at": ...}}. Pas de base de
donnees : un etudiant doit pouvoir ouvrir le fichier JSON et comprendre ce
qu'il contient.
"""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from memory.storage import read_json, write_json

CATEGORIES = ("profile", "preferences", "study", "projects")


class MemoryManager:
    def __init__(self, base_dir: Path):
        self.base_dir = base_dir

    def _path(self, category: str) -> Path:
        if category not in CATEGORIES:
            raise ValueError(f"Categorie de memoire inconnue: {category}")
        return self.base_dir / f"{category}.json"

    def remember(self, category: str, key: str, value: str) -> None:
        data = read_json(self._path(category))
        data[key] = {"value": value, "updated_at": datetime.now(timezone.utc).isoformat()}
        write_json(self._path(category), data)

    def forget(self, category: str, key: str) -> bool:
        path = self._path(category)
        data = read_json(path)
        if key in data:
            del data[key]
            write_json(path, data)
            return True
        return False

    def get_category(self, category: str) -> dict[str, Any]:
        return read_json(self._path(category))

    def get_all(self) -> dict[str, dict[str, Any]]:
        return {c: self.get_category(c) for c in CATEGORIES}

    def context_string(self, max_entries_per_category: int = 12) -> str:
        """Formate la memoire en texte compact a injecter dans le system prompt."""
        all_mem = self.get_all()
        if not any(all_mem.values()):
            return ""

        labels = {
            "profile": "Profil",
            "preferences": "Preferences",
            "study": "Etudes",
            "projects": "Projets",
        }
        blocks = []
        for category, entries in all_mem.items():
            if not entries:
                continue
            items = list(entries.items())[-max_entries_per_category:]
            lines = [f"- {key}: {v['value']}" for key, v in items]
            blocks.append(f"{labels[category]}:\n" + "\n".join(lines))
        if not blocks:
            return ""
        return "Ce que tu sais deja sur l'utilisateur (memoire locale) :\n\n" + "\n\n".join(blocks)


def create_default_manager() -> MemoryManager:
    from config import settings

    return MemoryManager(settings.memory_dir)
