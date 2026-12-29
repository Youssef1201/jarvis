# Orion

Professeur de médecine personnel : corps humain 3D, voix, simulations scientifiques, cours, annales et révision.

Deux éditions, un seul code :

| | Édition web (claude.ai) | Édition Mac (locale) |
|---|---|---|
| Lancement | ouvrir la page | double-clic sur `orion.command` |
| Cerveau IA | ton abonnement Claude, sans facture en plus | clé API Anthropic, plafond bloquant (5 $ par défaut) |
| Voix | voix de claude.ai | voix d'homme française neuronale, hors ligne |
| Micro | dictée claude.ai | Whisper, hors ligne |
| Mot « Orion » | non | oui, facultatif |
| Mémoire | espace privé claude.ai | fichier SQLite sur ton Mac |

## Installer sur Mac

1. Installer [Node.js](https://nodejs.org) 22.13 ou plus récent.
2. Récupérer le projet : `git clone -b orion https://github.com/Youssef1201/jarvis.git && cd jarvis/orion`
3. Voix d'homme et micro hors ligne (facultatif, environ 470 Mo) : `npm run voix`. Version légère : `npm run voix -- --leger`.
4. Lancer : `npm start`, puis http://localhost:4173. Ou double-clic sur `orion.command`.

Aucun `npm install` n'est nécessaire : la version compilée est fournie. Sans clé API, tout fonctionne sauf les questions libres, les QCM rédigés par l'IA, la correction d'oral et la lecture de photos. La clé se colle dans Réglages : elle reste sur le Mac, lisible par ton seul compte, et n'est jamais envoyée au navigateur.

## Parler à Orion

Maintenir **Espace** ou cliquer sur le micro. Exemples :
- « Montre-moi le tubercule majeur », puis « Quels muscles s'y insèrent ? », puis « Montre-moi leur action »
- « Lésion du nerf radial », « Trajet du nerf ulnaire », « Coupe sagittale », « Vue de dos »
- « Que devient le glucose après un repas ? », « Explique le cycle cardiaque »
- « Stop », « Reviens en arrière », « Zoome », « Plus lentement », « Je n'ai pas compris », « Continue »
- « Interroge-moi sur l'humérus »

Ces commandes et les cinq leçons intégrées sont traitées sur place, gratuitement. Le reste part vers l'IA.

## Coûts (édition Mac)

- Coût fixe : 0 €.
- Une explication avec `claude-sonnet-5-6` : de l'ordre de 0,03 $, soit environ 150 par mois pour 5 $. **Estimation** calculée sur les tarifs publics, pas mesurée en usage réel. Le compteur des Réglages affiche la vraie dépense.
- Avant chaque appel, le coût maximal possible est réservé ; s'il risque de dépasser le plafond, l'appel ne part pas. Alertes à 50 %, 80 % et 100 %.
- Économies : questions courtes sur `claude-haiku-5-5`, consigne mise en cache, quatre extraits de cours au plus, QCM et cartes identiques resservis gratuitement.

## Développer

```
npm install
npm run dev          # interface ; lancer aussi npm start pour l'API
npm run build        # dist/ et dist-server/
npm test             # tests unitaires
npm run e2e          # scénarios A à I dans un navigateur (Playwright requis, aucun appel payant)
node tests/artefact.mjs   # édition web simulée
```

`src/noyau` catalogue anatomique et vocabulaire de commandes ; `src/moteur` rendu 3D ; `src/scenes` simulations ; `src/cerveau` compréhension, orchestration, IA ; `src/donnees` mémoire, import, annales, maîtrise, leçons ; `src/voix` ; `src/ui` ; `server` serveur local.

Une réponse d'IA n'est jamais du code : ce sont des étapes `{dire, actions}` filtrées par `src/cerveau/validation.ts`. Les insertions, innervations et trajets viennent du modèle et de `src/donnees/myologie.ts`, pas de l'IA.

Licences : [LICENCES.md](LICENCES.md). État du projet : [SUIVI.md](SUIVI.md).
