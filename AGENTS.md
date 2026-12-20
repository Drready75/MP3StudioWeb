# AGENTS.md — MP3 Studio Web

## Projet
MP3 Studio Web : **PWA locale** de conversion audio en MP3, sans serveur ni
compte. Elle reprend l'identité et les limites de l'application Android.

- Version courante : **0.1.0** (voir [`VERSION`](VERSION), [`README.md`](README.md)).
- Statut : MVP validé par tests unitaires et recette E2E Chromium, y compris
  hors ligne et import MP4. Voir [`docs/VALIDATION-0.1.0.md`](docs/VALIDATION-0.1.0.md).
- Stack : Vite 7, React 19, TypeScript 5.9, FFmpeg.wasm (`@ffmpeg/ffmpeg`
  0.12.15, `@ffmpeg/core` 0.12.10 ESM mono-thread), Workbox via
  `vite-plugin-pwa`, IndexedDB, Vitest, Playwright.
- Node : ≥ 22.12. Gestionnaire : **pnpm 11.28.5** (`packageManager`).
- Licence : MIT pour le code propre ; `@ffmpeg/core` est GPL-2.0-or-later.
  Voir [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- Mainteneur : Dready75.

## Frontières critiques
- **Aucun contournement** YouTube, Spotify, SoundCloud, DRM ou CORS. Pas de
  proxy, pas de backend caché, pas d'extracteur. Les liens de streaming sont
  refusés avec un message explicite.
- La politique d'URL reste stricte : HTTPS uniquement, sans identifiants, sans
  domaines de streaming, sans hôtes/plages locales ou privées littérales.
  Ne pas l'affaiblir sans test de non-régression.
- Aucun fichier utilisateur n'est envoyé à un tiers : la conversion a lieu dans
  le navigateur. Ne pas ajouter de télémétrie, de police distante ni d'appel
  réseau non demandé par l'utilisateur.
- Ne jamais committer : secret, token, `.env`, `node_modules/`, `dist/`,
  `release/`, `.tooling/`, `public/ffmpeg/`, `public/notices/`,
  `test-results/`, `playwright-report/`, `coverage/` ni fichier `.local`.
  Les seuls binaires autorisés sont les icônes `public/icons/*.png` et les
  captures `docs/screenshots/*.png`.
- Le moteur copié dans `public/ffmpeg/` doit être le build **ESM**
  (`dist/esm/`), pas l'UMD : le worker module de `@ffmpeg/ffmpeg` 0.12.x
  échoue sinon avec « failed to import ffmpeg-core.js ».
- Pas de `git add -A`, `git add .`, `git commit -a`, `--no-verify`, de
  force-push sur `main` ni de réécriture d'historique.

## Commandes et validation
- Installer : `pnpm install`.
- Développement : `pnpm dev` (http://127.0.0.1:5173).
- Vérifier : `pnpm check` (types + Vitest + build).
- Recette E2E : `pnpm exec playwright install chromium` puis `pnpm test:e2e`
  (serveur `vite preview` sur http://127.0.0.1:4173 lancé par Playwright).
- Hygiène : `pnpm run hygiene` et `pnpm run check-version`.
- Hook : `.githooks/pre-commit` ; l'activer avec
  `git config core.hooksPath .githooks`.
- CI : `.github/workflows/ci.yml` (hygiène, version, types, tests, build,
  Chromium, E2E, artefact `dist/`).
- Release : `VERSION`, `package.json`, README et AGENTS alignés. Un correctif
  ne bump pas la version.
- Recette locale : `E2E_MP4_FIXTURE=/chemin/video.mp4 pnpm test:e2e` active le
  scénario MP4, sinon il est ignoré.

## Structure
- `src/lib/` : politique d'URL, téléchargement, noms, plan FFmpeg, moteur
  `FfmpegService`, IndexedDB, actions de téléchargement/partage.
- `src/hooks/useStudio.ts` : file séquentielle, progression, annulation,
  historique, notifications. Un seul worker FFmpeg est lancé à la fois.
- `src/components/` et `src/styles.css` : interface française, thèmes clair et
  sombre, responsive.
- `tests/e2e/` : recette Playwright ; les fixtures WAV sont générées en JS.
- `scripts/copy-ffmpeg.mjs` : copie le moteur ESM et les avis de licence dans
  `public/` avant `dev`, `build` et `test:e2e`. Les dossiers copiés sont ignorés.

## Style de travail
- Topo avant de coder (choix numérotés + recommandation).
- Coder le minimum ; vérifier les régressions avant d'affirmer un fix.
- Une cause ne s'affirme qu'après reproduction ; les limites non testées sont
  écrites telles quelles.
- Recap final structuré : livré, vérifié, non vérifié, pourquoi.

## Contrat de communication
- Français, sans flatterie ni échauffement.
- Confiance taguée : `[Certain]`, `[Probable]`, `[Supposition]`.
- La vérité qui dérange en première ligne ; désaccord structuré.
- Une fois le propriétaire a tranché, exécuter sans re-litiger.

