import Image from "next/image";

const NAV_ITEMS = ["Klipy", "Edytor", "Ustawienia"] as const;

const CLIPS = [
  {
    game: "Valorant",
    title: "Ace na Ascent",
    meta: "0:30 · 18 MB · 1080p60",
    tone: "a",
  },
  {
    game: "Counter-Strike 2",
    title: "Clutch 1v3",
    meta: "0:45 · 26 MB · 1080p60",
    tone: "b",
  },
  {
    game: "Rocket League",
    title: "Gol z połowy",
    meta: "0:15 · 9 MB · 1440p60",
    tone: "c",
  },
] as const;

/** The LimeClip desktop app, drawn in HTML/CSS — sharp at any size. */
export function AppMockup() {
  return (
    <div
      className="app"
      role="img"
      aria-label="Okno aplikacji LimeClip z biblioteką klipów i aktywnym buforem"
    >
      <div className="app-scan" aria-hidden="true" />
      <div className="app-bar">
        <div className="app-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span className="app-title">LimeClip</span>
        <span className="app-rec">
          <i aria-hidden="true" />
          Bufor aktywny · 30 s
        </span>
      </div>

      <div className="app-body">
        <aside className="app-side">
          <div className="app-brand">
            <Image src="/logo.png" alt="" width={22} height={22} />
            <span>LimeClip</span>
          </div>
          <nav aria-hidden="true">
            {NAV_ITEMS.map((item, index) => (
              <span
                key={item}
                className={index === 0 ? "app-nav active" : "app-nav"}
              >
                {item}
              </span>
            ))}
          </nav>
          <span className="app-side-foot">v0.1.0</span>
        </aside>

        <div className="app-main">
          <div className="app-head">
            <strong>Biblioteka</strong>
            <span className="app-key">
              <kbd>Twój klawisz</kbd> zapisz klip
            </span>
          </div>

          <div className="app-list">
            {CLIPS.map((clip) => (
              <div className="app-clip" key={clip.title}>
                <div
                  className={`app-thumb tone-${clip.tone}`}
                  aria-hidden="true"
                >
                  <span>{clip.game}</span>
                </div>
                <div className="app-clip-text">
                  <strong>{clip.title}</strong>
                  <span>{clip.meta}</span>
                </div>
                <span className="app-clip-btn" aria-hidden="true">
                  ▸
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="app-toast" aria-hidden="true">
        <span className="app-toast-dot" />
        <div>
          <strong>Klip zapisany</strong>
          <span>Valorant · ostatnie 30 s</span>
        </div>
      </div>
    </div>
  );
}
