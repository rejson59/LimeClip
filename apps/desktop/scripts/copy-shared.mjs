// Copies the shared contract module into the static UI folder before serving.
// The UI is plain static files (no bundler) — Tauri loads `src/` directly.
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
