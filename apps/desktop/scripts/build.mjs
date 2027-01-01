// Builds the static desktop UI into `dist/`.
//
// Tauri serves frontend assets with a MIME type derived from the extension,
// and `.ts` is not mapped to JavaScript — a `<script type="module"
// src="./main.ts">` would be rejected by WebView2. So every TypeScript file
// is type-stripped to real `.js` here, with relative `.ts` import specifiers
// rewritten to `.js`.
//
// No bundler and no npm dependencies: `node:module`'s
// `stripTypeScriptTypes` ships with Node 22.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stripTypeScriptTypes } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const desktopRoot = resolve(here, "..");
const repoRoot = resolve(desktopRoot, "..", "..");

const srcDir = resolve(desktopRoot, "src");
const sharedSrc = resolve(repoRoot, "packages", "shared", "src");
const vendorSharedDir = resolve(srcDir, "vendor", "shared");
const distDir = resolve(desktopRoot, "dist");

// 1. Sync the shared contract source into the UI source tree.
mkdirSync(vendorSharedDir, { recursive: true });
cpSync(sharedSrc, vendorSharedDir, { recursive: true });

// 2. Recreate dist/.
rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

/** Rewrites `from "./foo.ts"` (and bare side-effect imports) to `.js`. */
function rewriteSpecifiers(code) {
  return code
    .replace(/(\bfrom\s*["'])([^"']+?)\.ts(["'])/g, "$1$2.js$3")
    .replace(/(\bimport\s*["'])([^"']+?)\.ts(["'])/g, "$1$2.js$3")
    .replace(/(\bimport\s*\(\s*["'])([^"']+?)\.ts(["']\s*\))/g, "$1$2.js$3");
}

/** Recursively finds every `.ts` file under `dir`. */
function findTypeScriptFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...findTypeScriptFiles(full));
    } else if (entry.endsWith(".ts") && !entry.endsWith(".d.ts")) {
      out.push(full);
    }
  }
  return out;
}

let emitted = 0;
for (const file of findTypeScriptFiles(srcDir)) {
  const rel = relative(srcDir, file);
  const target = join(distDir, rel.replace(/\.ts$/, ".js"));
  mkdirSync(dirname(target), { recursive: true });

  const source = readFileSync(file, "utf8");
  const stripped = stripTypeScriptTypes(source, { mode: "strip" });
  writeFileSync(target, rewriteSpecifiers(stripped));
  emitted += 1;
}

// 3. Copy every non-TypeScript asset (HTML, CSS, images), recursively,
//    skipping `.ts` files (already emitted as `.js` above).
function copyAssets(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(srcDir, full);
    if (statSync(full).isDirectory()) {
      copyAssets(full);
    } else if (!entry.endsWith(".ts")) {
      mkdirSync(dirname(join(distDir, rel)), { recursive: true });
      cpSync(full, join(distDir, rel));
    }
  }
}
copyAssets(srcDir);

console.log(`desktop UI built -> ${distDir} (${emitted} modules)`);
