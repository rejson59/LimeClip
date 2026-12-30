# Architektura LimeClip

## Przegląd

```
┌──────────────────────────────────────────────────────────┐
│  LimeClip.exe (Tauri 2)                                   │
│  ┌──────────────┐   ┌────────────────┐   ┌────────────┐   │
│  │ UI (static)  │◄─►│  Rust core     │◄─►│  Capture   │   │
│  │ apps/desktop │   │  src-tauri/src │   │  engine    │   │
│  │ /src         │   │  settings.rs   │   │  (Faza 1+) │   │
│  │              │   │  clip.rs       │   │            │   │
│  └──────────────┘   └────────────────┘   └─────┬──────┘   │
│                                                │          │
│                                    Desktop Duplication    │
│                                    NVENC / AMF / QuickSync│
│                                    ring buffer (RAM/dysk) │
└──────────────────────────────────────────────────────────┘
         │ HTTPS                          │ HTTPS
         ▼                                ▼
  ┌─────────────────┐            ┌──────────────────┐
  │ Supabase        │            │ Vercel           │
  │ Auth · Postgres │            │ limeclip.vercel  │
  │ Storage (clips) │            │ .app             │
  └─────────────────┘            └──────────────────┘
```

## Pakiety

| Ścieżka | Co zawiera |
|---|---|
| `packages/shared` | Jedno źródło prawdy dla kontraktów: `capture.ts`, `clip.ts` (typy, limity, walidacja, polityka linków). Konsumowane przez web i UI desktopu. |
| `apps/desktop/src` | Statyczny UI Tauri (HTML/CSS/TS, bez bundlera). |
| `apps/desktop/src-tauri` | Rdzeń Rust: `settings.rs`, `clip.rs` (lustrzane kontrakty + walidacja), `lib.rs` (komendy IPC). |
| `apps/web` | Next.js: landing + (od Fazy 6) oglądanie klipów. |
| `supabase/migrations` | Schemat DB, RLS, funkcja `view_clip` (smart expiry). |

## Kontrakty (płaskie, wersjonowane)

- **IPC (Tauri):** `get_default_settings`, `validate_capture_settings`, `core_version`.
  Każda komenda ma płaski obiekt wejścia i wyjścia (camelCase JSON), bez zagnieżdżonej logiki.
- **Evidence klipu (`clip.rs` / `clip.ts`):** `ClipEvidence` — co, kiedy, z jakiego źródła, jakim enkoderem, jaki trigger i pewność.
- **Limity przed alokacją:** walidowane identycznie w TS (`validateCaptureSettings`) i Rust (`settings::validate`). Rozbieżność = bug; testy po obu stronach pilnują zgodności.
- **Limit uploadu:** 2 GiB / 10 min (`CLIP_UPLOAD_MAX_BYTES`, `CLIP_UPLOAD_MAX_SECONDS`) — sprawdzany w DB (`check`), w Rust (`clip_exceeds_limits`) i w Storage.

## Smart expiry linków udostępniania

- Nowy link: ważny 14 dni (`SHARE_LINK_TTL_DAYS`).
- Każde wyświetlenie: +14 dni (`SHARE_LINK_SLIDING_DAYS`), maks. 3 przedłużenia.
- Maksymalny czas życia linku od utworzenia: 56 dni.
- Wygasły lub unieważniony link nigdy się nie przedłuża.
- Implementacja: `packages/shared/src/clip.ts` (czyste funkcje) + SQL `view_clip` (atomowo, `for update`).

## Zasady projektowe (z REA)

- Własność na granicach: rdzeń Rust jest właścicielem bufora i plików klipów; UI tylko czyta przez kontrakty.
- Limity zanim cokolwiek zostanie zaalokowane (bufor, plik, upload).
- Brak wstrzykiwania w gry: wyłącznie Desktop Duplication API.
- Każda zmiana wydajności: pomiar przed/po (patrz `PERFORMANCE.md`).
