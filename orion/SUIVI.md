# Suivi d'Orion

Fichier de reprise : lire ceci d'abord, puis `README.md`. Branche `orion`, dossier `orion/`. L'ancien projet, à la racine du dépôt, n'a pas été modifié.

## Fait et testé (29 décembre 2026)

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
| I Budget | dépense notée, appel bloqué avant l'envoi, message affiché |

Aussi : modes QCM, oral, reconnaissance 3D, 16 simulations, voix locale (synthèse, synchronisation, interruption), transcription, édition web avec un faux environnement claude.ai.

## Pas testé en conditions réelles

- **Aucun appel à la vraie API Claude** : faux serveur aux mêmes formats. La qualité des explications de l'IA reste à juger.
- **Aucun Mac** : testé sous Linux, rendu logiciel. Les 60 images par seconde sur MacBook Air ne sont pas mesurées.
- Micro réel : seule la chaîne synthèse puis transcription a été essayée. Whisper y déforme des termes comme « humérus » ; à vérifier avec une vraie voix.
- Mot de réveil, lecture de photos par l'IA, import de vrais PDF et PowerPoint de cours.

## Limites connues

- Scapula fixe pendant l'abduction ; muscles déformés par interpolation, sans mécanique.
- La veine porte du modèle est un court segment. Certaines petites branches nerveuses manquent.
- Table de myologie : principaux muscles seulement ; les autres affichent « non renseigné ».
- PDF scannés : exporter les pages en images. QCM reconnus seulement s'ils sont numérotés avec des propositions A à E.
- Notions d'annales extraites par statistique sur les mots : quelques-unes peuvent être maladroites.

## Décisions

1. Un seul code pour deux éditions, pour garder une option à 0 €.
2. Commandes et leçons traitées localement ; l'IA ne sert qu'au raisonnement libre.
3. L'IA renvoie des lignes JSON validées, jouées dès leur arrivée, calées sur la parole.
4. La maîtrise ne monte que par des réponses, jamais par le temps passé.
5. `sherpa-onnx-node` figé en 1.13.8 : la version 2 a retiré la conversion texte vers phonèmes nécessaire aux voix Piper.

## Mettre à jour l'édition web

`npm run build`, puis demander à Claude de republier le contenu de `dist/` dans l'artefact privé « Orion » (capacités déclarées : sample avec images, tts, dictation, db, user, downloads, ui). La mémoire est dans `data/users/<id>/lists/<collection>` : garder ces chemins.

La page en ligne n'a pas encore été essayée par une personne connectée : seule une simulation des services claude.ai l'a été.

## À faire ensuite

1. Essayer sur le Mac : fluidité, voix, micro.
2. Importer de vrais cours et annales, corriger les cas mal reconnus.
3. Juger une dizaine d'explications de l'IA et ajuster `CONSIGNE` dans `src/cerveau/ia.ts`.
4. Leçons intégrées suivantes : potentiel d'action, mitose, néphron, dépistage (les simulations existent déjà).
5. Rythme scapulo-huméral ; compléter la myologie.
