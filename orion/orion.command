#!/bin/bash
# Double-clic sur Mac : lance Orion et ouvre le navigateur.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'; then
  echo "Orion a besoin de Node.js 22.13 ou plus récent (gratuit) : https://nodejs.org"; read -r -p "Entrée pour fermer."; exit 1
fi
(sleep 2; command -v open >/dev/null && open "http://localhost:${ORION_PORT:-4173}") &
exec node --no-warnings dist-server/orion.mjs
