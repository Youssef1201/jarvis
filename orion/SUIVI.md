# Suivi d'Orion

Fichier de reprise : lire ceci d'abord, puis `README.md`. Branche `orion`, dossier `orion/`. L'ancien projet, à la racine du dépôt, n'a pas été modifié.

## Version 2.1 : la voix (30 décembre 2026)

Voix originale, cinq profils, laboratoire vocal, conversation avec interruption. Tout est dans `docs/VOIX.md`. Vérifié : `tests/voix.test.ts`, `tests/voix-navigateur.mjs`, `tests/voix-serveur.mjs`, `tests/voix-conversation.mjs` (son réel dans le micro).

**Pas encore vérifié** : écoute humaine, MacBook, écho d'un vrai haut-parleur dans un vrai micro, vraie dictée de claude.ai.

## Version 2 : application installable et SPARK (30 décembre 2026)

Édition en ligne (`nuage/`, `src/donnees/{nuage,session}.ts`, `src/ui/{acces,esprit}.tsx`, `src/cerveau/esprit.ts`) et moteur de personnalité (`spark/`, voir `docs/SPARK.md`).

| Vérifié automatiquement | Où |
|---|---|
| Accès, sessions, frein, clé chiffrée, synchronisation, budget, notifications, veille | `tests/nuage.test.ts` (serveur) et `tests/workerd.mjs` (moteur réel de Cloudflare, en local) |
| Personnalité : silence, initiative, registres, mémoire, absence de réplique stockée | `tests/spark.test.ts` |
| Fusion de deux appareils, voix, actions, budget Mac | `tests/client.test.ts` |
| Première rencontre, réponse, souvenir, rappel, refus, mode bloc, deux appareils, conflit hors ligne, Face ID simulé, mode avion, dictée, mains libres | `tests/application.mjs` |

**Pas encore vérifié** : vraie API Claude (qualité de l'humour et des initiatives), vrai compte Cloudflare, vrai iPhone, vrai MacBook, vraies notifications Apple, vraie voix dans Whisper.

À savoir : sur iPhone, la voix est celle du système ; Apple ne laisse pas une application web écouter ni parler écran éteint. Une conversation modifiée des deux côtés est réunie ; pour le reste, la version la plus récente gagne.

## Version 1 : fait et testé (29 décembre 2026)

| Scénario | Ce qui est vérifié automatiquement |
|---|---|
| A Humérus | tubercule majeur, trois insertions exactes, mouvement, nerf radial, lésion avec main tombante |
| B Glucose | leçon de 14 étapes jouée jusqu'au bout : organes, molécule, membrane, schéma, glycolyse |
| C ATP | 12 étapes : cellule, membranes, gradient, synthase, cyanure, découplant |
| D Photons | 12 étapes, énergies calculées (iode K à 100 keV : 66,8 keV) |
| E Cœur | la phrase « éjection » tombe sur la phase d'éjection, valves ouvertes |
| F Annales | import, comptes réels, question répétée, entraînement sur la vraie question, source citée |
| G Interruption | zoom sans couper, retour, digression puis reprise, reformulation |
| H Mémoire | retrouvée après redémarrage du serveur, effacement réel |
| P Programme | pack `.orion`, avancement, figure du sujet, note par cours, dossier entier, doublon, scan lu sur place, reprise après redémarrage |
| I Budget | dépense notée, appel bloqué avant l'envoi, message affiché |

Aussi : modes QCM, oral, reconnaissance 3D, 16 simulations, voix locale (synthèse, synchronisation, interruption), transcription, édition web avec un faux environnement claude.ai.

## Pas testé en conditions réelles

- **Aucun appel à la vraie API Claude** : faux serveur aux mêmes formats. La qualité des explications de l'IA reste à juger.
- **Aucun Mac** : l'application a tourné avec le même Electron sous Linux (ouverture, pack, seconde ouverture, arrêt du serveur, voix, transcription). `installer.sh` a tourné avec de faux outils macOS sur la vraie archive Mac. Signature locale, autorisation du micro et double-clic sur un `.orion` restent à essayer. Les 60 images par seconde sur MacBook Air ne sont pas mesurées.
- Micro réel : seule la chaîne synthèse puis transcription a été essayée. Whisper y déforme des termes comme « humérus » ; à vérifier avec une vraie voix.
- Mot de réveil, lecture de photos par l'IA, qualité de l'attache question vers cours (par mots-clés, parfois approximative).

## Limites connues

- Scapula fixe pendant l'abduction ; muscles déformés par interpolation, sans mécanique.
- La veine porte du modèle est un court segment. Certaines petites branches nerveuses manquent.
- Table de myologie : principaux muscles seulement ; les autres affichent « non renseigné ».
- Scans : sur trois vrais sujets, 30, 19 et 50 questions reconnues, dont 26, 18 et 29 avec leurs cinq propositions. QCM reconnus seulement s'ils sont numérotés avec des propositions A à E.
- Notions d'annales extraites par statistique sur les mots : quelques-unes peuvent être maladroites.

## Décisions

1. Un seul code pour deux éditions, pour garder une option à 0 €.
2. Commandes et leçons traitées localement ; l'IA ne sert qu'au raisonnement libre.
3. L'IA renvoie des lignes JSON validées, jouées dès leur arrivée, calées sur la parole.
4. La maîtrise ne monte que par des réponses, jamais par le temps passé.
5. `sherpa-onnx-node` figé en 1.13.8 : la version 2 a retiré la conversion texte vers phonèmes nécessaire aux voix Piper.

6. Application Mac assemblée sur place par `installer.sh` : sans compte développeur Apple, une application téléchargée toute faite serait bloquée par macOS.
7. Moteur lancé à part avec `ELECTRON_RUN_AS_NODE` ; il s'arrête avec la fenêtre.
8. Les cours personnels voyagent dans un pack `.orion` hors du dépôt, qui est public.

## Mettre à jour l'application Mac

`npm run build`, valider, pousser sur `orion`, puis relancer la commande d'installation. Pour changer d'Electron : version et deux empreintes dans `installer.sh`.

## Mettre à jour l'édition web

`npm run build`, puis demander à Claude de republier le contenu de `dist/` dans l'artefact privé « Orion » (capacités déclarées : sample avec images, tts, dictation, db, user, downloads, ui). La mémoire est dans `data/users/<id>/lists/<collection>` : garder ces chemins.

La page en ligne n'a pas encore été essayée par une personne connectée : seule une simulation des services claude.ai l'a été.

## À faire ensuite

1. Essayer sur le Mac : fluidité, voix, micro.
2. Ajouter au programme les cours manquants, corriger les rattachements approximatifs.
3. Juger une dizaine d'explications de l'IA et ajuster `CONSIGNE` dans `src/cerveau/ia.ts`.
4. Leçons intégrées suivantes : potentiel d'action, mitose, néphron, dépistage (les simulations existent déjà).
5. Rythme scapulo-huméral ; compléter la myologie.
