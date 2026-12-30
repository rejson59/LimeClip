import {
  defaultCaptureSettings,
  validateCaptureSettings,
  type CaptureSettings,
} from "./vendor/shared/capture.ts";

const THEME_KEY = "limeclip.theme";

function applyTheme(theme: string): void {
  document.body.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage unavailable — ignore */
  }
}

function initTheme(): void {
  let theme = "dark";
  try {
    theme = localStorage.getItem(THEME_KEY) ?? "dark";
  } catch {
    /* ignore */
  }
  document.body.dataset.theme = theme;

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    applyTheme(document.body.dataset.theme === "dark" ? "light" : "dark");
  });
}

const VIEW_TITLES: Record<string, string> = {
  home: "Klipy",
  editor: "Edytor",
  settings: "Ustawienia",
};

function initNav(): void {
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".nav-item"),
  );
  const title = document.getElementById("view-title");

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const view = button.dataset.view ?? "home";
      for (const other of buttons) {
        other.classList.toggle("active", other === button);
      }
      for (const section of document.querySelectorAll<HTMLElement>(".view")) {
        section.hidden = section.id !== `view-${view}`;
      }
      if (title) title.textContent = VIEW_TITLES[view] ?? "LimeClip";
    });
  }
}

function initSettings(): void {
  const form = document.getElementById("settings-form") as HTMLFormElement | null;
  if (!form) return;
  const error = document.getElementById("settings-error");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const settings: CaptureSettings = defaultCaptureSettings({
      kind: "monitor",
      id: "primary",
      label: "Monitor główny",
    });
    settings.bufferSeconds = Number(data.get("bufferSeconds"));
    settings.clipSeconds = Number(data.get("clipSeconds"));
    settings.fps = Number(data.get("fps"));
    settings.bitrateKbps = Number(data.get("bitrateKbps"));
    settings.bufferStorage = data.get("bufferStorage") === "disk" ? "disk" : "ram";
    settings.alwaysRecord = data.get("alwaysRecord") === "on";

    const result = validateCaptureSettings(settings);
    if (error) {
      error.textContent = result.ok ? "" : result.errors.join(" · ");
    }
    if (result.ok) {
      form.dataset.valid = "true";
    }
  });
}

initTheme();
initNav();
initSettings();
