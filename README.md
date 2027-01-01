# LimeClip

**Klipuj swoje najlepsze akcje jednym klawiszem.** Szybszy i lżejszy od medal.tv — napisany w Rust, z większą liczbą funkcji.

> Clip your best plays/moments with a single key!

![Logo LimeClip](assets/logo/limeclip-logo.png)

## Status

🟢 **Pierwsza działająca wersja (0.1.0).** Jeden instalator `.exe` (NSIS) z automatyczną aktualizacją. Plan całej drogi (od zera do gotowej aplikacji) jest w [`PLAN.md`](PLAN.md).

## Pobierz

**[⬇️ Najnowszy LimeClip dla Windows](https://github.com/rejson59/LimeClip/releases/latest)** — jeden plik `.exe`, instalacja bez pytań (profil użytkownika, bez uprawnień administratora).

Co już działa w tej wersji:

- **Retro-bufor w RAM** — w tle trzyma ostatnie 15 s – 10 min ekranu i zapisuje klip po wciśnięciu Twojego klawisza (domyślnie `Ctrl+Shift+C`, zmienisz go w Ustawieniach).
- **Zapis do MP4 (H.264)** — klipy lądują w `Wideo\LimeClip`, z miniaturą w bibliotece; możesz je odtworzyć albo pokazać w folderze.
- **Auto-update** — aplikacja sprawdza wydania na GitHubie, pobiera instalator, weryfikuje jego SHA-256 i uruchamia cichą aktualizację z ponownym startem.
- **Ustawienia** — długość bufora i klipu, FPS, bitrate, hotkey; walidowane po stronie rdzenia.
- **Bez konta i bez chmury** — wszystko lokalnie.

Ograniczenia pierwszego wydania (szczegóły w `PLAN.md`): przechwytywanie przez GDI do 1080p, koder programowy OpenH264 (bez NVENC/AMF/QuickSync), bez audio i bez edytora. Instalator nie jest podpisany certyfikatem — Windows SmartScreen może pokazać ostrzeżenie „Nieznany wydawca”; wybierz **Więcej informacji → Uruchom mimo to**.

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
    src-tauri/      rdzeń w Rust: capture, bufor, zapis klipów, auto-update, IPC
    src/            interfejs użytkownika (statyczny HTML/CSS/TS budowany do dist/)
  web/              strona limeclip.vercel.app (Next.js) — landing + oglądanie klipów
packages/
  shared/           wspólne typy i kontrakty (klip, metadane, API)
supabase/
  migrations/       migracje SQL (auth, profile, klipy, feed)
assets/logo/        logo marki (finalne: limeclip-logo.png)
docs/               architektura, budżet wydajności, dziennik optymalizacji
scripts/logo/       generator finalnego logo (deterministyczny)
.github/workflows/  CI (kompilacja Rust + typecheck + testy) i Release (instalator + latest.json)
```

## Szybki start (deweloper)

Wymagania: Node.js ≥ 20.9, npm. Do budowy aplikacji desktopowej dodatkowo Rust (stable) + MSVC Build Tools na Windowsie.

```bash
npm install          # zależności całego monorepo
npm run dev:web      # strona na http://localhost:3000
npm run typecheck    # typy TypeScript (wszystkie pakiety)
npm run test         # testy jednostkowe
```

Aplikacja desktopowa (Windows) — wymaga aktualnego Rusta stable (Tauri 2 / pluginy, edycja 2024):

```bash
npm run dev:desktop    # Tauri dev (okno aplikacji z hot-reloadem UI)
npm run build:desktop  # instalator NSIS w apps/desktop/src-tauri/target/release/bundle/nsis/
```

### Wydanie nowej wersji

Auto-update czyta plik `latest.json` z najnowszego wydania na GitHubie (`{version, url, sha256}`), dlatego **przy każdym wydaniu podbij wersję** w `apps/desktop/src-tauri/Cargo.toml` i `apps/desktop/src-tauri/tauri.conf.json` (NSIS blokuje downgrade). Potem wypchnij tag:

```bash
git tag v0.2.0 && git push origin v0.2.0
```

Workflow `.github/workflows/release.yml` zbuduje instalator, policzy SHA-256, utworzy wydanie i dołączy `LimeClip_<wersja>_x64-setup.exe` oraz `latest.json`.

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
