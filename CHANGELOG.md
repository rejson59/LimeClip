# Changelog

Wszystkie istotne zmiany LimeClip są tu dokumentowane (format oparty o Keep a Changelog).

## [Nie wydano] — poprawka hologramów: szkło zamiast zielonej tapety

### Naprawiono
- **Rant przestał wypełniać panel**: wcześniej gradient ramki (pełny prostokąt pod półprzezroczystym wnętrzem) świecił przez całą powierzchnię jak tapeta. Teraz rant to hairline 1,5 px (gradient na wrapperze, ciemne szkło w środku).
- **Skos 45° faktycznie działa**: wielokąt `side="right"` miał zły punkt (ukośna linia przez cały panel); teraz ucinany jest tylko dolny prawy róg (`100% calc(100% - sk)` → `calc(100% - sk) 100%`), a `--sk` jest mapowane z mierzonej wysokości ramki.
- **Jedna całość z gradientem**: plastry (`mask-image`) + zielona mgła (`wash`) + rant dzielą ten sam pionowy gradient — mocniejsze u dołu, zanikające ku górze; wnętrze to ciemne szkło (lekki blur), nie zielony prostokąt.
- **Poświata**: `drop-shadow` przeniesiony na nieprzycinany rodzic (`.feature-art`), wcześniej `clip-path` ucinał glow.
- Ściana w hero: wewnętrzny trapez policzony równolegle do zewnętrznego (wcięcie 1,5 px zachowuje kąt 45°).

## [Nie wydano] — hero w 100vh + ściana-hologram 45°

### Zmieniono
- **Hero mieści się na pierwszym ekranie** na każdym rozmiarze: `min-height: calc(100svh - header)`, typografia i odstępy skalowane wysokością viewportu (`min(vw, vh)`), mockup aplikacji w wersji kompaktowej.
- **Ściana-hologram w hero**: przezroczysta „zakładka” wchodząca zza prawej krawędzi ekranu — bok 90° przy krawędzi, ukośne cięcie 45° w tę samą stronę co cięcie plasterka w logo (geometria liczona w JS, więc kąt jest zawsze 45° w pikselach).
- **Plastry = część jednego gradientu**: siatka miodu, zielona mgła i świecący rant dzielą jeden pionowy gradient — mocniejsze u dołu, gasnące ku górze (mask + background na tym samym elemencie), ramka nie jest już jednolicie świecąca.
- **Ramki hologramów**: skos 45° w stronę „/” (prawy górny narożnik zostaje, dolny ucięty), licznik wysokości ramki przez ResizeObserver; naprzemiennie `right`/`left`.
- Mniej agresywny pasek skanowania (15 s, niższa przezroczystość), usunięty stary SVG-herocomb (zastąpiony ścianą).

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
