#!/bin/bash
# Installe Orion comme une vraie application Mac. Aucun outil à installer avant, aucun mot de passe demandé.
#   curl -fsSL https://raw.githubusercontent.com/Youssef1201/jarvis/orion/orion/installer.sh | bash
# Relancer la même commande met Orion à jour. Tes données (~/Library/Application Support/Orion) ne sont jamais touchées.
set -euo pipefail
ELECTRON=45.8.2
SHA_ARM=4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e
SHA_X64=5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f
SOURCE="${ORION_SOURCE:-https://codeload.github.com/Youssef1201/jarvis/tar.gz/refs/heads/orion}"

dire() { printf '\033[1;36m%s\033[0m\n' "$*"; }
stop() { printf '\033[1;31m%s\033[0m\n' "$*" >&2; exit 1; }

principal() {
  [ "$(uname -s)" = Darwin ] || stop "Cet installateur est prévu pour macOS."
  local version arch sha dest app tmp neuf plist pack f
  version="$(sw_vers -productVersion)"; [ "${version%%.*}" -ge 13 ] || stop "Orion demande macOS 13 ou plus récent (tu as $version)."
  # Sous Rosetta, uname répond x86_64 : on interroge la puce elle-même.
  if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then arch=arm64; sha=$SHA_ARM; else arch=x64; sha=$SHA_X64; fi
  if [ -w /Applications ]; then dest=/Applications; else dest="$HOME/Applications"; mkdir -p "$dest"; fi
  app="$dest/Orion.app"; tmp="$(mktemp -d)"; trap 'rm -rf "'"$tmp"'"' EXIT

  dire "1/4  Téléchargement du moteur (120 Mo)"
  curl -fL --retry 3 --progress-bar -o "$tmp/electron.zip" "https://github.com/electron/electron/releases/download/v$ELECTRON/electron-v$ELECTRON-darwin-$arch.zip" || stop "Téléchargement interrompu. Vérifie ta connexion et relance la commande."
  [ "$(shasum -a 256 "$tmp/electron.zip" | cut -d' ' -f1)" = "$sha" ] || stop "Fichier abîmé pendant le téléchargement. Relance la commande."

  dire "2/4  Téléchargement d'Orion"
  mkdir "$tmp/source"; curl -fL --retry 3 --progress-bar -o "$tmp/orion.tgz" "$SOURCE" || stop "Téléchargement interrompu. Relance la commande."
  tar -xzf "$tmp/orion.tgz" -C "$tmp/source" --strip-components 1
  [ -f "$tmp/source/orion/dist-server/orion.mjs" ] || stop "Archive d'Orion incomplète."

  dire "3/4  Assemblage de l'application"
  ditto -x -k "$tmp/electron.zip" "$tmp/moteur"; neuf="$tmp/moteur/Electron.app"; plist="$neuf/Contents/Info.plist"
  mkdir "$neuf/Contents/Resources/app"
  for f in dist dist-server electron tools package.json LICENCES.md; do cp -R "$tmp/source/orion/$f" "$neuf/Contents/Resources/app/"; done
  cp "$tmp/source/orion/electron/orion.icns" "$neuf/Contents/Resources/orion.icns"
  plutil -replace CFBundleName -string Orion "$plist"
  plutil -replace CFBundleDisplayName -string Orion "$plist"
  plutil -replace CFBundleIdentifier -string fr.orion.medecine "$plist"
  plutil -replace CFBundleIconFile -string orion.icns "$plist"
  plutil -replace LSApplicationCategoryType -string public.app-category.education "$plist"
  plutil -replace NSMicrophoneUsageDescription -string "Pour te répondre quand tu lui parles. Le son est transcrit sur ton Mac." "$plist"
  plutil -replace UTExportedTypeDeclarations -json '[{"UTTypeIdentifier":"fr.orion.pack","UTTypeDescription":"Pack de cours Orion","UTTypeConformsTo":["public.data"],"UTTypeTagSpecification":{"public.filename-extension":["orion"]}}]' "$plist"
  plutil -replace CFBundleDocumentTypes -json '[{"CFBundleTypeName":"Pack de cours Orion","CFBundleTypeRole":"Editor","LSHandlerRank":"Owner","LSItemContentTypes":["fr.orion.pack"],"CFBundleTypeIconFile":"orion.icns"}]' "$plist"
  plutil -lint "$plist" >/dev/null || stop "Assemblage impossible."
  xattr -cr "$neuf"; codesign --force --deep --sign - "$neuf" 2>/dev/null || stop "Signature locale impossible."

  dire "4/4  Installation dans $dest"
  if pgrep -f "$app/Contents/MacOS/Electron" >/dev/null 2>&1; then osascript -e 'quit app "Orion"' </dev/null >/dev/null 2>&1 || true; sleep 3; fi
  [ ! -e "$app" ] || mv "$app" "$tmp/ancienne.app"
  if ! mv "$neuf" "$app"; then [ ! -e "$tmp/ancienne.app" ] || mv "$tmp/ancienne.app" "$app"; stop "Copie impossible dans $dest."; fi
  touch "$app"

  # Un pack de cours attend dans Téléchargements : Orion l'ouvre tout de suite.
  pack=""; for f in "$HOME/Downloads"/Mes-cours*.orion; do [ -f "$f" ] && pack="$f"; done
  dire "Orion est installé. Tu le retrouves dans le Launchpad et avec Spotlight."
  if [ -n "$pack" ]; then echo "Ouverture avec tes cours : $(basename "$pack")"; open -a "$app" "$pack" </dev/null; else open "$app" </dev/null; fi
}
principal
