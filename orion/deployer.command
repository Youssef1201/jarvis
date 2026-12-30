#!/bin/bash
# Mise en ligne d'Orion depuis un Mac, sans passer par le bouton. Rien de payant n'est activé : tout tient dans l'offre gratuite de Cloudflare.
cd "$(dirname "$0")" || exit 1; W="npx --yes wrangler@4.177.0"
command -v node >/dev/null || { echo "Node.js manque. Installe-le depuis https://nodejs.org (version LTS), puis relance."; read -r; exit 1; }
echo; echo "  1/3  Connexion à Cloudflare : une page s'ouvre, accepte."; $W whoami 2>/dev/null | grep -qi "logged in" || $W login || exit 1
echo; echo "  2/3  Mise en ligne."; $W deploy || { echo "La mise en ligne a échoué : le message est ci-dessus."; read -r; exit 1; }
if ! $W secret list 2>/dev/null | grep -q ORION_CODE; then echo; echo "  3/3  Choisis ton code d'accès : une phrase de 12 caractères au moins. Elle ne s'affiche pas."; $W secret put ORION_CODE || exit 1; fi
echo; echo "  Orion est en ligne. Ouvre l'adresse en workers.dev affichée plus haut."; read -r
