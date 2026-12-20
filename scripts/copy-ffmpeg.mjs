import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Le worker de @ffmpeg/ffmpeg est un module : il importe le build ESM.
const sourceDirectory = join(root, "node_modules", "@ffmpeg", "core", "dist", "esm");
const targetDirectory = join(root, "public", "ffmpeg");
const files = ["ffmpeg-core.js", "ffmpeg-core.wasm"];

for (const file of files) {
  if (!existsSync(join(sourceDirectory, file))) {
    throw new Error(
      `[copy-ffmpeg] ${file} introuvable. Lancez « pnpm install » avant de construire le projet.`,
    );
  }
}

mkdirSync(targetDirectory, { recursive: true });
for (const file of files) {
  const source = join(sourceDirectory, file);
  const target = join(targetDirectory, file);
  copyFileSync(source, target);
  const size = statSync(target).size;
  console.log(`[copy-ffmpeg] ${file} → public/ffmpeg/${file} (${(size / 1e6).toFixed(1)} Mo)`);
}

const noticesDirectory = join(root, "public", "notices");
mkdirSync(noticesDirectory, { recursive: true });
copyFileSync(join(root, "THIRD_PARTY_NOTICES.md"), join(noticesDirectory, "THIRD_PARTY_NOTICES.md"));
copyFileSync(join(root, "LICENSE"), join(noticesDirectory, "LICENSE-MIT.txt"));
copyFileSync(
  join(root, "licenses", "GPL-2.0-or-later.txt"),
  join(noticesDirectory, "GPL-2.0-or-later.txt"),
);
console.log("[copy-ffmpeg] avis de licence copiés → public/notices/");
