/** Renders the clip library (empty state, clip cards, live buffer meter). */

import type { SavedClipMeta } from "../core.ts";
import { formatBytes, formatRelative } from "./format.ts";

export interface ClipsViewHandlers {
  onOpen(path: string): void;
  onReveal(path: string): void;
}

export class ClipsView {
  private readonly handlers: ClipsViewHandlers;
  private readonly grid: HTMLElement | null;
  private readonly empty: HTMLElement | null;
  private readonly meter: HTMLElement | null;
  private readonly meterFill: HTMLElement | null;
  private readonly bufferTitle: HTMLElement | null;

  constructor(handlers: ClipsViewHandlers) {
    this.handlers = handlers;
    this.grid = document.getElementById("clips-grid");
    this.empty = document.getElementById("clips-empty");
    this.meter = document.getElementById("buffer-meter");
    this.meterFill = document.getElementById("buffer-meter-fill");
    this.bufferTitle = document.getElementById("buffer-title");
  }

  render(clips: SavedClipMeta[]): void {
    if (!this.grid || !this.empty) return;
    if (clips.length === 0) {
      this.grid.hidden = true;
      this.empty.hidden = false;
      return;
    }
    this.empty.hidden = true;
    this.grid.hidden = false;
    this.grid.replaceChildren(...clips.map((clip) => this.card(clip)));
  }

  private card(clip: SavedClipMeta): HTMLElement {
    const card = document.createElement("article");
    card.className = "clip-card";

    const thumb = document.createElement("div");
    thumb.className = "clip-thumb";
    if (clip.thumbnail) {
      const img = document.createElement("img");
      img.src = clip.thumbnail;
      img.alt = "";
      thumb.appendChild(img);
    } else {
      const placeholder = document.createElement("span");
      placeholder.textContent = "▶";
      thumb.appendChild(placeholder);
    }
    card.appendChild(thumb);

    const meta = document.createElement("div");
    meta.className = "clip-meta";

    const name = document.createElement("strong");
    name.textContent = clip.fileName.replace(/\.mp4$/, "");
    meta.appendChild(name);

    const sub = document.createElement("span");
    const when = formatRelative(clip.modifiedMs);
    sub.textContent = when
      ? `${formatBytes(clip.sizeBytes)} · ${when}`
      : formatBytes(clip.sizeBytes);
    meta.appendChild(sub);
    card.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "clip-actions";

    const open = document.createElement("button");
    open.type = "button";
    open.className = "ghost-btn";
    open.textContent = "Odtwórz";
    open.addEventListener("click", () => this.handlers.onOpen(clip.path));

    const reveal = document.createElement("button");
    reveal.type = "button";
    reveal.className = "ghost-btn";
    reveal.textContent = "Pokaż w folderze";
    reveal.addEventListener("click", () => this.handlers.onReveal(clip.path));

    actions.append(open, reveal);
    card.appendChild(actions);
    return card;
  }

  /** Updates the live buffer meter in the sidebar. */
  setBuffer(bufferedMs: number, totalMs: number, running: boolean): void {
    if (this.meterFill) {
      const ratio = totalMs > 0 ? Math.min(1, bufferedMs / totalMs) : 0;
      this.meterFill.style.width = `${Math.round(ratio * 100)}%`;
    }
    if (this.meter) {
      this.meter.dataset.active = running ? "true" : "false";
    }
    if (this.bufferTitle) {
      const seconds = Math.round(bufferedMs / 1000);
      this.bufferTitle.textContent = running
        ? `${seconds} s w buforze`
        : "Bufor zatrzymany";
    }
  }
}
