# Budżet wydajności i metodologia pomiarów

Zasada: **nie optymalizujemy spekulatywnie** — najpierw pomiar, potem poprawka, potem ten sam pomiar.

## Budżet (cele, do weryfikacji w Fazie 1+)

| Metryka | Cel | Punkty odniesienia |
|---|---|---|
| RAM w tle (idle + bufor 30 s) | **< 150 MB** | Medal: 100–400 MB |
| Spadek FPS w grze | **0%** (poza szumem pomiaru) | — |
| Czas start aplikacji → gotowość | < 1 s | — |
| Czas hotkey → plik klipu na dysku | < 500 ms | — |
| Rozmiar instalatora | < 15 MB | — |
| CPU w tle (bez zapisu klipu) | < 2% (1 rdzeń) | — |

## Metodologia

1. **Harness benchmarkowy** (Faza 1): syntetyczna scena + gra o znanym obciążeniu; pętla zapisuje:
   - FPS (percentile 1% low i średnia) z i bez LimeClip,
   - RSS procesu LimeClip co sekundę,
   - CPU (%), liczbę klatek opuszczonych w capture.
2. **Pomiar przed/po**: każda zmiana wydajnościowa ma w PR-ze wynik z tego samego scenariusza (3 przebiegi, mediana).
3. **Wpis w dzienniku**: `docs/OPTIMIZATION.md` — data, obserwowany koszt, kandydat na poprawkę, pomiar przed/po.
4. **Budżet jest twardy**: przekroczenie w CI/e2e blokuje merge (Faza 10).

## Znane wybory wpływające na wydajność

- Enkoder sprzętowy (NVENC/AMF/QuickSync) z fallbackiem na CPU — wykrywany automatycznie.
- Bufor w RAM (szybciej, mniej I/O) lub na dysku (mniej RAM) — wybór zależny od sprzętu/opcji.
- Zero wstrzykiwania w gry i brak renderowania scen — capture wprost z GPU.
- Release build: `lto = true`, `opt-level = "s"`, `strip = true` (mały instalator).
