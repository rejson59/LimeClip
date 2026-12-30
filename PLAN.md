# LimeClip — plan budowy (od zera do gotowej aplikacji)

LimeClip to aplikacja do klipowania najlepszych momentów z gier jednym klawiszem — jak medal.tv, ale szybsza, lżejsza i z większą ilością funkcji. Windows na start, pozostałe platformy po zapotrzebowaniu.

Plan jest zbudowany na umiejętnościach (skills) z repozytorium [morluto/rea](https://github.com/morluto/rea) — każde decyzje projektowe i każda faza wskazuje, który skill ją kształtuje.

---

## 1. Decyzje (z Twoich odpowiedzi)

| Obszar | Decyzja |
|---|---|
| Platforma | Windows 10/11 na start; Linux/macOS później |
| Stack | **Rust (core capture) + Tauri (UI)** — najszybszy i najlżejszy, zgodnie z README |
| Licencja | Publiczne repo, licencja source-available: instalacja/używanie/współpraca dozwolone, kopiowanie i używanie we własnych projektach zabronione |
| Capture | Wszystko, co użytkownik zechce: gra / okno / monitor; domyślnie monitor z fokusem |
| Nagrywanie | Zawsze włączone w tle (opt-out), retro-buffer jak Medal lub większy |
| Hotkey | W pełni konfigurowalny przez użytkownika (żaden klawisz nie jest narzucony) |
| Ton strony i komunikacji | Bez porównań „jak Medal” w warstwie copy; bez wzmianek o anti-cheat (to oczywiste, nie argument) |
| Jakość | Inteligentna auto-konfiguracja pod sprzęt; ręczne ustawienia dostępne |
| Enkodery | Auto-detect: NVENC / AMF / QuickSync / CPU fallback |
| Audio | Osobne ścieżki: gra / mikrofon / Discord; wyciszanie w klipie bez re-nagrywania |
| Voice clip | Tak, po krótkiej konfiguracji — nazwa dopasowana do marki: **„lime that!”** |
| Edytor | Ultra-prosty na start (trim + share bez tutoriala), rozbudowany w kolejnych fazach |
| Eksport | MP4 lokalnie + szybki link share (Supabase + `limeclip.vercel.app`), embed w Discordzie |
| Watermark | Brak w eksporcie; na stronie odtwarzania co najwyżej subtelna odznaka „Made with LimeClip” |
| Konto | Google / Discord / email+hasło (z ostrzeżeniem o ryzyku utraty konta) |
| Linki share | Krótkie, z inteligentnym odnawianiem (sliding expiry — link żyje, dopóki ktoś go ogląda) |
| Chmura | Strategia kosztowa: metadane w DB, wideo w storage z retencją; limity free, dłuższa retencja za dobrowolnym wsparciem |
| Social | Feed znajomych, profile, „clips you're in”, follow — od fazy 7 |
| Prywatność | Klipy domyślnie prywatne; publiczne tylko po udostępnieniu |
| Telemetria | Opt-in: logi błędów/crashy do ulepszania; zero danych o rozgrywce |
| Anti-cheat | Brak wstrzykiwania się w gry — tylko capture ekranu (Desktop Duplication), jak Medal |
| Monetyzacja | Na start dobrowolne wsparcie; płatne tiery chmury później |
| Dystrybucja | Strona + GitHub Releases; auto-update zawsze |
| Mobilna | Później (oglądanie klipów) |

### Branding (ustalone z właścicielem)
- **Logo:** minimalistyczny plasterek limonki — prosty, rozpoznawalny, działa jako ikona aplikacji. ✅ **FINAŁ:** `assets/logo/limeclip-logo.png` (2048×2048) — świecący plasterek do góry nogami, przechylony 45° w prawo (obrót 135° od źródła), na czystym czarnym tle #000000, wyśrodkowany. **Krawędź cięcia bez skórki:** pierścień skórki/albedo przycięty na linii miąższu (tylko przekrój skórki w dwóch narożnikach), poświata pod krawędzią odtworzona syntetycznie. Źródło: `assets/logo/limeclip-logo-source.png`; generator: `scripts/logo/build_logo_v2.py` (kąt = stała `ROTATION_DEG`, linia cięcia = `CUT_LINE`).
- **Kolory:** deep dark (tło) + limonkowa zieleń (akcenty). Okazjonalnie: zielone holograficzne nakładki z wzorem plastrów miodu (honeycomb) jako tło/dekor — wrażenie nowoczesności.
- **Motyw aplikacji:** oba — ciemny (domyślny) + jasny, wybór użytkownika w ustawieniach.
- **Strona:** ciemna, gamingowa.
- **Ton marki:** playful / gamer slang („lime that!”).
- **Maskotka:** brak — właściciel nie chce maskotki, sam plasterek jest znakiem marki.

---

## 2. Architektura

```
┌─────────────────────────────────────────────────────────┐
│  LimeClip.exe (Tauri)                                    │
│  ┌─────────────┐   ┌──────────────┐   ┌──────────────┐  │
│  │  UI (web)   │◄─►│  Rust core   │◄─►│  Capture     │  │
│  │  biblioteka │   │  (Tauri IPC) │   │  engine      │  │
│  │  edytor     │   └──────────────┘   └──────┬───────┘  │
│  │  ustawienia │          │                  │          │
│  └─────────────┘          │            ┌─────▼──────┐   │
│                           │            │ Desktop    │   │
│                           │            │ Duplication│   │
│                           │            │ + NVENC/   │   │
│                           │            │ AMF/QS     │   │
│                           │            └────────────┘   │
│                    ┌──────▼──────┐                        │
│                    │ Buffer      │  ring buffer RAM/dysk │
│                    │ (retro)     │  + zapis klipów       │
│                    └─────────────┘                        │
└─────────────────────────────────────────────────────────┘
            │ HTTPS (Supabase)              │ HTTPS
            ▼                               ▼
   ┌─────────────────┐            ┌──────────────────┐
   │ Supabase        │            │ Vercel           │
   │ Auth / DB /     │            │ limeclip.vercel  │
   │ Storage         │            │ .app (web)       │
   └─────────────────┘            └──────────────────┘
```

**Zasady z REA (`rea-tool-design`):**
- Płaskie kontrakty IPC między UI a Rust core — każdy kontrakt ma płaski input schema, semantykę Evidence (co, kiedy, skąd, jakim encoderem) i opis recovery.
- Własność na granicach: Rust core jest właścicielem bufora i plików; UI tylko czyta przez kontrakty.
- Limity rozmiarów przed alokacją (`rea-artifact-format`): bufor ma sztywny limit RAM/dysku, klip ma limit rozmiaru i czasu — walidowane przed zapisem, nie po.

---

## 3. Budżet wydajności (mierzalne cele)

Zgodnie z `rea-analysis-optimization`: najpierw pomiar, potem poprawka, potem pomiar przed/po. Bez spekulacji.

| Metryka | Cel | Medal (punkt odniesienia) |
|---|---|---|
| RAM w tle | **< 100 MB** | 100–400 MB |
| Spadek FPS w grze | **0%** (mierzony harnessem benchmarkowym) | „nie powinno” |
| Start aplikacji | < 1 s do gotowości | — |
| Czas zapisania klipu (hotkey → plik) | < 500 ms | — |
| Rozmiar instalatora | < 15 MB | — |
| Jakość domyślna | natywna rozdzielczość monitora, 60 fps, auto-bitrate | 1080p/60 |

Każda faza kończy się pomiarem przed/po i wpisem w dzienniku optymalizacji (`docs/OPTIMIZATION.md`).

---

## 4. Fazy budowy

### Faza 0 — Fundament ✅ (2026-12-30)
**Status:** zrobione i zweryfikowane — CI zielone (typecheck + testy + build strony; Rust clippy/testy na Windows), strona wdrożona na Vercel, schemat w Supabase.
**Dostarczone:** monorepo (npm workspaces: `apps/web`, `apps/desktop`, `packages/shared`), `LICENSE` (Source-Available 1.0), `CONTRIBUTING.md`, `README.md`, `docs/` (ARCHITECTURE, PERFORMANCE, OPTIMIZATION), kontrakty TS + testy (8), UI Tauri + rdzeń Rust (settings/clip + testy), landing Next.js, migracja Supabase zaaplikowana na projekt `limeclip` (`gtiiafofwcjqmoxozvbz`, eu-central-1), projekt Vercel `limeclip` → **limeclip.vercel.app**, CI uruchamiane partiami (PR open/reopen/label + ręcznie).
**Do zrobienia po stronie właściciela:** rotacja hasła bazy projektu `limeclip` w panelu Supabase (API nie pozwoliło zmienić hasła roli `postgres`; ustawiono losowy placeholder).


**Cel:** repo gotowe do pracy, CI kompiluje na Windows, infrastruktura istnieje.
- Struktura monorepo: `apps/desktop` (Tauri+Rust), `apps/web` (Vercel), `packages/shared` (typy/kontrakty), `supabase/` (migracje SQL).
- Licencja source-available (`LICENSE`) + `CONTRIBUTING.md` (jak pomagać, czego nie wolno).
- CI: GitHub Actions `windows-latest` — `cargo build`, `cargo clippy`, `cargo test`, build frontendu. (Sandbox nie ma toolchainu Rust — kompilatorem jest CI; lokalnie weryfikujemy TS/SQL/docs.) **Zasada CI (ustalona z właścicielem): uruchamiane partiami — po zakończeniu fazy / przed mergem, nie przy każdym commicie.**
- Supabase: nowy projekt `limeclip` (eu-central-1), migracje: `profiles`, `clips`, `follows`, `clip_views`, RLS.
- Vercel: projekt `limeclip` → `limeclip.vercel.app` (landing page).
- **REA:** `rea-tool-design` — zdefiniowanie kontraktów IPC i schematu DB jako płaskich, wersjonowanych kontraktów.
- **Akceptacja:** CI zielone na pustym projekcie; `limeclip.vercel.app` pokazuje landing; migracje zastosowane.

### Faza 1 — Capture engine (serce)
**Cel:** nagrywanie ekranu z zerowym wpływem na FPS.
- Windows Desktop Duplication API (capture bez wstrzykiwania — bezpieczne dla anti-cheat).
- Auto-detect enkodera: NVENC (NVIDIA) → AMF (AMD) → QuickSync (Intel) → CPU x264 fallback.
- Kodeki: H.264 / H.265 / AV1 (gdzie sprzęt pozwala).
- Inteligentna auto-konfiguracja: rozdzielczość = natywna monitora, FPS ≤ natywnego, bitrate adaptacyjny; profil „lekki” na słabym sprzęcie.
- Wybór źródła: monitor z fokusem (domyślnie) / konkretny monitor / okno / gra fullscreen.
- **REA:** `rea-analysis-optimization` — harness benchmarkowy (syntetyczna scena + licznik FPS), pomiar przed/po każdej zmianie; `rea-artifact-format` — format pliku klipu z limitami i polami nazwanymi na podstawie próbek.
- **Akceptacja:** 10 minut nagrywania przy 0% spadku FPS w teście; RAM < 100 MB; działa na NVIDIA/AMD/Intel (lub fallback CPU).

### Faza 2 — Retro-buffer, hotkey, zawsze-nagrywanie
**Cel:** „najlepsze momenty jednym klawiszem”.
- Ring buffer (RAM lub dysk — wybór automatyczny wg sprzętu): 15 s – 10 min, konfigurowalne.
- Hotkey w pełni konfigurowalny (użytkownik ustawia własny) → zapis klipu z bufora w < 500 ms.
- Zawsze-nagrywanie w tle (opt-out w ustawieniach).
- Screenshot hotkey; long recording + bookmarki (klawisz klipu w trybie sesji = bookmark).
- Powiadomienie „klip zapisany” (toast, nie przerywa gry).
- **REA:** `rea-analysis-optimization` — pomiar opóźnienia hotkey→plik; `rea-tool-design` — kontrakt `save_clip` z semantyką Evidence (źródło, czas, encoder, długość).
- **Akceptacja:** ustawiony przez użytkownika klawisz zapisuje ostatnie N sekund; bufor nie rośnie bez limitu; screenshot działa.

### Faza 3 — Audio (osobne ścieżki)
**Cel:** jak Medal — gra / mikrofon / Discord osobno.
- WASAPI loopback (gra) + mikrofon + opcjonalnie Discord (osobny track).
- Wyciszanie/miksowanie ścieżek w klipie bez re-nagrywania.
- Ustawienia głośności per ścieżka.
- **Akceptacja:** klip z 3 ścieżkami; wyciszenie mikrofonu w zapisanym klipie działa.

### Faza 4 — Edytor (prosty → rozbudowany)
**Cel:** ultra-prosty na start, rozbudowany potem — bez tutoriala.
- MVP edytora: trim (początek/koniec), podgląd, eksport MP4, share link. Jeden ekran, zero nauki.
- Rozbudowa: slow-mo, zoom, tekst, napisy (auto-generowane), crop 9:16 (TikTok/Reels), muzyka, montaż wielu klipów.
- Eksport: MP4 lokalnie (bez watermarku) + link share z embedem Discord.
- **REA:** `rea-tool-design` — kontrakt edycji jako płaska lista operacji (replayable, audytowalna); `rea-artifact-format` — format projektu edycji z limitami.
- **Akceptacja:** nowy użytkownik zapisuje, przycina i udostępnia klip w < 60 s bez czytania pomocy.

### Faza 5 — Backend: Supabase (auth + storage)
**Cel:** konta i chmura bez własnego serwera.
- Auth: Google OAuth, Discord OAuth, email+hasło (z ostrzeżeniem o braku odzyskiwania).
- Upload klipów: metadane → DB, wideo → Storage; signed URL-e.
- **Smart-expiry linków:** link share żyje 14 dni, odnawia się przy oglądaniu (sliding window); właściciel może odnowić ręcznie. Krótko, inteligentnie, tanio.
- **Strategia kosztowa chmury:** free = retencja np. 30 dni + limit rozmiaru; dobrowolne wsparcie = dłuższa retencja; storage lifecycle usuwa wygasłe pliki automatycznie.
- **REA:** `rea-tool-design` — płaskie schematy API; `rea-artifact-format` — limity rozmiaru/długości walidowane przed uploadem.
- **Akceptacja:** logowanie każdą metodą; upload klipu; link działa w Discordzie (embed); wygasły link odnawia się po oglądnięciu.

### Faza 6 — Web (Vercel)
**Cel:** `limeclip.vercel.app` — landing + oglądanie klipów.
- Landing: pobieranie (GitHub Releases), funkcje, screenshoty.
- Strona klipu: odtwarzacz, embed Discord/X/Reddit, subtelna odznaka „Made with LimeClip”.
- Profil publiczny (tylko udostępnione klipy).
- **Akceptacja:** link klipu otwiera się bez logowania; embed działa w Discordzie.

### Faza 7 — Social
**Cel:** warstwa, która robi reklamę.
- Feed znajomych (co grają, co klipują), follow/unfollow, profile.
- „Clips you're in” — klipy, w których występujesz (po nazwie użytkownika w grze).
- Powiadomienia: nowy klip znajomego, ktoś Cię oznaczył.
- **Akceptacja:** feed pokazuje klipy znajomych; follow działa; „clips you're in” znajduje klipy.

### Faza 8 — Auto-clip, AI i voice clip
**Cel:** funkcje, których Medal nie ma lub ma słabsze.
- Auto-clip po eventach (kill/ace/clutch/win) w grach na start: Valorant, CS2, Fortnite, LoL, Rocket League — detekcja przez odczyt logów/OCR, **bez wstrzykiwania**.
- AI highlight detection: spike audio + akcja → sugestia klipu (opcjonalna, lekka, lokalna).
- Voice clip: **„lime that!”** — po krótkiej konfiguracji mikrofonu; lokalny wake-word (bez chmury).
- Overlay in-game (przezroczyste okno, bez wstrzykiwania) — opcjonalny, później.
- **REA:** `rea-analysis-optimization` — każdy detektor mierzony: false-positive rate + koszt CPU; `reverse-engineer-anything` — evidence-first: obserwacja eventu → wniosek → niepewność raportowana w UI („prawdopodobny highlight”).
- **Akceptacja:** auto-clip w 2 grach na start; „lime that!” zapisuje klip; CPU detektora < 2%.

### Faza 9 — Dystrybucja i telemetria
**Cel:** ludzie pobierają, aktualizują, a my wiemy, co naprawiać.
- GitHub Releases (instalator + portable), strona pobierania, auto-update (podpisane, Tauri updater).
- Telemetria opt-in: crash reporty + logi błędów (Sentry free tier lub self-hosted); zero danych o rozgrywce; jawna zgoda.
- **Akceptacja:** auto-update działa; crash report dociera po zgodzie użytkownika.

### Faza 10 — Pętla optymalizacji i hardening
**Cel:** „szybszy, lepszy” jako proces, nie obietnica.
- Cotygodniowa pętla REA: pomiar (harness) → kandydat na poprawkę → pomiar przed/po → wpis w `docs/OPTIMIZATION.md`.
- Audyt CI/testów (`rea-ci-tests-audit`): pokrycie krytycznych ścieżek (buffer, zapis, upload).
- Changelog przy każdej wersji (`rea-changelog-update`).
- **Akceptacja:** budżet wydajności z sekcji 3 utrzymany przez 4 tygodnie; changelog publikowany.

### Faza 11 — Launch i rozwój
- Publiczna beta: strona + GitHub Releases + Discord/Reddit.
- Pętla feedbacku: issues → priorytety → fazy.
- Po zapotrzebowaniu: Linux (PipeWire capture), macOS (ScreenCaptureKit), aplikacja mobilna do oglądania.

---

## 5. Ryzyka i ograniczenia

| Ryzyko | Mitygacja |
|---|---|
| Sandbox nie ma toolchainu Rust (rustup zablokowany) | Cały kod Rust piszemy tutaj; kompiluje i testuje CI na `windows-latest` przy każdym pushu |
| Koszt storage w Supabase | Smart-expiry + retencja free + lifecycle; metadane tanie, wideo drogie — rozdzielone |
| Anti-cheat (Vanguard itp.) | Zero wstrzykiwania; tylko Desktop Duplication — jak Medal |
| Enkodery różnią się per GPU | Auto-detect + fallback CPU; testy na 3 vendorach w CI (macierz) |
| Overlay in-game = ryzyko flag | Overlay jako przezroczyste okno (bez injection), faza 8+, opcjonalny |

---

## 6. Co robię jako pierwsze (po akceptacji planu)

1. Faza 0: struktura monorepo, licencja, CI (GitHub Actions), migracje Supabase, projekt Vercel + landing.
2. Faza 1: capture engine (Desktop Duplication + NVENC/AMF/QuickSync) z harnessem benchmarkowym.
3. Potem faza po fazie, z pomiarem na końcu każdej.

Każda faza kończy się: zielonym CI + pomiarem wydajności + wpisem w dzienniku optymalizacji.
