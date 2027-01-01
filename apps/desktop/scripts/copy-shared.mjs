// Copies the shared contract module into the static UI folder for dev serving.
// Kept as a separate step so `npm run dev` works before `npm run build` runs.
import { cpSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(here, "..");
const repoRoot = resolve(desktopRoot, "..", "..");

const src = resolve(repoRoot, "packages", "shared", "src");
const dest = resolve(desktopRoot, "src", "vendor", "shared");

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log(`synced shared contracts -> ${dest}`);
