# Changelog

Wszystkie istotne zmiany LimeClip są tu dokumentowane (format oparty o Keep a Changelog).

## [0.1.0] — pierwsza działająca wersja: jeden `.exe`, hotkey i auto-update

### Dodano
- **Rdzeń przechwytywania (Windows, GDI `BitBlt`)** — `capture.rs`: zrzut monitora
  z oknem w tle do bufora BGRA (top-down DIB), świadomość DPI per-monitor,
  skalowanie do maks. 1920×1080 (parzyste wymiary pod H.264 4:2:0).
- **Koder i muxer** — `encode.rs`: OpenH264 0.9 (profil High, level 4.2,
  `ScreenContentRealTime`, VUI BT.709, GOP ~2 s) → NAL-e z 4-bajtową długością →
  `mp4` 0.14 (`avc1`, `avcC`). Bufor pierścieniowy `ClipBuffer` ograniczony
  czasem i twardym limitem 96 MB RAM; wycinek klipu startuje zawsze od keyframe'a.
- **Pętla nagrywania** — `recorder.rs`: wątek przechwytywania, status dla UI
  (`bufferedMs`, `bufferedBytes`), zapis MP4 z unikalną nazwą
  (`LimeClip_RRRR-MM-DD_HH-MM-SS.mp4`), miniatura PNG i rekord `ClipEvidence`.
- **Globalny klawisz** — `tauri-plugin-global-shortcut`: domyślnie `Ctrl+Shift+C`
  (nie F8), w pełni przebindowany w Ustawieniach; parser `hotkey.rs` normalizuje
  zapis (`shift+ctrl+c` → `Ctrl+Shift+C`) i odrzuca sam klawisz bez modyfikatora.
- **Auto-update bez podpisu** — `update.rs`: WinHTTP (bez dodatkowego stosu TLS)
  pobiera `latest.json` z GitHub Releases, porównuje wersje (pre-release nigdy
  nie jest nowszy od wydania), pobiera instalator, weryfikuje SHA-256 i uruchamia
  NSIS z `/P /UPDATE /R`, po czym aplikacja kończy się i wstaje z nową wersją.
- **Komendy IPC** — `lib.rs`: `load/save_capture_settings`, `apply_settings`,
  `recorder_status`, `save_clip`, `list_clips`, `open_clip`,
  `reveal_clip_in_folder`, `normalize_hotkey`, `check_for_update`,
  `install_update`; zdarzenia `recorder://status`, `clip://saved`,
  `hotkey://error`, `update://progress`.
- **UI** — nowa biblioteka klipów z miniaturami, miernik bufora, przycisk
  „Zapisz klip”, banner aktualizacji, rekorder hotkeya w Ustawieniach.
- **Build UI bez bundlera** — `apps/desktop/scripts/build.mjs` usuwa typy
  TypeScript (`node:module` `stripTypeScriptTypes`) do `dist/*.js` i przepisuje
  importy `.ts`→`.js`; Tauri podaje `.ts` jako `text/plain`, więc wcześniejszy
  `<script src="main.ts">` nie miał prawa się wykonać.
- **Wydanie** — `.github/workflows/release.yml` (tag `v*` lub ręcznie): build
  Windows, instalator NSIS, `latest.json` z SHA-256, publikacja na GitHub Releases.
- **Pomiar i pakowanie** — `tauri.conf.json`: `bundle.active: true`,
  `targets: ["nsis"]`, `withGlobalTauri: true`, CSP z
  `connect-src ipc: http://ipc.localhost`, instalacja per-user (bez UAC).

### Zmieniono
- Kontrakty współdzielone (`packages/shared/src/capture.ts`) dostają pole
  `hotkey` (+ walidacja), koder `openh264` i domyślny bitrate 12 000 kbps.
- CI buduje UI przed `cargo clippy/test/check` (makro `generate_context!`
  osadza `frontendDist`) i używa Rusta 1.94 (edycja 2024 w pluginach Tauri).

### Uwagi
- Instalator nie jest podpisany (brak certyfikatu) — SmartScreen może ostrzec.
- Bez audio, bez sprzętowych koderów (NVENC/AMF/QuickSync) i bez edytora —
  to kolejne fazy z `PLAN.md`.

## [Nie wydano] — topbar i hero w języku reszty strony

### Zmieniono
- **Topbar**: nawigacja to teraz numerowane pozycje w stylu etykiet sekcji
  (`01 Jak to działa`, `02 Funkcje`, `03 GitHub ↗`) — mono numer w limonce,
  zwykła etykieta obok, tak jak `.section-label` niżej na stronie.
- Wersja (`v0.1.0 · WINDOWS`) dostała formę pigułki z zieloną kropką — ten sam
  język co „Bufor aktywny" w makiecie aplikacji.
- Pod marką (`.header-inner::before`) jest limonkowy tick 46 × 2 px przy dolnej
  krawędzi nagłówka, a sam nagłówek ma 66 px wysokości.
- **Menu mobilne** (`<details class="header-menu">`): poniżej 980 px nawigacja
  chowa się do rozwijanego panelu z trzema numerowanymi pozycjami.
- **Hero**: status to teraz etykieta w stylu sekcji (`00 W BUDOWIE · PIERWSZA
  BETA WKRÓTCE`) zamiast pigułki — czyta się jak początek tej samej numeracji.
- Stopka hero (`.hero-note`) to rząd chipów z limonkowymi kropkami-separatorami
  zamiast jednej linii tekstu.
- W lewym dolnym rogu hero pojawia się pozioma wskazówka „PRZEWIŃ" z animowaną
  kropką (ukryta poniżej 980 px i przy `prefers-reduced-motion`).

## [Nie wydano] — romby wróciły, a za oknem w hero jest stos „klatek bufora"

### Zmieniono
- **Przyciski wracają do kształtu rombu** (oba końce zwężają się do punktu pod 45°:
  `--d = wysokość / 2`, rant 2 px o stałej grubości prostopadłej do krawędzi,
  plastry, hairline, poświata) — równoległobok odrzucony.

### Dodano
- **`HoloStage`** (`holo-stage.tsx`) — warstwa głębi za oknem podglądu w hero:
  lista klipów to najnowsza klatka, a za nią stoją poprzednie klatki z bufora
  jako trzy półprzezroczyste płyty o tej samej sylwetce (skos 45° jak zakładka),
  każda większa, ciemniejsza ibardziej rozmyta (`inset -2.4%` / `-6%` / `-10%`,
  `blur 0.4 / 1.4 / 2.6 px`, `opacity .8 / .5 / .3`), z delikatnymi liniami
  wierszy i plastrami miodu w szkle. Pod stosem miękka poświata projektora
  (`.stage-bloom`) i „linijka" z tykami bufora (`.stage-rule`).
- Warstwa siedzi pod zakładką (`z-index: 0` vs `1`), jest `aria-hidden` i nie
  przesuwa layoutu (`.hero-art` dostał `position: relative; isolation: isolate`).

## [Nie wydano] — równoległobokowe przyciski, szersza zakładka, koniec poziomego przewijania

### Zmieniono
- **Przyciski: równoległoboki zamiast rombów.** Oba końce to skos 45° w tę samą
  stronę (`--d = wysokość`), rant `--rim = 2px` o stałej grubości prostopadłej do
  każdej krawędzi (`--rim·0.586` korekty na skosie), szklane czoło z plastrami,
  hairline i poświata. Dotyczy nagłówka, hero i CTA.
- **Zakładka wokół okna w hero jest widerunkowa**: szerszy pas plastrów
  (`--pad-x: clamp(20px, 2.4vw, 30px)`, `padding: pad + 16px`) i większy skos
  (`cutMax={130}`) — rant i szkło czytają się jako płyta, nie hairline.
  Na wąskich kolumnach (<620px) skos jest ograniczany do 36px, żeby przekątna
  nie nacinała rogu okna (padding jest tam równy z każdej strony).
- Doszedł pośredni próg kompaktowania mockupu (`@container (max-width: 620px)`),
  bo szerszy pas zwęża okno: metadane klipów znów mieszczą się w jednej linii.

### Naprawiono
- **Poziome przesunięcie strony („coś się zepsuło").** `overflow-x: clip` było
  tylko na `body`, a hologramy celowo wystają za krawędź ekranu — dokument był
  szerszy od viewportu (1348 → 1429 px), więc dał się przewinąć w bok.
  Teraz `overflow-x: clip` jest też na `html` i na `main`/`.section`;
  `document.scrollWidth` == viewport na 390/820/1000/1100/1300/1348/1600 px.

## [Nie wydano] — okno wraca do swojego tła, zakładka zostaje wokół niego

### Naprawiono
- **Okno podglądu w hero znów ma własne tło i ramkę** (gradient `#0b0f09 → #070a06`,
  obramowanie 1 px, zaokrąglenie 12 px, cień) — poprzednio zdjąłem je, żeby rant
  zakładki był jedyną ramką, i wyszło „płasko". Teraz okno **siedzi w zakładce
  hologramowej**: wokół niego widać rant 3 px i szkło z plastrami (pas ~28 px na
  1300 px, ~18–20 px na mobile), a ono samo wygląda jak wcześniej.
- Toast „Klip zapisany" wisi na rogu okna jak w oryginale; `.app-main` ma
  dodatkowy padding dolny, więc toast nie zasłania metadanych ostatniego klipu.
- **Poprawiona kolejność reguł**: bloki `@container` stały przed regułami
  bazowymi `.holo-shell--fit`, więc je nadpisywały (toast wychodził 3 px za
  ramkę przy 1000 px i na mobile). Przeniesione za reguły bazowe.

## [Nie wydano] — okno w hero jako zakładka hologramowa, przyciski-kryształy

### Dodano
- **Okno podglądu w hero** (`AppMockup`) siedzi teraz w `HoloFrame` — tej samej
  zakładce hologramowej co panele w sekcji „Funkcje": rant 3 px, skos 45°,
  plastry miodu, raster i poświata. Wariant `bleed={false}` trzyma ją
  w kolumnie (nie wylewa się za krawędź ekranu), `cutMax={72}` ogranicza skos.
  Zdjęta ramka okna (`.app` bez obramowania/zaokrągleń), żeby rant zakładki był
  jedyną ramką; toast siedzi wewnątrz i lista rezerwuje pod niego pas.
- **Mockup kompaktuje się do szerokości kontenera** (container queries na
  `.hero-art`): przy węższej kolumnie zmniejsza sidebar, miniatury, typografię
  i chowa `Twój klawisz`, zamiast ucinać nazwy klipów („Ace…") — działa
  identycznie na 1000 px i na mobile.
- **`HoloButton`** (`holo-button.tsx`) — przyciski-hologramy w kształcie
  kryształu: oba końce ścięte pod 45° (to samo cięcie co logo i zakładki),
  rant 2 px o stałej grubości prostopadłej do każdej krawędzi, szklane czoło
  z plastrami miodu, hairline i poświata. Warianty `.btn-primary` (podświetlony
  kryształ) i `.btn-sm`; użyte w nagłówku, hero i CTA.

### Zmieniono
- Domyślny `HoloFrame` dostał props `bleed` i `cutMax`; `--pad-x` zakładki
  w kolumnie zmniejszony do `clamp(14px, 1.6vw, 20px)`.

## [Nie wydano] — mocniejsza, równomierna poświata

### Zmieniono
Po wyrównaniu boków poświata zrobiła się za słaba — podbite do poziomu, jaki wcześniej miała tylko dolna krawędź, ale nadal **płasko**:
- `.holo-glow`: `blur(26px)` → `blur(28px)`, `opacity .55` → `.82`, kolor `rgba(155,255,61,.36)` → `.62`
- `.holo-wall-glow`: `blur(30px)` → `blur(32px)`, `opacity .5` → `.78`, kolor `rgba(155,255,61,.34)` → `.58`
- wewnętrzne światło ramki `.holo-frame::after`: `inset 0 0 28px -4px rgba(155,255,61,.44)`
- tint `.holo-wash` `.05` → `.075`, plastry `.holo-cells` `.3` → `.4`, ściana `.holo-wall-pattern` `.4` → `.5`

## [Nie wydano] — obramówka jednakowa z każdej strony

### Naprawiono
Rant był już jednym płaskim kolorem, ale **wnętrze** robiło wrażenie, że dół jest mocniejszy:
- **Poświata (`.holo-glow`) była gradientem** (0.1 u góry → 0.7 u dołu) — teraz płaska `rgba(155,255,61,.36)`, tak samo z każdej strony. To samo dla ściany w hero.
- **Plastry (`.holo-cells`) miały maskę 0.06→0.96** (dół jasny, góra prawie niewidoczna) — teraz **jednolite `opacity: .3`**. Ściana w hero też (`.holo-wall-pattern`: płaskie `opacity: .4`).
- **Tint (`.holo-wash`)** — zamiast gradientu od 0 do 0.11 + radialnego blasku w rogu: płaskie `rgba(155,255,61,.05)`.
- **Wewnętrzne światło ramki (`.holo-frame::after`)** — zamiast `inset 0 -38px 44px` tylko od dołu: równomierne `inset 0 0 22px -6px`.
- **Usunięte warstwy „tylko dla dołu"**: takty danych (`.holo-ticks`), świetlna krawędź cięcia (`.holo-edge`) z hotspotem w rogu i jej puls (znikała też z powodu z-index nad treścią). Raster skanowania bez maski „jaśniej u dołu".

Teraz rant, poświata i tło są identyczne na każdym boku.

## [Nie wydano] — rant jak prawdziwe obramowanie

### Naprawiono
- **Rant znikał na górze i na dole przez margin collapsing**: `.holo-frame` miał `margin: 1.5px`, a `.holo-wrap` nie miał paddingu ani borderu — marginesy dziecka „uciekały" z rodzica, więc rant zostawał tylko po bokach. Teraz rant to **padding 3 px** na `.holo-wrap` (płaski kolor `rgb(163,255,74)`), a ramka siedzi w środku.
- **Rant na ukosie 45°** jest teraz równy 3 px mierzonym prostopadle (`calc(var(--cut) - 1.76px)` w układzie ramki); wcześniej był ~3× cieńszy od prostych boków.
- **Ciemna linia wewnątrz rantu** (`.holo-frame::before`, `inset 0 0 0 1px`): oddziela obramowanie od plastrów miodu (u dołu plastry są jasne i zlewałyby się z rantem).
- **Szkło ramki i ściany jest kryjące** (`rgb(6,9,5)` / `rgb(4,7,3)`), żeby płaski rant pod nim nie podbarwiał całego środka.
- Rant ściany w hero też 3 px (`rim = 3` w `holo-wall.tsx`), ten sam płaski kolor.

## [Nie wydano] — rant hologramu: jednolity kolor

### Naprawiono
- **Rant był gradientem** (od `rgba(155,255,61,.28)` u góry do pełnej limonki u dołu), dlatego u góry „znikał". Teraz to **jeden, płaski kolor** `rgb(163, 255, 74)` na całym obwodzie — panele i ściana w hero.
- **Rant na ukośnej krawędzi był cieńszy niż na prostych** (0,7 px w prostopadłej zamiast 1,5 px, bo wcinanie ramki liczyło się wzdłuż osi, nie w poprzek przekątnej). Poprawione: ramka wcina się tak, by rant miał równe 1,5 px **prostopadle** do każdej krawędzi (`cut - 0.88px` w lokalnym układzie ramki).

## [Nie wydano] — treść zawsze nad hologramem

### Naprawiono
- **`.holo-raster` i `.holo-shine` były nad treścią**: raster miał `z-index: 2`, a `.holo-content` też `2` — przy równym z-indexie wygrywa późniejszy w DOM, więc linie skanowania (`mix-blend-mode: screen`) rysowały się na tekście i diagramach. Tekst wyglądał, jakby był *za* hologramem. Teraz stack w `.holo-frame` jest jawny: `1` = plastry/mgiełka/takty, `2` = raster/skan/połysk, `3` = treść, a `.holo-edge` na `4` (leży tylko w trójkącie cięcia, treść ma tam padding).
- **`.app-scan` w mockupie** miał ten sam problem (był `absolute` bez z-indexu, a pasek i body nie były pozycjonowane) → `.app-scan` z=0, `.app-bar`/`.app-body` z=1, `.app-toast` z=2.
- **Czytelność mikro-podpisów w diagramach**: `timeline-event span`, `timeline-buffer span`, `track-name`, `crop-caption` dostały jaśniejszy kolor i delikatny cień (były `--muted` na jasnej siatce).
- **Ciemna mgiełka pod diagramem** (`.holo-content::before`, z=-1 wewnątrz kontekstu treści): plastry wygaszają się pod treścią, więc podpisy jednoznacznie leżą NA hologramie.
- Plastry przygaszone pod treścią (maska 0.9 → 0.68 opacity) — tekstura nie konkuruje z diagramem.

## [Nie wydano] — hologramowa oprawa paneli

### Dodano
- **Emisyjny rant** paneli: hairline w gradiencie od bladego szczytu do gorącej limonki u dołu (zamiast płaskiej linii).
- **Poświata (`.holo-glow`)**: statyczna, rozmyta kopia sylwetki panelu za nim (`blur(26px)` na wrapperze + `clip-path` na dziecku), więc światło rozlewa się poza trapez. Osobny, statyczny element — nie filtr na animowanym poddrzewie, więc nie przelicza się co klatkę.
- **Krawędź projektora (`.holo-edge`)**: świetlista linia dokładnie na cięciu 45° (kwadrat o boku `--cut` z gradientem `to bottom right` = jego przeciwprzekątna), z pulsem i gorącym punktem przy wejściu w panel.
- **Linie skanowania (`.holo-raster`)** + delikatne migotanie (`holo-flicker`), inne natężenie u góry i u dołu.
- **Takty danych (`.holo-ticks`)** wzdłuż dolnej krawędzi — drobny „emitowany" detal.
- **Podświetlenie od dołu** wewnątrz szkła (`.holo-frame::after`): `inset 0 -38px 44px -28px`.
- Ta sama oprawa dla **ściany w hero** (`.holo-wall-glow`, `.holo-wall-raster`).

### Wydajność
- Usunięty `backdrop-filter` z paneli i ściany (był na 4+1 elementach, a szkło i tak jest kryjące w 86%).
- Poświata jest statyczna i rozmyta raz; animacje są wyłącznie na tle (`opacity`), bez filtrów na animowanych warstwach.
- `prefers-reduced-motion` zatrzymuje też raster i puls krawędzi.

## [Nie wydano] — hologramy wychodzą zza krawędzi ekranu

### Naprawiono
- **Prosty bok przy krawędzi ekranu, skos 45° po stronie wewnętrznej**: panele nie są już docięte do kolumny `.wrap`. Każdy panel jest przypięty do boku viewportu, a jego prosty bok przechodzi **za krawędź ekranu** (`--bleed = --edge + --run`, gdzie `--edge` to odległość kolumny `.wrap` od krawędzi, a `--run` ≈ 40–96 px wychodzi poza ekran). Ekran przycina go, więc po tej stronie nie ma żadnej widocznej ramki.
- **Skos 45° „/" po stronie wewnętrznej** (tak jak cięcie plasterka w logo i ściana w hero): `side="right"` ucinany lewy górny róg (`polygon(cut 0, 100% 0, 100% 100%, 0 100%, 0 cut)`), `side="left"` ucinany prawy dolny róg (`polygon(0 0, 100% 0, 100% calc(100% - cut), calc(100% - cut) 100%, 0 100%)`) — nie lustro, tylko obrót o 180°, więc „/" jest w tę samą stronę.
- **`--holo-cut` liczone w JS** (`min(wysokość, 45% szerokości, 240 px)`), więc kąt jest zawsze prawdziwe 45° (dx = dy), a cięcie nie „zjada" całej szerokości panelu. ResizeObserver z progiem 2 px, żeby nie wpadać w pętlę (cięcie steruje też paddingiem treści).
- **Treść nie wchodzi w skos**: padding od strony cięcia to `max(pad, cut - pad)`, żeby lewy górny róg treści wypadał na przekątnej `x + y = cut` (zweryfikowane liczbowo dla obu wariantów).
- **Ściana w hero też wychodzi za ekran**: przesunięta w prawo o `--run`, szerokość `min(56vw, 820px) + --run`; JS liczy widoczną szerokość (`w - run`), więc proporcja „zakładki" się nie zmienia.
- `body { overflow-x: clip }` — bleed nie tworzy poziomego scrollbara.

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
