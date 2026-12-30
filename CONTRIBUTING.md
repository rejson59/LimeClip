# Współpraca przy LimeClip

Dzięki, że pomagasz ulepszać LimeClip! 💚

## Co możesz robić

- **Zgłaszać pomysły i błędy** — otwieraj issues (problemy) i dyskusje.
- **Przesyłać poprawki i ulepszenia** — pull requesty z kodem, tłumaczeniami, dokumentacją, grafiką.
- **Używać i testować** — instaluj aplikację, testuj na swoim sprzęcie, pisz o wynikach.

## Czego nie możesz robić

Licencja (`LICENSE`) jest **source-available**, nie open source. Bez pisemnej zgody właściciela projektu NIE wolno:

- kopiować kodu (ani jego istotnej części) do własnych projektów,
- używać kodu we własnych lub innych projektach, produktach czy usługach,
- rozpowszechniać, sprzedawać, sublicencjonować ani tworzyć dzieł pochodnych poza udziałem w samym projekcie LimeClip.

## Jak przesyłać poprawki

1. Zrób forka (widełki) repozytorium.
2. Pracuj na osobnym branchu (gałęzi) z opisową nazwą, np. `fix/buffer-rollover`.
3. Commity i PR-y pisz zwięźle — co i dlaczego zmieniasz.
4. Przed zgłoszeniem PR-a uruchom lokalne sprawdzenia:

   ```bash
   npm run typecheck   # typy TypeScript (cały monorepo)
   npm run test        # testy jednostkowe
   ```

   CI (GitHub Actions) uruchomi się przy pushu na branch/PR.

5. W PR-ze opisz: **co** zmieniasz, **dlaczego**, jak to **zmierzyłeś** (jeśli to zmiana wydajności).

## Zasady techniczne

- **Zmierzone, nie zgadywane** — zmiany wydajności popieraj pomiarem przed/po (budżet: < 150 MB RAM, 0% spadku FPS).
- **Najpierw limity** — rozmiary i czasy walidujemy przed alokacją/zapisem.
- **Płaskie kontrakty** — IPC i API projektujemy jako proste, wersjonowane schematy.
- **Zero wstrzykiwania w gry** — LimeClip wyłącznie przechwytuje obraz ekranu (Desktop Duplication), nie dotyka procesów gier.

## Pochodzenie kodu

Zobacz `LICENSE`. Przesyłając PR akceptujesz zasady tam opisane.
