# Changelog

Wszystkie istotne zmiany LimeClip są tu dokumentowane (format oparty o Keep a Changelog).

## [Nie wydano] — hologramy z plastrami miodu

### Zmieniono
- Każdy diagram funkcji (4×) to teraz **hologram-trapez z jednym ukośnym bokiem** i teksturą plastrów miodu w środku (ten sam generator małych sześciokątów co w hero, jako kafelek SVG `background-image`).
- Naprzemienne ukośne boki (lewy/prawy) dopasowane do lustrzanego układu wierszy funkcji; każdy hologram ma świecący rant, winietę i przesuwający się pasek skanowania.

## [Nie wydano] — redesign strony

### Zmieniono
- Landing przepisany w stylu edytorskim: produkt (mockup aplikacji) w centrum hero, duża typografia (Space Grotesk + JetBrains Mono, self-hosted), asymetryczne wiersze funkcji zamiast siatki kart, diagramy w CSS (timeline bufora, ścieżki audio, kadr 9:16).
- Usunięto wszystkie emoji zamiast ikon; mniej tekstu, więcej konkretów.
- Honeycomb: wyraźniejszy (jaśniejsze linie i wypełnienie plastrów), nadal tylko w jednym miejscu — za hero.

## [0.1.0] — 2026-12-30

### Dodano
- Fundament repozytorium: monorepo (npm workspaces), licencja LimeClip Source-Available 1.0, CONTRIBUTING, .editorconfig.
- `packages/shared`: kontrakty capture/clip w TypeScript (limity, walidacja, smart expiry linków) + testy.
- `apps/desktop`: UI Tauri (motyw ciemny/jasny, nawigacja, walidacja ustawień) + rdzeń Rust (settings, clip evidence, komendy IPC, testy).
- `apps/web`: ciemny gamingowy landing LimeClip (Next.js) z holograficznym plastrem miodu.
- `supabase/migrations`: schemat (profiles, clips, follows, clip_views), RLS, funkcja `view_clip` (smart expiry), bucket `clips`.
- CI (GitHub Actions): typecheck + testy + build strony + clippy/testy Rust na Windows; uruchamiane ręcznie / na PR (partiami).
- Branding: finalne logo (plasterek limonki 45°, czarne tło), ikony Tauri wygenerowane z logo.
- Dokumentacja: PLAN.md, LICENSE, CONTRIBUTING.md, docs/ARCHITECTURE.md, docs/PERFORMANCE.md, docs/OPTIMIZATION.md.
