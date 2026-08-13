# J.A.R.V.I.S -- assistant personnel local

Un assistant vocal personnel, local-first, construit autour de Claude (Anthropic)
comme cerveau, d'ElevenLabs pour la voix, et de faster-whisper pour l'oreille.
Deux modes -- conversation normale et mode etude (medecine, 1ere annee) -- avec
un routage d'intention intelligent, une memoire locale persistante, et un HUD
holographique inspire de JARVIS (Iron Man).

## Architecture

```
jarvis/
├── app.py                 # entree FastAPI (sert le HUD + branche l'API)
├── config.py               # chargement de .env, aucun secret en dur
├── brain/
│   ├── prompts.py           # personnalite, mode etude, prompt de routage
│   ├── router.py            # heuristique + Claude (modele rapide) -> normal | study
│   ├── claude.py            # appel Claude en streaming + tool use
│   └── tools.py              # outil remember_fact (function calling)
├── voice/
│   ├── stt.py                # faster-whisper (local, CPU)
│   └── tts.py                 # ElevenLabs (httpx, streaming HTTP)
├── memory/
│   ├── storage.py             # lecture/ecriture JSON
│   └── manager.py             # profile / preferences / study / projects
├── core/
│   └── conversation.py        # historique glissant par connexion + annulation
├── tools/                     # emplacement reserve aux futurs outils
├── api/
│   ├── routes.py               # REST: health, system, tts, memory
│   └── websocket.py             # boucle temps reel (audio/texte -> Claude -> HUD)
├── frontend/
│   ├── index.html / style.css / app.js   # HUD (vanilla JS, sans dependance)
└── data/memory/                 # memoire locale en JSON (gitignore)
```

**Pourquoi ce decoupage ?** Chaque dossier a une seule responsabilite (cerveau,
voix, memoire, transport temps reel, interface). Pas de microservices, pas de
Docker : un seul process Python, lancable avec `uvicorn`. Ajouter un outil,
changer de moteur STT ou de voix ne touche qu'un fichier.

## Le cerveau : Claude

Deux modeles, un routage intelligent :
- **Mode normal** (conversation, quotidien, humour) -> `CLAUDE_MODEL_FAST`
  (Haiku par defaut) pour la latence.
- **Mode etude** (medecine, sciences, revisions) -> `CLAUDE_MODEL_STUDY`
  (Sonnet par defaut) pour la profondeur et la rigueur.

Le routage (`brain/router.py`) n'est pas un simple `if "medecine" in texte`.
Une courte liste de mots-cles academiques evidents court-circuite l'appel
reseau (latence quasi nulle) ; sinon, un appel rapide a Claude classe
l'**intention** du message ("pourquoi mon coeur accelere quand je cours ?"
-> etude, "tu penses que je devrais courir ?" -> normal). En cas d'echec
reseau, le routeur retombe silencieusement sur le mode normal plutot que de
bloquer la conversation.

La reponse est **streamee** phrase par phrase vers le HUD des les premiers
tokens (voir `brain/claude.py`), pour que l'attente semble courte meme si la
generation complete prend plusieurs secondes.

## La memoire

Quatre fichiers JSON locaux (`data/memory/{profile,preferences,study,projects}.json`),
jamais envoyes ailleurs qu'a Claude sous forme de resume compact injecte dans
le prompt systeme. Quand tu dis "JARVIS, retiens que mon examen d'anatomie est
vendredi", Claude appelle l'outil `remember_fact` (function calling natif
Anthropic, voir `brain/tools.py`) qui ecrit dans `study.json`. Tu peux
consulter, ajouter et supprimer ces souvenirs directement depuis le panneau
"Memoire" du HUD, ou via l'API (`GET/POST/DELETE /api/memory`).

L'historique de conversation, lui, reste en memoire (RAM) par connexion, limite
aux ~8 derniers echanges (`core/conversation.py`) : assez pour garder le fil
("et le sympathique ?"), sans renvoyer tout l'historique a chaque requete.

## La voix

- **Entree (STT)** : `faster-whisper`, modele `small` par defaut, tourne en
  local sur CPU (aucun appel reseau, latence raisonnable pour de courtes
  phrases). Le premier lancement telecharge le modele depuis Hugging Face
  (quelques centaines de Mo) -- prevoir une connexion internet une seule fois.
- **Sortie (TTS)** : ElevenLabs, modele `eleven_turbo_v2_5` (faible latence,
  bon francais), voix definie par `ELEVENLABS_VOICE_ID`.

Le flux : tu parles -> le navigateur enregistre un blob audio (MediaRecorder)
-> envoye en binaire sur le WebSocket -> transcrit -> route vers le bon mode
-> Claude repond en streaming (texte affiche au fil de l'eau) -> une fois la
reponse complete, le HUD recupere l'audio via `POST /api/tts` et le joue en
analysant son amplitude en temps reel (Web Audio API) pour faire pulser la
sphere en rythme avec la voix.

### Debugger un probleme de son

Si tu n'entends rien, isole la chaine etape par etape plutot que de deviner :

1. **Teste ElevenLabs seul, sans Claude ni navigateur** :
   ```bash
   python test_voice.py
   ```
   Ca appelle `/v1/text-to-speech` directement, sauvegarde le mp3 dans
   `/tmp/jarvis_test_voice.mp3` et le joue avec `afplay` (Mac). Si tu
   entends "Bonjour, je suis JARVIS.", ElevenLabs fonctionne -> le
   probleme est cote navigateur. Si ca echoue, corrige `.env` avant
   d'aller plus loin.
2. **Regarde le terminal `uvicorn`** pendant un message : chaque appel
   ElevenLabs logue `[VOICE] Requete ElevenLabs -> ...` puis soit
   `[VOICE] Audio recu : X KB` (succes), soit le code d'erreur HTTP exact.
3. **Regarde la console du navigateur** (F12) : le frontend logue
   `[VOICE] Requete TTS...`, `[VOICE] Audio recu: X KB`, l'etat de
   l'`AudioContext`, et `[VOICE] Playback started/ended`. Une erreur
   `NotAllowedError` veut dire que le navigateur bloque l'autoplay --
   clique une fois sur l'interface (le HUD reveille l'`AudioContext` au
   clic sur le micro ou l'envoi d'un message texte).

Aucune cle API n'est jamais loguee, seulement un apercu masque
(`sk_a1b2...9f3e`) pour verifier que `.env` est bien charge.

## Le HUD

Composition minimaliste centree sur le **JARVIS Core** : une sphere
holographique en canvas 2D (points de Fibonacci projetes en perspective,
relies par des lignes, aucune librairie WebGL) dont chaque point respire
selon son propre rythme (sinusoides superposees) -- jamais parfaitement
ronde, un blob organique qui flotte, pulse et tourne, plutot qu'une forme
geometrique figee. Cinq etats visuels (`idle`, `listening`, `thinking`,
`speaking`, `error`), chacun avec sa couleur/vitesse/amplitude, et une
reactivite reelle a l'audio pendant la lecture TTS.

Autour, quatre modules flottants et semi-transparents (pas de "cards" pleines
a la SaaS -- juste des coins holographiques) :
- **JARVIS CORE STATUS** (statut, cerveau, voix, mode actif) + les actions
  reellement disponibles (entree texte, memoire, coupure de la voix).
- **DNA ANALYSIS** : helice ADN animee, purement decorative, etiquetee
  `DEMO` -- ne pretend analyser aucune donnee reelle.
- **WEATHER** : etiquetee `DEMO` avec une note explicite, en attendant une
  vraie integration meteo.
- **VOICE SYSTEM** : etat ElevenLabs (`READY`/`SPEAKING`) et une waveform
  qui reagit reellement a l'amplitude audio pendant la lecture.

La topbar reste fine et n'affiche que des donnees reelles (CPU/RAM/heure,
etat de connexion). Rien n'est invente : un module sans donnee reelle est
explicitement marque `DEMO` plutot que de simuler une fausse valeur.

## Installation (Mac)

```bash
git clone <ce repo>
cd jarvis
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Remplis `.env` :

```env
ANTHROPIC_API_KEY=sk-ant-...
ELEVENLABS_API_KEY=...
ELEVENLABS_VOICE_ID=...
```

`ANTHROPIC_API_KEY` est obligatoire (c'est le cerveau). `ELEVENLABS_*` est
optionnel : sans cle, JARVIS repond quand meme en texte dans le HUD, juste
sans voix.

## Lancement

```bash
source .venv/bin/activate
uvicorn app:app --reload
```

Puis ouvre `http://127.0.0.1:8000` dans Chrome (recommande pour
`MediaRecorder`/`audio-webm` ; Safari recent fonctionne aussi via un
fallback `audio/mp4`). Autorise le microphone quand demande.

Le premier message vocal peut prendre quelques secondes de plus : le modele
Whisper se charge en arriere-plan des le demarrage du serveur.

## Utiliser JARVIS

- Clique sur le micro pour parler, reclique pour envoyer.
- Pas envie de parler ? Menu -> "Entree texte" pour taper.
- JARVIS parle et tu veux l'interrompre ? Clique sur le bouton stop (ou
  reclique le micro pour reprendre la main directement).
- "JARVIS, retiens que..." enregistre une info dans la memoire locale.
- Menu -> "Memoire" pour voir/editer/supprimer ce que JARVIS sait de toi.

## Securite

- Aucune cle API en dur dans le code ni cote frontend : tout passe par `.env`
  (charge uniquement cote serveur) et n'est jamais logue.
- Les erreurs ElevenLabs/reseau sont capturees et renvoient un message
  generique (jamais le detail brut qui pourrait fuiter une cle).
- Aucune commande systeme, aucun controle du Mac n'est execute par ce projet :
  l'architecture (`tools/`) reserve la place pour ca plus tard, avec
  confirmation explicite obligatoire pour toute action sensible.

## Ce qui a ete teste

Backend : demarrage serveur, toutes les routes REST (`/api/health`,
`/api/system`, `/api/memory` CRUD, `/api/tts`), connexion WebSocket, cycle
d'etats complet (`idle -> thinking -> (speaking) -> idle/error`), heuristique
de routage (`"Explique-moi le potentiel d'action"` -> etude sans appel reseau,
`"Salut JARVIS"` -> normal, cas ambigus renvoyes a Claude), gestion d'erreur
propre quand Claude ou ElevenLabs sont injoignables (pas de crash, message
clair cote HUD).

Frontend : rendu du HUD verifie dans Chromium headless (sphere, horloge, stats
systeme, panneau lateral, entree texte, panneau memoire), aucune erreur
console.

**Non teste dans cet environnement** (sandbox sans micro/haut-parleurs, sans
acces reseau sortant vers Hugging Face/ElevenLabs, et sans cle Anthropic
fournie) : la boucle vocale complete de bout en bout, le telechargement reel
du modele Whisper, et un vrai appel Claude. Cote code, ces chemins sont geres
(gestion d'erreur, fallback, timeouts) mais **teste-les sur ta machine** des
que `.env` est rempli -- notamment le scenario d'interruption ("JARVIS, stop"
via le bouton pendant qu'il parle) et les 7 scenarios du cahier des charges
(conversation, humour, medecine, anatomie, raisonnement avec contexte,
interruption, erreurs API).

## Prochaines etapes (prevues par l'architecture, non implementees)

- Wake word ("JARVIS") -- `tools/` et le websocket sont prets a recevoir un
  detecteur local declenchant automatiquement l'enregistrement.
- Nouveaux outils (calendrier, meteo, fichiers, controle limite du Mac) --
  suivre le schema de `brain/tools.py` (nom, description, JSON schema,
  fonction d'execution), toujours avec confirmation explicite pour les
  actions sensibles.
- TTS en streaming phrase par phrase (actuellement, l'audio est genere une
  fois la reponse texte complete -- deja rapide avec `eleven_turbo_v2_5`,
  mais un decoupage par phrase reduirait encore la latence percue).
