# Orion

Intelligence personnelle et professeur de médecine : corps humain 3D, voix, simulations scientifiques, cours, annales, révision, et un caractère à lui.

**Installer sur iPhone et Mac : [docs/INSTALLATION.md](docs/INSTALLATION.md).** Le moteur de personnalité est décrit dans [docs/SPARK.md](docs/SPARK.md).

[![Déployer sur Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Youssef1201/jarvis/tree/orion/orion)

Trois éditions, un seul code. L'édition en ligne est celle à installer ; les deux autres restent utilisables.

| | En ligne (iPhone, Mac) | Application Mac locale | Artefact claude.ai |
|---|---|---|---|
| Lancement | icône sur l'écran d'accueil et dans le Dock | Orion dans le Launchpad | ouvrir la page |
| Cerveau IA | clé API Anthropic sur ton serveur, plafond bloquant (5 $ par défaut) | clé API Anthropic sur le Mac, même plafond | ton abonnement Claude, sans facture en plus |
| Voix | voix d'Orion si elle est jointe à l'édition, sinon celle de l'appareil | voix d'Orion, hors ligne | voix d'Orion (à installer une fois), sinon celle de claude.ai |
| Micro | Whisper sur ton serveur, conversation mains libres | Whisper, hors ligne | dictée claude.ai |
| Mot « Orion » | non | oui, facultatif | non |
| Sujets scannés | oui, lus sur l'appareil | oui, lus sur le Mac | non |
| Notifications, initiatives application fermée | oui | non | non |
| Mémoire | ta base D1, copie hors ligne sur chaque appareil | fichier SQLite sur ton Mac | espace privé claude.ai |

## Application Mac locale (facultative)

Dans Terminal, coller cette ligne puis Entrée (macOS 13 ou plus récent, rien à installer avant, pas de mot de passe) :

```
curl -fsSL https://raw.githubusercontent.com/Youssef1201/jarvis/orion/orion/installer.sh | bash
```

Elle télécharge le moteur Electron officiel (120 Mo, empreinte vérifiée), assemble `Orion.app`, la signe localement et la place dans Applications. La relancer met Orion à jour sans toucher aux données. Si un pack `Mes-cours….orion` est dans Téléchargements, il est ouvert au passage.

- **Voix d'Orion et micro hors ligne** (facultatif) : Réglages, bouton d'installation (350 ou 790 Mo). Détails : `docs/VOIX.md`.
- **Désinstaller** : mettre `Orion.app` à la corbeille. Les données restent dans `~/Library/Application Support/Orion`.
- **Sans application** : avec Node.js 22.13 ou plus récent, `npm start` puis http://localhost:4173, ou `orion.command`.

Sans clé API, tout fonctionne sauf les questions libres, les QCM rédigés par l'IA, la correction d'oral et la lecture de photos. La clé se colle dans Réglages : elle reste sur le Mac, lisible par ton seul compte, et n'est jamais envoyée au navigateur.

## Tes cours

- **Pack `.orion`** : programme, cours et annales en un fichier. Double-clic, ou Fichier, « Ouvrir un pack de cours ». Il contient des documents personnels : ne pas le mettre dans ce dépôt public.
- **Cours, « Tout un dossier »** : PDF, Word et PowerPoint d'un dossier entier ; les doublons sont écartés et chaque fichier rejoint son cours au programme d'après son nom.
- **Scans** : lus sur le Mac. Des mots peuvent être mal reconnus ; l'original fait foi.
- **Corrigés** : une question sans corrigé officiel n'est jamais notée.

## Parler à Orion

Maintenir **Espace** ou cliquer sur le micro. Exemples :
- « Montre-moi le tubercule majeur », puis « Quels muscles s'y insèrent ? », puis « Montre-moi leur action »
- « Lésion du nerf radial », « Trajet du nerf ulnaire », « Coupe sagittale », « Vue de dos »
- « Que devient le glucose après un repas ? », « Explique le cycle cardiaque »
- « Stop », « Reviens en arrière », « Zoome », « Plus lentement », « Je n'ai pas compris », « Continue »
- « Interroge-moi sur l'humérus »

Ces commandes et les cinq leçons intégrées sont traitées sur place, gratuitement. Le reste part vers l'IA.

## Coûts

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
npm run app          # fenêtre d'application (npm i --no-save electron@45.8.2)
npm run e2e          # scénarios A à I, S et P, puis l'application en ligne à deux appareils (Playwright requis, aucun appel payant)
npm run deploy       # Cloudflare ; ou npm run nuage sur n'importe quel serveur Node 22 (ORION_CODE requis)
node tests/workerd.mjs   # le même serveur dans le moteur de Cloudflare
node tests/artefact.mjs   # édition web simulée
```

`src/noyau` catalogue anatomique et vocabulaire de commandes ; `src/moteur` rendu 3D ; `src/scenes` simulations ; `src/cerveau` compréhension, orchestration, IA ; `src/donnees` mémoire, import, annales, maîtrise, leçons ; `src/voix` ; `src/ui` ; `spark` personnalité, sans dépendance, réutilisable par d'autres assistants ; `nuage` serveur en ligne ; `server` serveur local ; `electron` fenêtre Mac.

Une réponse d'IA n'est jamais du code : ce sont des étapes `{dire, actions}` filtrées par `src/cerveau/validation.ts`. Les insertions, innervations et trajets viennent du modèle et de `src/donnees/myologie.ts`, pas de l'IA.

Licences : [LICENCES.md](LICENCES.md). État du projet : [SUIVI.md](SUIVI.md).
