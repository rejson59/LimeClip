import {
  defaultCaptureSettings,
  validateCaptureSettings,
  type CaptureSettings,
  type SettingsValidation,
} from "./vendor/shared/capture.ts";
import { core, hasCore, type RecorderStatus, type SavedClip, type UpdateStatus } from "./core.ts";
import { ClipsView } from "./ui/clips-view.ts";
import { formatBytes, storage } from "./ui/format.ts";
import { attachHotkeyInput } from "./ui/hotkey-input.ts";

const THEME_KEY = "limeclip.theme";

function applyTheme(theme: string): void {
  document.body.dataset.theme = theme;
  storage.set(THEME_KEY, theme);
}

function initTheme(): void {
  document.body.dataset.theme = storage.get(THEME_KEY) ?? "dark";
  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    applyTheme(document.body.dataset.theme === "dark" ? "light" : "dark");
  });
}

const VIEW_TITLES: Record<string, string> = {
  home: "Klipy",
  editor: "Edytor",
  settings: "Ustawienia",
};

/** Switches to a view and updates the sidebar/topbar. */
function showView(view: string): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".nav-item"));
  for (const button of buttons) {
    button.classList.toggle("active", button.dataset.view === view);
  }
  for (const section of document.querySelectorAll<HTMLElement>(".view")) {
    section.hidden = section.id !== `view-${view}`;
  }
  const title = document.getElementById("view-title");
  if (title) title.textContent = VIEW_TITLES[view] ?? "LimeClip";
}

function initNav(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>(".nav-item")) {
    button.addEventListener("click", () => showView(button.dataset.view ?? "home"));
  }
}

/* ------------------------------------------------------------------ */
/* settings form                                                       */
/* ------------------------------------------------------------------ */

interface SettingsForm {
  form: HTMLFormElement;
  bufferSeconds: HTMLInputElement;
  clipSeconds: HTMLInputElement;
  fps: HTMLInputElement;
  bitrateKbps: HTMLInputElement;
  hotkey: HTMLInputElement;
  bufferStorage: HTMLSelectElement;
  alwaysRecord: HTMLInputElement;
  error: HTMLElement;
  status: HTMLElement;
}

function findForm(): SettingsForm | null {
  const form = document.getElementById("settings-form") as HTMLFormElement | null;
  if (!form) return null;
  const input = (id: string) => document.getElementById(id) as HTMLInputElement;
  const error = document.getElementById("settings-error");
  const status = document.getElementById("settings-status");
  if (!error || !status) return null;
  return {
    form,
    bufferSeconds: input("bufferSeconds"),
    clipSeconds: input("clipSeconds"),
    fps: input("fps"),
    bitrateKbps: input("bitrateKbps"),
    hotkey: input("hotkey"),
    bufferStorage: input("bufferStorage") as unknown as HTMLSelectElement,
    alwaysRecord: input("alwaysRecord"),
    error,
    status,
  };
}

function settingsFromForm(fields: SettingsForm, base: CaptureSettings): CaptureSettings {
  const next: CaptureSettings = {
    ...base,
    bufferSeconds: Number(fields.bufferSeconds.value),
    clipSeconds: Number(fields.clipSeconds.value),
    fps: Number(fields.fps.value),
    bitrateKbps: Number(fields.bitrateKbps.value),
    hotkey: fields.hotkey.value.trim(),
    bufferStorage: fields.bufferStorage.value === "disk" ? "disk" : "ram",
    alwaysRecord: fields.alwaysRecord.checked,
  };
  return next;
}

function fillForm(fields: SettingsForm, settings: CaptureSettings): void {
  fields.bufferSeconds.value = String(settings.bufferSeconds);
  fields.clipSeconds.value = String(settings.clipSeconds);
  fields.fps.value = String(settings.fps);
  fields.bitrateKbps.value = String(settings.bitrateKbps);
  fields.hotkey.value = settings.hotkey;
  fields.bufferStorage.value = settings.bufferStorage;
  fields.alwaysRecord.checked = settings.alwaysRecord;
}

/* ------------------------------------------------------------------ */
/* app                                                                 */
/* ------------------------------------------------------------------ */

async function boot(): Promise<void> {
  initTheme();
  initNav();

  const fields = findForm();
  const clips = new ClipsView({
    onOpen: (path) => void core.openClip(path).catch((e) => toast(String(e))),
    onReveal: (path) => void core.revealClip(path).catch((e) => toast(String(e))),
  });

  let settings: CaptureSettings = defaultCaptureSettings({
    kind: "monitor",
    id: "primary",
    label: "Monitor główny",
  });

  const toast = (message: string): void => {
    const element = document.getElementById("toast");
    if (!element) return;
    element.textContent = message;
    element.dataset.visible = "true";
    window.setTimeout(() => delete element.dataset.visible, 3200);
  };

  try {
    settings = await core.loadSettings();
  } catch (error) {
    console.warn("could not load settings", error);
  }

  if (fields) {
    fillForm(fields, settings);

    attachHotkeyInput(fields.hotkey, async (combo) => {
      const normalized = await core.normalizeHotkey(combo).catch(() => combo);
      if (!normalized) {
        fields.error.textContent = "Ten klawisz wymaga modyfikatora (Ctrl, Shift, Alt lub Super).";
        return null;
      }
      fields.error.textContent = "";
      return normalized;
    });

    fields.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const next = settingsFromForm(fields, settings);
      // Validate locally first so obvious mistakes never hit the core.
      const local: SettingsValidation = validateCaptureSettings(next);
      if (!local.ok) {
        fields.error.textContent = local.errors.join(" · ");
        fields.status.textContent = "";
        return;
      }
      void (async () => {
        try {
          const serverResult = await core.saveSettings(next);
          if (!serverResult.ok) {
            fields.error.textContent = serverResult.errors.join(" · ");
            return;
          }
          settings = next;
          fields.error.textContent = "";
          await core.apply(next);
          fields.status.textContent = "Zapisano — bufor działa z nowymi ustawieniami.";
        } catch (error) {
          fields.error.textContent = String(error);
        }
      })();
    });
  }

  // Recorder status + event stream.
  const applyStatus = (status: RecorderStatus): void => {
    const dot = document.getElementById("rec-status-dot");
    const label = document.getElementById("rec-status");
    if (dot) dot.dataset.running = status.running ? "true" : "false";
    if (label) {
      label.textContent = status.running
        ? `Nagrywanie ${status.width}×${status.height} · ${status.fps} fps`
        : "Bufor zatrzymany";
    }
    clips.setBuffer(status.bufferedMs, settings.bufferSeconds * 1000, status.running);
    const pct = document.getElementById("buffer-pct");
    if (pct) {
      const ratio =
        settings.bufferSeconds > 0
          ? Math.min(100, Math.round((status.bufferedMs / (settings.bufferSeconds * 1000)) * 100))
          : 0;
      pct.textContent = status.running ? `${ratio}%` : "";
    }
    if (status.lastError) toast(status.lastError);
  };

  try {
    applyStatus(await core.status());
  } catch {
    /* status is best-effort at boot */
  }

  await core.on<RecorderStatus>("recorder://status", applyStatus);
  await core.on<SavedClip>("clip://saved", (saved) => {
    toast(`Zapisano klip: ${saved.fileName}`);
    void refreshClips();
  });
  await core.on<string>("hotkey://error", (message) => toast(message));

  const refreshClips = async (): Promise<void> => {
    try {
      clips.render(await core.listClips());
    } catch (error) {
      console.warn("could not list clips", error);
    }
  };

  await refreshClips();

  // Poll the buffer meter a couple of times a second (cheap IPC).
  window.setInterval(() => {
    void core
      .status()
      .then(applyStatus)
      .catch(() => undefined);
  }, 500);

  // Manual save button (also reachable without the global hotkey).
  document.getElementById("save-clip")?.addEventListener("click", () => {
    void core
      .saveClip()
      .then((saved) => {
        toast(`Zapisano klip: ${saved.fileName}`);
        return refreshClips();
      })
      .catch((error) => toast(String(error)));
  });

  document.getElementById("stop-recording")?.addEventListener("click", () => {
    void core
      .stop()
      .then(applyStatus)
      .catch((error) => toast(String(error)));
  });

  await initUpdater(toast);
}

async function initUpdater(toast: (message: string) => void): Promise<void> {
  const banner = document.getElementById("update-banner");
  if (!banner) return;

  let status: UpdateStatus;
  try {
    status = await core.checkUpdate();
  } catch {
    return;
  }
  if (!status.available || !status.url || !status.sha256) return;

  const text = banner.querySelector<HTMLElement>("#update-text");
  if (text) {
    text.textContent = `Dostępna wersja ${status.latestVersion} (masz ${status.currentVersion}).`;
  }
  banner.hidden = false;

  const confirmButton = banner.querySelector<HTMLButtonElement>("#update-install");
  const dismissButton = banner.querySelector<HTMLButtonElement>("#update-dismiss");
  dismissButton?.addEventListener("click", () => {
    banner.hidden = true;
  });
  confirmButton?.addEventListener("click", () => {
    if (!status.url || !status.sha256) return;
    confirmButton.disabled = true;
    confirmButton.textContent = "Pobieranie…";
    void core.on<{ downloaded: number }>("update://progress", (progress) => {
      confirmButton.textContent = `Pobieranie… ${formatBytes(progress.downloaded)}`;
    });
    void core.installUpdate(status.url, status.sha256, status.latestVersion).catch((error) => {
      confirmButton.disabled = false;
      confirmButton.textContent = "Zainstaluj i uruchom ponownie";
      toast(String(error));
    });
  });
}

if (!hasCore()) {
  document.documentElement.dataset.mode = "preview";
}

void boot();
