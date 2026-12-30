# Changelog

Wszystkie istotne zmiany LimeClip są tu dokumentowane (format oparty o Keep a Changelog).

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
