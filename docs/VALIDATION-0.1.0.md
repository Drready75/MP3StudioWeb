# Validation 0.1.0 — 2026-12-20

[Certain] Cette fiche ne consigne que des contrôles exécutés. Les dossiers
ignorés (`.tooling/`, `node_modules/`, `dist/`, `test-results/`) ne font pas
partie de la livraison Git.

## Résumé

| Contrôle | Résultat |
|---|---|
| `pnpm typecheck` | **OK** (TypeScript strict, aucune erreur) |
| `pnpm test` (Vitest) | **22 tests, 5 fichiers, 0 échec** |
| `pnpm build` | **OK** ; `dist/` : 18 fichiers, ≈ 31,2 Mio, dont `ffmpeg-core.wasm` de 32 232 419 octets ; précache Workbox : 18 entrées (422,40 KiB) |
| `pnpm test:e2e` (Playwright) | **11 réussis sur 11** en 13,6 s, avec `E2E_MP4_FIXTURE` défini |
| Serveur local | `vite preview` sur `http://127.0.0.1:4173`, HTTP 200, HTML et manifeste servis |
| Captures | Écrans bureau clair/sombre et mobile générés par Chromium sur l'application réelle |

Environnement : Windows 11 (10.0.22631), Node 24.22.3, pnpm 11.28.5,
Vite 7.3.8, Vitest 3.2.7, Playwright 1.66.1, Chromium headless shell
161.0.8219.4, `@ffmpeg/core` 0.12.10 (ESM mono-thread).

Contrainte d'exécution locale : Chromium annulait ses téléchargements lorsque
`TEMP`/`TMP` pointaient vers le dossier temporaire restreint du bac à sable.
La recette a été relancée avec `TEMP`/`TMP` dans `.tooling/tmp` et
`acceptDownloads: true` ; les téléchargements fonctionnent alors normalement.
Ce point n'affecte pas l'application.

## Tests unitaires

Fichiers : `conversionPlan.test.ts`, `fileNames.test.ts`, `format.test.ts`,
`fetchMedia.test.ts`, `mediaUrl.test.ts`.

Couverture :

- arguments FFmpeg complets (`libmp3lame`, 128/192/256/320 kb/s, 44,1 kHz,
  stéréo, ID3v2.3, titre nettoyé, refus d'un débit non autorisé) ;
- noms de titres et de sortie, formats reconnus ;
- politique d'URL : HTTPS, identifiants, domaines YouTube/Spotify/SoundCloud,
  domaines homographes autorisés, hôtes et IP privés, IPv6 littéraux ;
- `fetchMediaFromUrl` : échec `fetch` → message CORS, page HTML refusée,
  redirection finale refusée, dépassement de 512 Mo, `File` nommé et progression.

## Recette E2E (Chromium headless)

Les tests utilisent le build de production servi par `vite preview`. Les WAV
de test sont générés en JavaScript (PCM 16 bits, 44,1 kHz, stéréo), sans
binaire de fixture versionné. Le MP3 téléchargé est relu avec `music-metadata`.

1. **WAV local → MP3** : « tone » (1,2 s) est converti. Le MP3 téléchargé est
   reconnu `MPEG 1 Layer 3`, 44,1 kHz, 2 canaux, ≈ 192 kb/s, titre `tone` ;
   la carte reste présente après rechargement (IndexedDB).
2. **URL HTTPS directe** : `https://media.example.test/tons/ton-url.wav` est
   interceptée avec un en-tête CORS et un `Content-Disposition`. La carte
   `ton-url` est créée, convertie, téléchargée et validée en MP3.
3. **Refus** : YouTube, Spotify et SoundCloud affichent les messages dédiés et
   le bouton reste désactivé. Une page HTML servie avec CORS produit une
   erreur explicite (`text/html`) sans créer de tâche.
4. **Annulation en attente** : deux fichiers sont déposés ; la tâche « second »
   est annulée avant son démarrage, la première se termine.
5. **Annulation en cours** : un WAV de 240 s est annulé pendant sa conversion ;
   la carte passe à « Annulé », puis un petit WAV est converti avec succès
   (le worker FFmpeg est recréé).
6. **320 kb/s** : le MP3 produit est validé à ≈ 320 kb/s (métadonnées et titre
   `qualite`).
7. **Suppression** : le bouton de suppression retire le MP3 ; après
   rechargement, l'historique est vide.
8. **Thème sombre** : le basculement met `data-theme="dark"` et persiste après
   rechargement.
9. **PWA hors ligne** : après activation du service worker et première
   conversion, le cache `mp3studio-ffmpeg-core-v1` contient
   `ffmpeg-core.wasm`. Le contexte passe hors ligne, la page est rechargée
   depuis le cache et un second WAV est converti hors ligne.
10. **Mobile** : viewport 390 × 844, aucun débordement horizontal.
11. **MP4 conditionnel** : avec `E2E_MP4_FIXTURE` pointant vers une vidéo
    synthétique MP4 (vidéo MPEG-4 + AAC stéréo 48 kHz, 4 s), le MP3 produit est
    reconnu MPEG 1 Layer 3, 44,1 kHz, stéréo, ≈ 192 kb/s, durée ≈ 4 s.
    Sans cette variable, ce scénario est ignoré par Playwright (10 réussis,
    1 ignoré).

## Corrections issues de la recette

- **Moteur ESM obligatoire** : avec le build UMD de `@ffmpeg/core`, le worker
  module de `@ffmpeg/ffmpeg` échouait sur `failed to import ffmpeg-core.js`.
  `scripts/copy-ffmpeg.mjs` copie désormais `dist/esm/ffmpeg-core.js` et
  `dist/esm/ffmpeg-core.wasm`. Après correction, les conversions et le mode
  hors ligne passent.
- **Téléchargement** : l'URL `blob:` du MP3 n'est plus révoquée immédiatement
  après le clic ; le lien reste disponible 60 s pour laisser le navigateur
  terminer le transfert.

## Non couvert

- Téléphone Android/iOS réel, Safari iOS, Firefox, installation PWA via
  l'invite `beforeinstallprompt` et partage Web Share API de fichiers (bouton
  conditionnel non affiché par Chromium headless de bureau).
- Limites mémoire réelles sur mobile, fichiers de plusieurs centaines de Mo,
  débits 128 et 256 kb/s en E2E (ils sont couverts par les tests unitaires de
  la commande et le 320 kb/s est vérifié en E2E).
- Échec CORS réel contre un serveur distant, déploiement HTTPS public et
  déploiement sous un sous-chemin `VITE_BASE`.
- Éviction du stockage par le navigateur, audit d'accessibilité automatisé
  (axe) et lecteurs d'écran.

