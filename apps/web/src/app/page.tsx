import Image from "next/image";
import { Honeycomb } from "./honeycomb";
import { AppMockup } from "./app-mockup";

const REPO_URL = "https://github.com/rejson59/LimeClip";
const DOWNLOAD_URL = `${REPO_URL}/releases/latest`;

const NUMBERS = [
  { value: "30 s", accent: "s", label: "domyślny bufor" },
  { value: "F8", accent: "F8", label: "klawisz klipu" },
  { value: "144 fps", accent: "fps", label: "górny limit nagrywania" },
  { value: "≤150 MB", accent: "MB", label: "cel zużycia RAM w tle" },
] as const;

const STEPS = [
  {
    n: "01",
    title: "Uruchamiasz LimeClip",
    text: "Bufor startuje sam i nagrywa w tle. Nie ustawiasz scen, nie wybierasz plików, nie klikasz „nagraj”.",
  },
  {
    n: "02",
    title: "Grasz jak zwykle",
    text: "Nie robisz nic specjalnego. LimeClip nie dotyka gry — przechwytuje obraz ekranu i koduje go sprzętowo.",
  },
  {
    n: "03",
    title: "Coś się dzieje? F8",
    text: "Ostatnie sekundy trafiają na dysk jako klip. Przycinasz, wysyłasz linkiem — albo zostawiasz jak jest.",
  },
] as const;

export default function Home() {
  return (
    <>
      <header className="header">
        <div className="wrap header-inner">
          <a className="brand" href="#top" aria-label="LimeClip — strona główna">
            <Image src="/logo.png" alt="" width={30} height={30} priority />
            <span>LimeClip</span>
          </a>
          <nav className="header-nav" aria-label="Główna nawigacja">
            <a href="#jak-to-dziala">Jak to działa</a>
            <a href="#funkcje">Funkcje</a>
            <a href={REPO_URL}>GitHub</a>
          </nav>
          <div className="header-cta">
            <span className="header-version">v0.1.0 · WINDOWS</span>
            <a className="btn btn-primary btn-sm" href={DOWNLOAD_URL}>
              Pobierz
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ------------------------------------------------ hero */}
        <section className="hero">
          <Honeycomb className="hero-honeycomb" />
          <div className="wrap hero-grid">
            <div>
              <span className="hero-status">
                <i aria-hidden="true" />
                w budowie · pierwsza beta wkrótce
              </span>
              <h1>
                Twój najlepszy moment <em>już się wydarzył.</em>
              </h1>
              <p className="hero-lead">
                LimeClip nagrywa rozgrywkę w tle i trzyma ostatnie 30 sekund w
                buforze. Jeden klawisz — i masz klip. Bez scen, bez ustawiania
                nagrywania, bez spadku FPS.
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href={DOWNLOAD_URL}>
                  Pobierz na Windows
                </a>
                <a className="btn" href={REPO_URL}>
                  Kod na GitHubie
                </a>
              </div>
              <p className="hero-note">
                Darmowe · bez reklam · Windows 10/11 · napisane w Rust
              </p>
            </div>
            <div>
              <AppMockup />
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ numbers */}
        <section aria-label="LimeClip w liczbach">
          <div className="wrap numbers">
            {NUMBERS.map((n) => (
              <div className="number" key={n.label}>
                <div className="number-value">
                  {n.accent === n.value ? (
                    n.value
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
              Trzy sekundy. <em>Zero konfiguracji.</em>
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
                  Nagrywa <em>cały czas.</em> Ty tylko wciskasz klawisz.
                </h3>
                <p>
                  Bufor trzyma ostatnie sekundy rozgrywki w pamięci albo na
                  dysku. Nie musisz przewidywać, kiedy wydarzy się coś dobrego —
                  w momencie akcji klip jest już gotowy.
                </p>
                <ul className="feature-specs">
                  <li>bufor 15 s – 10 min, domyślnie 30 s</li>
                  <li>RAM albo dysk — wybierasz w ustawieniach</li>
                  <li>klip zapisuje się natychmiast po F8</li>
                </ul>
              </div>
              <div className="feature-art">
                <div className="diagram">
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
                      <span>F8</span>
                    </div>
                    <div
                      className="timeline-event offset"
                      style={{ left: "84%" }}
                    >
                      <i />
                      <span>klip zapisany</span>
                    </div>
                  </div>
                </div>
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
                <div className="diagram" aria-hidden="true">
                  <div className="tracks">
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
                </div>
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
                <div className="diagram">
                  <div className="crop" aria-hidden="true">
                    <div className="crop-wide">
                      <span className="crop-caption">16:9 · źródło</span>
                      <div className="crop-tall">
                        <span>9:16</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="feature flip">
              <div className="feature-text">
                <h3>
                  Zero wpływu na grę. <em>Poważnie.</em>
                </h3>
                <p>
                  Obraz trafia wprost z GPU do enkodera sprzętowego (NVENC, AMF
                  albo QuickSync), a LimeClip nie wstrzykuje się w procesy gier.
                  To bezpieczne dla anti-cheat i neutralne dla klatek.
                </p>
                <ul className="feature-specs">
                  <li>cel: 0% spadku FPS — mierzone, nie obiecywane</li>
                  <li>cel: poniżej 150 MB RAM w tle</li>
                  <li>tylko Desktop Duplication, zero wstrzykiwania</li>
                </ul>
              </div>
              <div className="feature-art">
                <div className="diagram" aria-hidden="true">
                  <div className="tracks">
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
                      <span className="track-name">Overhead</span>
                      <span className="track-bars" />
                      <span className="track-state">~0 FPS</span>
                    </div>
                  </div>
                </div>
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
              Zainstaluj. Zagraj. <em>Wciśnij F8.</em>
            </h2>
            <div className="cta-row">
              <a className="btn btn-primary" href={DOWNLOAD_URL}>
                Pobierz LimeClip
              </a>
              <a className="btn" href={REPO_URL}>
                Zobacz, jak powstaje
              </a>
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
    </>
  );
}
