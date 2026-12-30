# La voix d'Orion

Voix originale, calculée sur l'appareil, gratuite, sans compte. Aucun acteur n'est imité ni cloné : les timbres sont des mélanges pondérés des voix libres du modèle.

## Pourquoi Supertonic 3

Mesuré ici sur les mêmes phrases françaises (4 processeurs virtuels, 2 fils). « Naturel » est le score DNSMOS, une estimation automatique de 1 à 5 : elle classe, elle ne remplace pas l'oreille.

| Moteur | Hauteur | Naturel | Calcul pour 1 s de parole | Licence | Verdict |
|---|---|---|---|---|---|
| Piper Tom (ancienne voix) | 133 Hz | 3,01 | non repris ici | corpus AGPLv3 | remplacée |
| Piper miro | 99 Hz | 2,91 | 0,06 s | à vérifier | grave mais terne |
| Piper Pierre (UPMC) | 133 Hz | 3,35 | 0,05 s | CC BY-SA 4.0 | propre, peu grave |
| Piper Gilles | 95 Hz | 3,40 | non relevé | CC0 | voyelles nasales absentes |
| **Supertonic 3, mélange Orion** | **95 Hz** | **3,40 à 3,47** | 0,16 s (Node), 0,95 s (navigateur) | code MIT, poids OpenRAIL-M | **retenue** |

Non mesurés, parce que leurs poids n'étaient pas accessibles depuis l'environnement de développement ou que PyTorch ne s'y installait pas : Pocket TTS (Kyutai), Chatterbox, F5-TTS, Fish Speech, MeloTTS, voix natives de macOS. Kokoro n'offre qu'une voix française, féminine.

Le dépôt d'origine de Supertonic est archivé : le modèle ne recevra plus de mise à jour. Il reste téléchargeable et sa licence ne change pas.

## La chaîne

texte → `prononciation.ts` et `lexique.ts` (sigles, unités, ions) → direction (`spark/direction.ts`, `spark/naturel.ts`) → modèle → `signature/analyse.ts` → `signature/lecteur.js` (hauteur, formants, vitesse, relief, pauses, sans refaire la phrase) → `signature/chaine.ts` (égalisation, compression, chaleur, résonance, synthèse, espace, limiteur).

Effet mesuré de la chaîne, naturel avant → après, puis erreurs de transcription :

| Profil | Naturel | Erreurs |
|---|---|---|
| ORION | 3,40 → 3,32 | 0,6 % → 0,6 % |
| STARK | 3,41 → 3,22 | 0,6 % → 0,6 % |
| TESS | 3,36 → 3,23 | 0,6 % → 2,7 % |
| HUMAN | 3,40 → 3,42 | 0,6 % → 0,6 % |
| SYNTHETIC | 3,36 → 2,93 | 0,9 % → 0,6 % |

## Conversation

`tour.ts` décide quand répondre d'après la phrase entendue : environ 0,6 s après une question, jusqu'à 1,9 s après « et du coup ». Il reconnaît son propre écho et ne s'arrête pas pour un « mm ». `correction.ts` rattrape les termes mal transcrits, seulement s'ils se prononcent pareil.

| Maillon, mesuré dans l'environnement de développement | Mac (serveur local) | claude.ai (navigateur) |
|---|---|---|
| Fin de phrase → texte compris | 2,1 à 2,4 s (Whisper small) | 0,6 à 0,8 s (dictée simulée) |
| dont transcription de 5 s de parole | 0,8 s (Whisper base), 2,4 à 3,3 s (Whisper small) | sans objet |
| Première phrase fabriquée | 0,8 à 0,9 s | 1,7 s |
| Interruption → silence | 0,17 s | 0,13 à 0,30 s |

Pour converser, l'installation légère (350 Mo) répond plus vite ; la précise (790 Mo) reconnaît mieux les termes rares. Ce ne sont pas des mesures de MacBook. Le laboratoire vocal affiche celles de l'appareil.

## Essayer

- `npm run voix` : voix et micro du Mac. `npm run voix-navigateur` : voix pour l'édition web (dans `dist/voix`, jamais versée au dépôt).
- `node tests/voix-navigateur.mjs [reponse|labo|conversation]`, `node tests/voix-serveur.mjs`, `node tests/voix-conversation.mjs` (son réel dans le micro du navigateur). Les deux derniers demandent `ORION_MODELES`.
