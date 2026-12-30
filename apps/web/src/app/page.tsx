import Image from "next/image";
import { Honeycomb } from "./honeycomb";

const DOWNLOAD_URL =
  "https://github.com/rejson59/LimeClip/releases/latest";
const REPO_URL = "https://github.com/rejson59/LimeClip";

const FEATURES = [
  {
    icon: "⏪",
    title: "Zawsze włączony retro-bufor",
    text: "Nagrywa w tle od 15 sekund do 10 minut rozgrywki. Nie musisz nic przewidywać — moment już jest zapisany, zanim wciśniesz klawisz.",
  },
  {
    icon: "🔑",
    title: "Jeden klawisz, gotowy klip",
    text: "F8 (lub Twój własny klawisz) zapisuje ostatnie sekundy w mgnieniu oka. Działa w każdej grze i na pulpicie.",
  },
  {
    icon: "⚡",
    title: "Zero spadku FPS",
    text: "Desktop Duplication + enkoder sprzętowy (NVENC / AMF / QuickSync) z automatycznym wykrywaniem. Bez wstrzykiwania w gry — bezpiecznie dla anti-cheat.",
  },
  {
    icon: "🎚️",
    title: "Osobne ścieżki audio",
    text: "Gra, mikrofon i Discord nagrywane osobno. Wyciszysz mikrofon w konkretnym klipie bez nagrywania od nowa.",
  },
  {
    icon: "🎬",
    title: "Edytor: prosty i rozbudowany",
    text: "Od trywialnego przycięcia po slow-mo, napisy, crop 9:16 i montaż — wszystko bez tutoriala, w kilku kliknięciach.",
  },
  {
    icon: "🔗",
    title: "Link, który działa wszędzie",
    text: "Każdy klip dostaje link z embedem do Discorda, TikToka i X. Krótkie linki odnawiają się same, dopóki ktoś je ogląda.",
  },
  {
    icon: "🤖",
    title: "Auto-clip i AI",
    text: "Kille, ace'y, clutchy i wygrane zapisują się same w ulubionych grach. AI podpowiada najlepsze momenty, a „lime that!” nagra klip głosem.",
  },
  {
    icon: "👥",
    title: "Feed znajomych",
    text: "Obserwuj znajomych, oglądaj ich klipy i zobacz „clips you're in” — momenty z gier, w których sam brałeś udział.",
  },
  {
    icon: "🪶",
    title: "Lekki jak piórko",
    text: "Naprawdę niski pobór RAM i CPU, inteligentna konfiguracja pod Twój sprzęt. Domyślnie zawsze nagrywa — chyba że wyłączysz.",
  },
];

const STATS = [
  { value: "< 150 MB", label: "RAM w tle (cel)" },
  { value: "0%", label: "spadku FPS w grze" },
  { value: "F8", label: "domyślny klawisz klipu" },
  { value: "15 s – 10 min", label: "długość bufora" },
];

export default function Home() {
  return (
    <>
      <header className="nav">
        <div className="wrap nav-inner">
          <a className="brand" href="#top" aria-label="LimeClip — strona główna">
            <Image
              src="/logo.png"
              alt=""
              width={34}
              height={34}
              priority
            />
            <span>LimeClip</span>
          </a>
          <nav className="nav-links" aria-label="Główna nawigacja">
            <a href="#funkcje">Funkcje</a>
            <a href="#jak-to-dziala">Jak to działa</a>
            <a href={REPO_URL}>GitHub</a>
          </nav>
          <div className="nav-cta">
            <a className="btn btn-primary btn-sm" href={DOWNLOAD_URL}>
              Pobierz
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <Honeycomb className="honeycomb" />
          <div className="wrap hero-grid">
            <div>
              <span className="eyebrow">● w budowie · Windows</span>
              <h1>
                Clip your best plays, <span className="accent">lime that!</span>
              </h1>
              <p className="lead">
                LimeClip nagrywa Twoją rozgrywkę w tle i zapisuje najlepsze
                momenty jednym klawiszem. Szybszy, lżejszy i z większą liczbą
                funkcji niż medal.tv — bo napisany w Rust.
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href={DOWNLOAD_URL}>
                  ↓ Pobierz na Windows
                </a>
                <a className="btn" href={REPO_URL}>
                  Zobacz na GitHubie
                </a>
              </div>
              <p className="hero-note">
                Darmowe · bez reklam · wkrótce pierwsza wersja beta
              </p>
            </div>
            <div className="hero-art">
              <Image
                className="hero-logo"
                src="/logo.png"
                alt="Logo LimeClip — plasterek limonki"
                width={430}
                height={430}
                priority
              />
            </div>
          </div>
        </section>

        <section className="section" id="funkcje">
          <div className="wrap">
            <div className="section-head">
              <p className="kicker">Wszystko, co ma medal.tv — i więcej</p>
              <h2>Zaprojektowany, żeby być szybszy i lżejszy</h2>
              <p>
                Każda funkcja powstaje z myślą o zerowym wpływie na grę i
                maksymalnej prostocie obsługi.
              </p>
            </div>
            <div className="cards">
              {FEATURES.map((f) => (
                <article className="card" key={f.title}>
                  <div className="card-icon" aria-hidden="true">
                    {f.icon}
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="jak-to-dziala">
          <div className="wrap">
            <div className="section-head">
              <p className="kicker">Jak to działa</p>
              <h2>Trzy sekundy do klipu</h2>
            </div>
            <div className="demo">
              <div>
                <div className="keycap">
                  F8
                  <small>clip it</small>
                </div>
              </div>
              <p>
                <strong>1.</strong> Uruchamiasz LimeClip — bufor już nagrywa.{" "}
                <strong>2.</strong> Grasz jak zwykle, a LimeClip siedzi cicho w
                tle. <strong>3.</strong> Coś się dzieje? Wciskasz{" "}
                <strong>F8</strong> — ostatnie sekundy lądują jako klip, gotowy
                do przycięcia i wysłania linkiem.
              </p>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="stats">
              {STATS.map((s) => (
                <div className="stat" key={s.label}>
                  <div className="stat-value">{s.value}</div>
                  <div className="stat-label">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="cta-band">
              <h2>Twoje najlepsze akcje już się dzieją.</h2>
              <p>
                Niech LimeClip je zapisze. Pobierz aplikację i miej każdy klip
                pod jednym klawiszem.
              </p>
              <a className="btn btn-primary" href={DOWNLOAD_URL}>
                ↓ Pobierz LimeClip
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer>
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
