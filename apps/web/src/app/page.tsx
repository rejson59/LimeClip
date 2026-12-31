import Image from "next/image";
import type { CSSProperties } from "react";
import { HONEY_TILE_URI } from "./honeycomb";
import { AppMockup } from "./app-mockup";
import { HologramWall } from "./holo-wall";
import { HoloFrame } from "./holo-frame";
import { HoloStage } from "./holo-stage";
import { HoloButton } from "./holo-button";

const HOLO_VARS = { "--holo-honey": HONEY_TILE_URI } as CSSProperties;

const REPO_URL = "https://github.com/rejson59/LimeClip";
const DOWNLOAD_URL = `${REPO_URL}/releases/latest`;

const NAV = [
  { href: "#jak-to-dziala", n: "01", label: "Jak to działa" },
  { href: "#funkcje", n: "02", label: "Funkcje" },
  { href: REPO_URL, n: "03", label: "GitHub", ext: true },
] as const;

const NUMBERS = [
  { value: "30 s", accent: "s", label: "domyślny bufor — zmienisz, jak chcesz" },
  { value: "<100 MB", accent: "MB", label: "cel zużycia RAM w tle" },
  { value: "144 fps", accent: "fps", label: "górny limit nagrywania" },
  { value: "100%", accent: "100%", label: "kontroli: klawisz, źródło, jakość" },
] as const;

const STEPS = [
  {
    n: "01",
    title: "Ustawiasz raz — po swojemu",
    text: "Klawisz, źródło, jakość, ścieżki audio, miejsce zapisu. Wszystko konfigurowalne i nic nie jest narzucone.",
  },
  {
    n: "02",
    title: "LimeClip włącza się sam",
    text: "Razem z systemem albo z grą. Bufor startuje bez pytania i nagrywa w tle — nie musisz pamiętać o żadnym przycisku.",
  },
  {
    n: "03",
    title: "Coś się dzieje? Twój klawisz",
    text: "Wciskasz to, co sobie ustawiłeś. Ostatnie sekundy lądują jako klip gotowy do przycięcia i wysłania linkiem.",
  },
] as const;

export default function Home() {
  return (
    <div style={HOLO_VARS}>
      <header className="header">
        <div className="wrap header-inner">
          <a className="brand" href="#top" aria-label="LimeClip — strona główna">
            <Image src="/logo.png" alt="" width={30} height={30} priority />
            <span>LimeClip</span>
          </a>
          <nav className="header-nav" aria-label="Główna nawigacja">
            {NAV.map((item) => (
              <a key={item.label} href={item.href}>
                <i aria-hidden="true">{item.n}</i>
                {item.label}
                {"ext" in item && item.ext ? (
                  <span className="nav-ext" aria-hidden="true">
                    ↗
                  </span>
                ) : null}
              </a>
            ))}
          </nav>
          <div className="header-cta">
            <span className="header-version">
              <i aria-hidden="true" />
              v0.1.0 · WINDOWS
            </span>
            <HoloButton href={DOWNLOAD_URL} primary small>
              Pobierz
            </HoloButton>
          </div>
          <details className="header-menu">
            <summary aria-label="Otwórz menu">Menu</summary>
            <nav aria-label="Menu mobilne">
              {NAV.map((item) => (
                <a key={item.label} href={item.href}>
                  <i aria-hidden="true">{item.n}</i>
                  {item.label}
                  {"ext" in item && item.ext ? (
                    <span className="nav-ext" aria-hidden="true">
                      ↗
                    </span>
                  ) : null}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </header>

      <main id="top">
        {/* ------------------------------------------------ hero */}
        <section className="hero">
          <HologramWall />
          <div className="hero-scan" aria-hidden="true" />
          <div className="wrap hero-grid">
            <div>
              <span className="hero-status">
                <i aria-hidden="true" />
                <b>00</b>
                w budowie · pierwsza beta wkrótce
              </span>
              <h1>
                Nie musisz zgadywać, <em>kiedy wydarzy się Twój najlepszy moment.</em>
              </h1>
              <p className="hero-lead">
                LimeClip nagrywa rozgrywkę w tle i trzyma ostatnie sekundy w
                buforze. Ustawiasz wszystko raz — własny klawisz, źródło,
                jakość — a LimeClip sam startuje, kiedy chcesz i czego
                potrzebujesz. Klip jest gotowy, zanim zdążysz pomyśleć „szkoda,
                że tego nie nagrałem”.
              </p>
              <div className="hero-actions">
                <HoloButton href={DOWNLOAD_URL} primary>
                  Pobierz na Windows
                </HoloButton>
                <HoloButton href={REPO_URL}>Kod na GitHubie</HoloButton>
              </div>
              <p className="hero-note">
                <span>Darmowe</span>
                <span>bez reklam</span>
                <span>Windows 10/11</span>
                <span>napisane w Rust</span>
                <span>Twój klawisz, Twoje zasady</span>
              </p>
            </div>
            <div className="hero-art">
              <HoloStage />
              <HoloFrame side="right" bleed={false} cutMax={130}>
                <AppMockup />
              </HoloFrame>
            </div>
          </div>
          <a className="hero-scroll" href="#jak-to-dziala">
            <span>przewiń</span>
            <i aria-hidden="true" />
          </a>
        </section>

        {/* ------------------------------------------------ numbers */}
        <section aria-label="LimeClip w liczbach">
          <div className="wrap numbers">
            {NUMBERS.map((n) => (
              <div className="number" key={n.label}>
                <div className="number-value">
                  {n.accent === n.value ? (
                    <>
                      <em>{n.value}</em>
                    </>
                  ) : (
                    <>
                      {n.value.replace(n.accent, "")}
                      <em>{n.accent}</em>
                    </>
                  )}
                </div>
                <div className="number-label">{n.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------ how it works */}
        <section className="section" id="jak-to-dziala">
          <div className="wrap">
            <div className="section-label">
              <b>01</b> Jak to działa
            </div>
            <h2>
              Raz ustawiasz. <em>Potem to po prostu działa.</em>
            </h2>
            <div className="steps">
              {STEPS.map((s) => (
                <article className="step" key={s.n}>
                  <span className="step-num">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ features */}
        <section className="section" id="funkcje">
          <div className="wrap">
            <div className="section-label">
              <b>02</b> Funkcje
            </div>
            <h2>
              Wszystko, co ma medal.tv — <em>i trochę więcej.</em>
            </h2>

            <div className="feature">
              <div className="feature-text">
                <h3>
                  Nagrywa <em>cały czas.</em> Ty tylko wciskasz swój klawisz.
                </h3>
                <p>
                  Bufor trzyma ostatnie sekundy rozgrywki w pamięci albo na
                  dysku. Nie musisz przewidywać, kiedy wydarzy się coś dobrego —
                  w momencie akcji klip jest już gotowy.
                </p>
                <ul className="feature-specs">
                  <li>bufor 15 s – 10 min, domyślnie 30 s</li>
                  <li>RAM albo dysk — wybierasz w ustawieniach</li>
                  <li>klip zapisuje się natychmiast po wciśnięciu Twojego klawisza</li>
                </ul>
              </div>
              <div className="feature-art">
                <HoloFrame side="right">
                  <div className="timeline" aria-hidden="true">
                    <div className="timeline-rule" />
                    <div className="timeline-buffer">
                      <span>bufor · 30 s</span>
                    </div>
                    <div className="timeline-event" style={{ left: "47%" }}>
                      <i />
                      <span>kill</span>
                    </div>
                    <div
                      className="timeline-event offset"
                      style={{ left: "68%" }}
                    >
                      <i />
                      <span>Twój klawisz</span>
                    </div>
                    <div
                      className="timeline-event offset end"
                      style={{ left: "86%" }}
                    >
                      <i />
                      <span>klip zapisany</span>
                    </div>
                  </div>
                </HoloFrame>
              </div>
            </div>

            <div className="feature flip">
              <div className="feature-text">
                <h3>
                  Gra, mikrofon i Discord na <em>osobnych ścieżkach.</em>
                </h3>
                <p>
                  Każda ścieżka nagrywa się niezależnie. Po fakcie wyciszysz
                  mikrofon albo rozmowę w jednym klipie — bez nagrywania
                  wszystkiego od nowa.
                </p>
                <ul className="feature-specs">
                  <li>trzy niezależne ścieżki audio</li>
                  <li>wyciszanie i miksowanie per klip</li>
                  <li>ustawienia głośności dla każdej ścieżki</li>
                </ul>
              </div>
              <div className="feature-art">
                <HoloFrame side="left">
                  <div className="tracks" aria-hidden="true">
                    <div className="track t-game">
                      <span className="track-name">Gra</span>
                      <span className="track-bars" />
                      <span className="track-state">on</span>
                    </div>
                    <div className="track t-mic muted">
                      <span className="track-name">Mikrofon</span>
                      <span className="track-bars" />
                      <span className="track-state">muted</span>
                    </div>
                    <div className="track t-chat">
                      <span className="track-name">Discord</span>
                      <span className="track-bars" />
                      <span className="track-state">on</span>
                    </div>
                  </div>
                </HoloFrame>
              </div>
            </div>

            <div className="feature">
              <div className="feature-text">
                <h3>
                  Edytor, w którym <em>nie ma czego szukać.</em>
                </h3>
                <p>
                  Przycięcie i wysłanie klipu zajmuje kilka kliknięć. Kiedy
                  chcesz więcej — slow-mo, napisy, muzyka, montaż i kadr 9:16
                  pod TikToka są o jeden zakładkę dalej.
                </p>
                <ul className="feature-specs">
                  <li>trim i eksport MP4 bez watermarku</li>
                  <li>kadr 9:16 / 1:1 / 16:9 jednym kliknięciem</li>
                  <li>link do klipu z embedem do Discorda</li>
                </ul>
              </div>
              <div className="feature-art">
                <HoloFrame side="right">
                  <div className="crop" aria-hidden="true">
                    <div className="crop-wide">
                      <span className="crop-caption">16:9 · źródło</span>
                      <div className="crop-tall">
                        <span>9:16</span>
                      </div>
                    </div>
                  </div>
                </HoloFrame>
              </div>
            </div>

            <div className="feature flip">
              <div className="feature-text">
                <h3>
                  Lżejszy niż myślisz. <em>Naprawdę.</em>
                </h3>
                <p>
                  Obraz trafia wprost z GPU do enkodera sprzętowego (NVENC, AMF
                  albo QuickSync), a LimeClip siedzi cicho w tle. Celujemy w
                  zużycie niższe niż medal.tv — i mierzymy to, zamiast
                  obiecywać.
                </p>
                <ul className="feature-specs">
                  <li>cel: poniżej 100 MB RAM w tle (medal.tv: 100–400 MB)</li>
                  <li>cel: 0% spadku FPS — mierzone, nie obiecywane</li>
                  <li>przechwytywanie obrazu ekranu, bez dotykania procesów gier</li>
                </ul>
              </div>
              <div className="feature-art">
                <HoloFrame side="left">
                  <div className="tracks" aria-hidden="true">
                    <div className="track t-game">
                      <span className="track-name">GPU →</span>
                      <span className="track-bars" />
                      <span className="track-state">NVENC</span>
                    </div>
                    <div className="track t-chat">
                      <span className="track-name">Fallback</span>
                      <span className="track-bars" />
                      <span className="track-state">x264</span>
                    </div>
                    <div className="track t-mic muted">
                      <span className="track-name">RAM</span>
                      <span className="track-bars" />
                      <span className="track-state">&lt;100 MB</span>
                    </div>
                  </div>
                </HoloFrame>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ statement */}
        <section className="statement">
          <div className="wrap">
            <p>
              Świetne zagrania nie czekają, aż włączysz nagrywanie.{" "}
              <em>LimeClip już je ma.</em>
            </p>
            <span className="mono">
              auto-clip · AI highlighty · „lime that!” · feed znajomych — w
              kolejnych fazach
            </span>
          </div>
        </section>

        {/* ------------------------------------------------ cta */}
        <section className="cta">
          <div className="wrap">
            <h2>
              Zainstaluj. Ustaw raz. <em>Wciśnij swój klawisz.</em>
            </h2>
            <div className="cta-row">
              <HoloButton href={DOWNLOAD_URL} primary>
                Pobierz LimeClip
              </HoloButton>
              <HoloButton href={REPO_URL}>Zobacz, jak powstaje</HoloButton>
            </div>
            <p className="cta-note">
              Pierwsza beta pojawi się w GitHub Releases — obserwuj repozytorium.
            </p>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <span>© 2026 LimeClip · made with 💚 and Rust</span>
          <span>
            <a href={REPO_URL}>GitHub</a> · <a href="#funkcje">Funkcje</a> ·{" "}
            <a href={`${REPO_URL}/blob/main/LICENSE`}>Licencja</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
