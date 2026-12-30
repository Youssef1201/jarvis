# Ressources et licences

## Code d'Orion
Code original écrit pour ce projet. Les fichiers de `public/anatomie/` sont, eux, une œuvre dérivée soumise à la licence indiquée ci-dessous.

## Modèle anatomique 3D (`public/anatomie/*.bin`, `catalogue.json`)
Dérivé (soudure, simplification, quantification, traduction française) de l'atlas libre **Z-Anatomy**, lui-même issu de **BodyParts3D**.

- « BodyParts3D – The Database Center for Life Science – CC-BY-SA 2.1 Japan »
- « Z-Anatomy – The libre 3D atlas of anatomy – CC-BY-SA 4.0 »
- Archive utilisée : dépôt `Z-Anatomy/Models-of-human-anatomy`, commit `0fee499`, sous CC BY-SA 4.0 au moment du téléchargement.

Contributions tierces citées par Z-Anatomy :

| Élément | Auteur | Licence |
|---|---|---|
| Encéphale, substance blanche | University of Washington | voir Z-Anatomy |
| Nerfs crâniens et foramens | University of Dundee, CAHID | CC BY 4.0 |
| Oreille interne | University of Dundee | **CC BY-NC-SA 4.0** |
| Rein | Lissie Cowley | **CC BY-NC 4.0** |

**Conséquences pratiques** : usage personnel et pédagogique autorisé ; toute redistribution des fichiers dérivés doit garder CC BY-SA 4.0 et ces attributions ; **un usage commercial exigerait de retirer au moins l'oreille interne et le rein**.
**Point non vérifié** : la page de licence de Z-Anatomy renvoie depuis décembre 2026 vers un document Google que je n'ai pas pu ouvrir. À relire avant toute redistribution.

Noms français : *Terminologia Anatomica 2* (FIPAT), corrigés à la main. 26 structures mineures (surtout des sillons cérébraux) gardent leur nom d'origine et sont marquées « nom non traduit ».

## Molécules (`public/molecules.json`)
86 structures calculées avec RDKit (BSD-3) à partir des formules SMILES : géométries théoriques (ETKDG/MMFF), pas cristallographiques.

## Bibliothèques
three.js (MIT), Preact et signals (MIT), JSZip (MIT/GPL), PDF.js (Apache-2.0), meshoptimizer (MIT), SDK Anthropic (MIT), Tesseract.js et données françaises tessdata (Apache-2.0, `public/ocr/`), décodeurs d'images de PDF.js (`public/pdf/`, licences jointes), police Saira (OFL 1.1).

## Moteur de l'application Mac (non inclus, téléchargé par `installer.sh`)
Electron (MIT) et Chromium (BSD et autres, voir le fichier livré avec Electron).

## Voix locales facultatives (non incluses, téléchargées depuis les Réglages ou par `npm run voix`)
- Voix d'Orion : Supertonic 3 (Supertone Inc.), code MIT, poids OpenRAIL-M (restrictions d'usage à transmettre avec le modèle). Exécution par sherpa-onnx (Apache-2.0) sur Mac, ONNX Runtime Web (MIT) dans le navigateur. Notice complète : `docs/licence-voix.txt`, jointe à la voix du navigateur.
- Voix facultatives (`--tom`, `--upmc`) : Piper `fr_FR-tom-medium` (corpus sous AGPLv3 : usage personnel), `fr_FR-upmc-medium` (CC BY-SA 4.0).
- La conversion texte vers phonèmes utilise espeak-ng (GPLv3), inclus dans le paquet sherpa-onnx téléchargé.
- Reconnaissance : Whisper (MIT).
