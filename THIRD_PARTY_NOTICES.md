# Avis sur les composants tiers — MP3 Studio Web

MP3 Studio Web est publié sous licence MIT (voir `LICENSE-MIT.txt` dans le
dossier `notices/` du build, ou `LICENSE` à la racine du dépôt). Les composants
suivants conservent leurs propres licences.

## Composants embarqués dans l'application

| Composant | Version | Licence | Rôle |
|---|---|---|---|
| `@ffmpeg/core` | 0.12.10 | **GPL-2.0-or-later** | Moteur WebAssembly FFmpeg et codecs, chargé depuis `/ffmpeg/ffmpeg-core.js` et `/ffmpeg/ffmpeg-core.wasm` |
| `@ffmpeg/ffmpeg` | 0.12.15 | MIT | Liaison entre l'application et le worker FFmpeg |
| `@ffmpeg/util` | 0.12.2 | MIT | Utilitaires du projet FFmpeg.wasm |
| React / React DOM | 19.3.1 | MIT | Interface |
| `lucide-react` | 0.475.0 | ISC | Icônes SVG |
| Workbox (via `vite-plugin-pwa`) | 7.x | Apache-2.0 | Service worker, précache et cache d'exécution |

## FFmpeg et FFmpeg.wasm

[Certain] Le paquet npm `@ffmpeg/core@0.12.10` déclare la licence
`GPL-2.0-or-later`. Le texte complet est reproduit dans
[`licenses/GPL-2.0-or-later.txt`](licenses/GPL-2.0-or-later.txt) et copié dans
le build sous `notices/GPL-2.0-or-later.txt`.

- Sources du projet : <https://github.com/ffmpegwasm/ffmpeg.wasm>
- Version utilisée : `@ffmpeg/core@0.12.10`, build ESM mono-thread.
- Le moteur est servi localement par l'application ; il n'est pas modifié.
- FFmpeg.wasm embarque FFmpeg et des bibliothèques tierces ; leurs avis et
  licences sont fournis par le paquet amont et ses sources.

Le build ESM est requis par le worker module de `@ffmpeg/ffmpeg` 0.12.x :
`scripts/copy-ffmpeg.mjs` copie `dist/esm/ffmpeg-core.js` et
`dist/esm/ffmpeg-core.wasm` dans `public/ffmpeg/`, puis le build Vite les
recopie dans `dist/ffmpeg/`. Le service worker les met en cache au premier
usage.

## Outils de développement (non livrés dans le build)

| Composant | Version | Licence |
|---|---|---|
| Vite | 7.3.8 | MIT |
| `@vitejs/plugin-react` | 5.2.0 | MIT |
| `vite-plugin-pwa` | 1.3.0 | MIT |
| TypeScript | 5.9.3 | Apache-2.0 |
| Vitest | 3.2.7 | MIT |
| Playwright Test | 1.66.1 | Apache-2.0 |
| `music-metadata` | 11.16.1 | MIT |
| `@types/react`, `@types/react-dom`, `@types/node` | voir `pnpm-lock.yaml` | MIT |

Les textes de licence complets des dépendances de développement restent
disponibles dans `node_modules/` après `pnpm install` et dans leurs dépôts
respectifs. Les marques et noms cités (YouTube, Spotify, SoundCloud) le sont
uniquement pour décrire le périmètre fonctionnel ; le projet n'est affilié à
aucune de ces plateformes.

