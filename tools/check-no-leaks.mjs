import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv[2];

if (mode !== "--all" && mode !== "--staged") {
  console.error("Usage : node tools/check-no-leaks.mjs --staged | --all");
  process.exit(2);
}

function git(args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
}

let listed;
try {
  listed =
    mode === "--staged"
      ? git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"])
      : git(["ls-files", "-z"]);
} catch (error) {
  console.error("Impossible d'interroger Git :", error instanceof Error ? error.message : error);
  process.exit(1);
}

const files = listed.split("\0").filter(Boolean);
const forbiddenPaths = [
  /^\.tooling\//,
  /^node_modules\//,
  /^dist\//,
  /^release\//,
  /^test-results\//,
  /^playwright-report\//,
  /^coverage\//,
  /^public\/ffmpeg\//,
  /^public\/notices\//,
  /(^|\/)\.env(?:\.|$)/,
  /(^|\/)\.npmrc$/,
  /(^|\/)\.DS_Store$/,
  /\.(?:local|pem|key|p12|pfx|jks|keystore|apk|aab|exe|dll|so|wasm|zip|log)$/,
];
const allowedBinaryPatterns = [
  /^public\/icons\/[^/]+\.(?:png|ico)$/,
  /^docs\/screenshots\/[^/]+\.png$/,
];
const secretPatterns = [
  ["clé privée PEM", /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/],
  ["clé API Google", /AIza[0-9A-Za-z_-]{35}/],
  ["clé AWS", /AKIA[0-9A-Z]{16}/],
  ["token GitHub", /(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{30,})/],
  ["token npm", /npm_[A-Za-z0-9]{36}/],
  ["token Slack", /xox[baprs]-[A-Za-z0-9-]{10,}/],
];

const failures = [];
const MAX_TEXT_BYTES = 1_500_000;

for (const relative of files) {
  const normalized = relative.replaceAll("\\", "/");
  if (forbiddenPaths.some((pattern) => pattern.test(normalized))) {
    failures.push(`chemin interdit : ${normalized}`);
    continue;
  }
  const fullPath = join(root, relative);
  if (!existsSync(fullPath) || !statSync(fullPath).isFile()) continue;
  if (statSync(fullPath).size > MAX_TEXT_BYTES) {
    failures.push(`fichier trop volumineux pour le dépôt (${normalized})`);
    continue;
  }
  const buffer = readFileSync(fullPath);
  if (buffer.subarray(0, 8192).includes(0)) {
    if (!allowedBinaryPatterns.some((pattern) => pattern.test(normalized))) {
      failures.push(`binaire non autorisé : ${normalized}`);
    }
    continue;
  }
  const text = buffer.toString("utf8");
  for (const [label, pattern] of secretPatterns) {
    const match = pattern.exec(text);
    if (!match) continue;
    const line = text.slice(0, match.index).split("\n").length;
    failures.push(`${label} probable dans ${normalized}:${line}`);
  }
}

if (failures.length > 0) {
  console.error("Contrôle anti-fuite ÉCHOUÉ :");
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log(`Contrôle anti-fuite OK : ${files.length} fichier(s).`);

