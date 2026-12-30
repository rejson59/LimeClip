# LimeClip

**Klipuj swoje najlepsze akcje jednym klawiszem.** Szybszy i lżejszy od medal.tv — napisany w Rust, z większą liczbą funkcji.

> Clip your best plays/moments with a single key!

![Logo LimeClip](assets/logo/limeclip-logo.png)

## Status

🚧 **Faza 0 — fundamenty.** Trwa budowa szkieletu projektu. Plan całej drogi (od zera do gotowej aplikacji) jest w [`PLAN.md`](PLAN.md).

## Co to będzie

- **Zawsze włączony retro-bufor** — zapisuje ostatnie 15 s – 10 min rozgrywki; klip zapiszesz jednym klawiszem — ustawisz go sobie, jak chcesz.
- **Zero wpływu na grę** — przechwytywanie ekranu przez Desktop Duplication + enkoder sprzętowy (NVENC / AMF / QuickSync), bez wstrzykiwania w gry.
- **Inteligentna automatyka** — konfiguracja dopasowuje się do sprzętu; auto-clip, wykrywanie highlightów, voice clip („lime that!”).
- **Osobne ścieżki audio** — gra / mikrofon / Discord, z wyciszaniem w klipie bez nagrywania od nowa.
- **Edytor** — od trywialnego przycięcia po slow-mo, napisy, crop 9:16 i montaż.
- **Udostępnianie** — szybki link (`limeclip.vercel.app`), embed w Discordzie, profile i feed znajomych.

## Struktura repozytorium

```
apps/
  desktop/          aplikacja Windows (Rust core + Tauri UI)
    src-tauri/      rdzeń w Rust: capture, bufor, zapis klipów, IPC
    ui/             interfejs użytkownika (web, ładowany przez Tauri)
  web/              strona limeclip.vercel.app (Next.js) — landing + oglądanie klipów
packages/
  shared/           wspólne typy i kontrakty (klip, metadane, API)
supabase/
  migrations/       migracje SQL (auth, profile, klipy, feed)
assets/logo/        logo marki (finalne: limeclip-logo.png)
docs/               architektura, budżet wydajności, dziennik optymalizacji
scripts/logo/       generator finalnego logo (deterministyczny)
.github/workflows/  CI (kompilacja Rust + typecheck + testy)
```

## Szybki start (deweloper)

Wymagania: Node.js ≥ 20.9, npm. Do budowy aplikacji desktopowej dodatkowo Rust (stable) + MSVC Build Tools na Windowsie.

```bash
npm install          # zależności całego monorepo
npm run dev:web      # strona na http://localhost:3000
npm run typecheck    # typy TypeScript (wszystkie pakiety)
npm run test         # testy jednostkowe
```

Aplikacja desktopowa (Windows):

```bash
npm run dev:desktop  # Tauri dev (okno aplikacji z hot-reloadem UI)
npm run build:desktop
```

CI uruchamiane jest partiami (po zakończeniu fazy / przed mergem), nie przy każdym commicie.

## Dokumentacja

- [`PLAN.md`](PLAN.md) — pełny plan budowy (fazy 0–11) i decyzje projektowe
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — architektura i kontrakty
- [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) — budżet wydajności i metodologia pomiarów
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — jak pomagać

## Licencja

Kod jest publiczny, ale **nie jest open source**. Licencja [`LICENSE`](LICENSE) (LimeClip Source-Available 1.0): możesz instalować, używać i przysyłać ulepszenia — **nie możesz kopiować kodu ani używać go we własnych projektach**. Szczegóły w pliku licencji.

---

Made with 💚 and Rust.
