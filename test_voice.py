"""Test independant de la voix ElevenLabs, sans passer par Claude ni le serveur.

Sert a isoler le probleme : si ce script produit du son, la chaine
ElevenLabs -> audio est saine et le souci est cote frontend/navigateur.
S'il echoue, le probleme est dans la configuration ElevenLabs elle-meme.

Usage :
    source .venv/bin/activate
    python test_voice.py
"""
from __future__ import annotations

import asyncio
import logging
import subprocess
import sys
import tempfile
from pathlib import Path

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

from voice.tts import TTSError, synthesize  # noqa: E402


async def main() -> None:
    text = "Bonjour, je suis JARVIS."
    print(f"[TEST] Appel ElevenLabs avec le texte : {text!r}")

    try:
        audio = await synthesize(text)
    except TTSError as exc:
        print(f"[TEST] ECHEC : {exc}")
        print("[TEST] -> corrige la config ElevenLabs (.env) avant de toucher au frontend.")
        sys.exit(1)

    print(f"[TEST] OK : {len(audio) / 1024:.1f} KB recus depuis ElevenLabs.")

    out_path = Path(tempfile.gettempdir()) / "jarvis_test_voice.mp3"
    out_path.write_bytes(audio)
    print(f"[TEST] Fichier ecrit : {out_path}")

    if sys.platform == "darwin":
        print("[TEST] Lecture via afplay (Ctrl+C pour arreter)...")
        subprocess.run(["afplay", str(out_path)])
        print("[TEST] Tu as entendu JARVIS ? Si oui, ElevenLabs fonctionne -> le probleme est cote navigateur.")
    else:
        print(f"[TEST] Ouvre ce fichier manuellement pour ecouter : {out_path}")


if __name__ == "__main__":
    asyncio.run(main())
