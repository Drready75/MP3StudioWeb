import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(join(root, name), "utf8");
const errors = [];

const version = read("VERSION").trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) errors.push(`VERSION invalide : ${JSON.stringify(version)}`);

const pkg = JSON.parse(read("package.json"));
if (pkg.version !== version) {
  errors.push(`package.json version=${JSON.stringify(pkg.version)} != ${JSON.stringify(version)}`);
}

const readmeVersion = /Version courante\s*:\s*\*\*([^*]+)\*\*/.exec(read("README.md"))?.[1];
if (readmeVersion !== version) {
  errors.push(`README.md version=${JSON.stringify(readmeVersion)} != ${JSON.stringify(version)}`);
}

const agentsVersion = /Version courante\s*:\s*\*\*([^*]+)\*\*/.exec(read("AGENTS.md"))?.[1];
if (agentsVersion !== version) {
  errors.push(`AGENTS.md version=${JSON.stringify(agentsVersion)} != ${JSON.stringify(version)}`);
}

if (errors.length > 0) {
  console.error("Version incohérente :");
  for (const error of errors) console.error(` - ${error}`);
  process.exit(1);
}
console.log(`Version cohérente : ${version}`);

