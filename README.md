# MP3 Studio Web

Version courante : **0.1.0**

[Certain] MP3 Studio Web est une **PWA locale** de conversion audio en MP3 :
elle importe un fichier autorisé (audio ou vidéo) ou télécharge une URL HTTPS
directe compatible CORS, puis encode un vrai MP3 avec FFmpeg.wasm, directement
dans le navigateur. Aucun serveur, aucun compte, aucune télémétrie.

> **Même périmètre que l'application Android.** Aucun contournement DRM et
> aucune extraction YouTube, Spotify ou SoundCloud. Un lien de ces services
> est refusé avec un message explicite. Un fichier téléchargé avec l'accord de
> l'auteur ou dont vous détenez les droits se convertit localement.

<p align="center">
  <img src="docs/screenshots/bureau.png" alt="MP3 Studio Web sur bureau : héros, import de fichiers, débit MP3 et activité" width="760">
</p>

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="MP3 Studio Web sur mobile après conversion" width="240">
  &nbsp;&nbsp;
  <img src="docs/screenshots/bureau-sombre.png" alt="MP3 Studio Web en thème sombre" width="420">
</p>

## Fonctions

| Fonction | Comportement |
|---|---|
| Import local | Sélection multiple ou glisser-déposer de fichiers audio/vidéo. |
| Lien direct | `fetch()` HTTPS vers un fichier média direct. Le serveur doit autoriser CORS ; aucun proxy n'est utilisé. |
| Encodage | FFmpeg.wasm décode la première piste audio et encode en **MP3 CBR** : 128, 192, 256 ou 320 kb/s ; 44,1 kHz ; stéréo ; titre ID3v2.3. |
| File d'attente | Conversion séquentielle, progression, phase courante, annulation d'une tâche en attente ou en cours. |
| Historique local | Les MP3 terminés sont conservés dans IndexedDB, retéléchargeables après rechargement, partageables si le navigateur le permet, et supprimables. |
| PWA | Manifeste installable, icônes, service worker. L'application et le moteur audio sont mis en cache ; une conversion hors ligne est possible après le premier lancement en ligne. |
| Thème | Clair/sombre, mémorisé localement, avec respect initial de la préférence système. |
| Accessibilité | Structure sémantique, labels, focus visibles, rôles ARIA pour onglets, progression et notifications. |

### Ce qui reste volontairement exclu

- Extraction YouTube/Spotify/SoundCloud, contournement de DRM, proxy CORS,
  résolution de liens de streaming ou téléchargement de pages.
- Compte, stockage serveur, reprise réseau, file en arrière-plan ou génération
  dans un onglet fermé.
- Sortie autre que MP3. Les formats d'entrée dépendent du moteur FFmpeg.wasm.

### Limites du navigateur

- **CORS** : un lien direct n'est accepté que si son serveur autorise la
  lecture depuis l'origine de l'application. En cas de refus, le message
  invite à télécharger le fichier puis à l'importer localement. Aucun proxy
  n'est utilisé.
- **Mémoire** : le fichier est copié dans la mémoire WebAssembly. Les très gros
  médias peuvent échouer selon l'appareil ; préférez des fichiers raisonnables
  sur mobile. Les URL directes sont limitées à 512 Mo.
- **Onglet actif** : la conversion s'exécute dans un Web Worker mais reste liée
  à l'onglet ; il faut le laisser ouvert. Une seule conversion tourne à la
  fois. Une annulation rétablit le moteur pour la tâche suivante.
- **Hors ligne** : le premier chargement et la première conversion demandent le
  réseau pour récupérer le moteur (≈ 32 Mo). Ensuite le service worker sert
  l'application et le moteur depuis le cache. Vider les données du site efface
  le cache, l'historique et le moteur.
- **Navigateurs** : Chrome/Edge/Firefox récents sur ordinateur et Android,
  Safari récent sur iOS. Le partage de fichiers (Web Share API niveau 2) n'est
  proposé que lorsque `navigator.canShare({ files })` le confirme ; il est
  souvent absent sur ordinateur. L'installation PWA varie selon le navigateur.
- **Stockage** : IndexedDB peut être purgé par le navigateur en cas de manque
  d'espace. L'historique est propre à ce navigateur et à cette origine.

## Confidentialité et sécurité

- Aucun backend, aucune analytique, aucun cookie tiers, aucune police distante.
  Seuls l'origine de l'application (pour ses ressources) et l'URL directe
  saisie par l'utilisateur sont contactés.
- Le contenu des fichiers n'est jamais envoyé à un tiers.
- La politique d'URL (`src/lib/mediaUrl.ts`) accepte HTTPS uniquement, refuse
  les identifiants intégrés, les domaines YouTube/Spotify/SoundCloud et les
  hôtes ou plages IP locales/privées littérales. Chaque redirection finale est
  revérifiée après `fetch()`.
- Le navigateur ne permet pas de résoudre un nom de domaine avant la requête :
  contrairement à l'application Android, il n'y a pas de contrôle DNS
  préalable. CORS constitue la barrière principale ; cette application statique
  n'expose aucun serveur interne.
- Type de contenu vérifié (`audio/*`, `video/*` ou types binaires acceptés),
  taille contrôlée avant et pendant la lecture, erreurs réseau et CORS
  expliquées en français.
- Arguments FFmpeg passés sans shell, titre nettoyé, sortie lue en mémoire puis
  stockée en `Blob` (`audio/mpeg`). Le nom du fichier téléchargé est construit
  à partir d'un titre nettoyé.
- Aucune ressource utilisateur n'entre dans le précache du service worker ;
  seuls les actifs de l'application et le moteur FFmpeg sont mis en cache.

## Architecture

```
MP3StudioWeb/
├── index.html
├── vite.config.ts             Vite + PWA (manifeste, service worker, cache FFmpeg)
├── public/
│   ├── favicon.svg
│   ├── icons/                 icônes 192/512, maskable, apple-touch
│   ├── ffmpeg/                moteur copié depuis node_modules (ignoré)
│   └── notices/               avis de licence copiés au build (ignoré)
├── scripts/copy-ffmpeg.mjs    copie le moteur ESM et les avis avant dev/build/E2E
├── src/
│   ├── App.tsx, main.tsx, styles.css
│   ├── components/            BrandHeader, HeroCard, SourceCard, JobCard, etc.
│   ├── hooks/                 useStudio, useTheme, useInstallPrompt
│   └── lib/                   mediaUrl, fetchMedia, conversionPlan, fileNames,
│                              ffmpegService, libraryDb, audioActions, format
├── tests/e2e/                 Playwright + fixtures WAV générées en JS
├── tools/                     check-no-leaks.mjs, check-version.mjs
├── docs/                      validation et captures
└── licenses/                  GPL-2.0-or-later du moteur
```

Parcours d'une conversion :

1. `FileDropzone` ou `UrlForm` crée un `File` ; `useStudio` l'ajoute à la file
   avec le débit sélectionné à cet instant.
2. `FfmpegService` charge le worker et le moteur ESM depuis `/ffmpeg/`, écrit
   le fichier dans le FS mémoire, exécute `buildFfmpegArgs` puis lit le MP3.
3. Le `Blob` résultant est enregistré dans IndexedDB puis ajouté à l'historique.
   L'annulation utilise un `AbortController` et termine le worker, qui sera
   recréé à la tâche suivante.
4. Le téléchargement crée une URL `blob:` temporaire. Le partage n'apparaît que
   si le navigateur l'accepte.

Le build **ESM** de `@ffmpeg/core` est indispensable : le worker module de
`@ffmpeg/ffmpeg` 0.12.x ne peut pas importer le build UMD avec son mécanisme
`importScripts`.

## Développer et construire

Prérequis : Node.js ≥ 22.12, pnpm 11.28.5 (ou `corepack`).

```bash
pnpm install
pnpm dev        # http://127.0.0.1:5173
pnpm check      # types + tests unitaires + build
pnpm build      # dist/ prêt à être servi en statique
pnpm preview    # http://127.0.0.1:4173
```

Le dossier `dist/` est autonome et peut être déployé sur un hébergement
statique HTTPS (Cloudflare Pages, Netlify, GitHub Pages…). Les en-têtes CORS
ne concernent que les URL distantes saisies par l'utilisateur ; l'application
n'a pas de backend. Le service worker exige HTTPS ou `localhost`. Le préfixe
par défaut est `/` ; `VITE_BASE=/sous-chemin/ pnpm build` configure un autre
chemin de déploiement.

Le hook anti-fuite s'active par :

```bash
git config core.hooksPath .githooks
```

Il exécute `tools/check-no-leaks.mjs --staged` avant chaque commit. La CI
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) rejoue l'hygiène, la
version, les types, les tests, le build, l'installation de Chromium et les
tests E2E.

## Tests et validation

- **22 tests unitaires Vitest** en 5 fichiers : arguments FFmpeg, noms de
  fichiers, politique d'URL, formatage, téléchargement/erreurs CORS.
- **11 scénarios E2E Playwright** (Chromium headless) : conversion WAV → MP3 et
  téléchargement relu avec `music-metadata`, persistance après rechargement,
  URL directe CORS, refus YouTube/Spotify/SoundCloud, annulation d'une tâche en
  attente, annulation d'une conversion en cours suivie d'une nouvelle
  conversion, 320 kb/s, suppression de l'historique, thème sombre persistant,
  hors ligne après première conversion, et mobile sans débordement.
- **Scénario MP4 conditionnel** : avec `E2E_MP4_FIXTURE=/chemin/video.mp4`, un
  MP4 vidéo/AAC est importé et le MP3 obtenu est validé. Il est ignoré sans
  cette variable.
- **Validation du 2026-12-20** : 22 tests unitaires et 11 tests E2E réussis,
  build PWA OK. Preuves et limites non couvertes :
  [`docs/VALIDATION-0.1.0.md`](docs/VALIDATION-0.1.0.md).

La recette E2E démarre `vite preview` sur `http://127.0.0.1:4173`. Pour
relancer uniquement un scénario : `pnpm exec playwright test -g "hors ligne"`.

## Journal des versions

### 0.1.0 — 2026-12-20 — MVP PWA locale

- Première version web : import local multiple et glisser-déposer, URL HTTPS
  directe compatible CORS, conversion MP3 CBR 128/192/256/320 kb/s, file
  séquentielle, progression et annulation.
- Historique IndexedDB persistant, téléchargement, partage conditionnel,
  suppression et purge de l'historique.
- PWA installable : manifeste, icônes, service worker Workbox, précache de
  l'application et cache d'exécution du moteur FFmpeg ; conversion hors ligne
  vérifiée.
- Interface française responsive, thèmes clair/sombre, accessibilité de base.
- Politique d'URL fermée, refus explicite des services de streaming, aucune
  télémétrie, aucun backend.
- Garde-fous : hook anti-fuite, CI, cohérence de version, avis tiers et
  licences.

## Licence

Le code propre à MP3 Studio Web est sous licence MIT — voir [`LICENSE`](LICENSE).
Le moteur `@ffmpeg/core` est distribué sous **GPL-2.0-or-later** ; les autres
dépendances gardent leur licence. Voir [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)
et [`licenses/GPL-2.0-or-later.txt`](licenses/GPL-2.0-or-later.txt). Les avis
sont aussi copiés dans le build sous `notices/` et accessibles depuis le pied
de page.

