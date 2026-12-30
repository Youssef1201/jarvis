# Installer Orion sur ton iPhone et ton MacBook Air

Compter un quart d'heure. Il faut un compte GitHub, un compte Cloudflare (gratuit, sans carte bancaire) et un compte sur la console Anthropic.

## 1. Mettre Orion en ligne (une seule fois)

1. Sur le Mac, ouvre ce bouton :

   [![Déployer sur Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Youssef1201/jarvis/tree/orion/orion)

2. Connecte-toi à Cloudflare, puis relie GitHub quand il le demande. Cloudflare crée **ta propre copie** du code ; choisis « privé » s'il le propose.
3. `ORION_CODE` : invente une phrase d'au moins 12 caractères. C'est la clé de ton Orion ; ne la réutilise nulle part ailleurs.
4. Clique sur le bouton de déploiement et attends la fin, puis ouvre l'adresse en `workers.dev`.

La base de données et la transcription vocale sont créées automatiquement, dans l'offre gratuite.

*Si le bouton échoue* : installe [Node.js](https://nodejs.org), télécharge le dossier `orion` et double-clique sur `deployer.command`. Il fait la même chose.

## 2. Brancher son intelligence

1. Ouvre Orion, entre ton code. Le panneau « Mise en route » s'affiche.
2. Crée une clé sur [platform.claude.com](https://platform.claude.com/settings/keys) et ajoute un peu de crédit. **Cette clé est facturée à part de ton abonnement Claude.**
3. Colle la clé dans Orion. Elle est chiffrée sur ton serveur ; aucun appareil ne la reçoit.

Orion s'arrête de lui-même à 5 $ par mois, dont 1 $ au plus pour ce qu'il dit de sa propre initiative. Les deux limites se changent dans Réglages.

## 3. MacBook Air

- **Safari** : menu Fichier, « Ajouter au Dock ».
- **Chrome ou Edge** : icône d'installation à droite de la barre d'adresse.

Orion s'ouvre alors dans sa propre fenêtre. Dans « Mise en route », active Touch ID et les notifications.

## 4. iPhone

1. Dans « Mise en route » sur le Mac, vise le code QR avec l'appareil photo de l'iPhone. La page s'ouvre dans Safari.
2. Touche **Partager**, puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Ouvre Orion depuis son icône et entre ton code : l'application installée a sa propre session, séparée de Safari.
4. Active Face ID, puis les notifications.

## 5. Retrouver tes cours

Réglages, « Mes données », importer le pack `.orion`. Il arrive ensuite tout seul sur l'autre appareil. Pour récupérer ce que contient déjà l'ancien Orion (artefact Claude ou application Mac), utilise « Exporter tout » là-bas, puis importe le fichier ici.

## Où sont les données

| Quoi | Où |
|---|---|
| Conversations, souvenirs, cours, cartes | ta base Cloudflare, et une copie sur chaque appareil |
| Clé Anthropic | ta base Cloudflare, chiffrée ; jamais dans l'application |
| Code d'accès | secret de ton Worker Cloudflare |
| Question posée, passages de cours utiles, souvenirs utiles | envoyés à l'API d'Anthropic pour répondre |
| Voix enregistrée | transcrite par Cloudflare, puis oubliée ; Orion ne la garde pas |

« Tout effacer » dans Réglages vide la base et les autres appareils. N'y mets jamais de dossier de patient identifiable.

## En cas de souci

| Ce qui se passe | Quoi faire |
|---|---|
| « Trop d'essais » | attendre un quart d'heure, puis réessayer |
| Code oublié | tableau de bord Cloudflare, ton Worker, Settings, Variables and Secrets : remplacer `ORION_CODE` |
| iPhone perdu | « Mise en route », Appareils connectés, Révoquer |
| « Hors ligne » | tout reste utilisable sauf l'IA ; la file part seule au retour du réseau |
| Pas de notification sur iPhone | elles n'existent que dans l'application installée, pas dans Safari |
