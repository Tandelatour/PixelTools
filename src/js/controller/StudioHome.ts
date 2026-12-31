import { Events } from "@/Events";
import { app } from "@/app";
import type { DrawingInfo } from "@/database/DrawingsDatabase";
import { I18n } from "@/i18n/I18n";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { Descriptor } from "@/model/piskel/Descriptor";
import {
  SPRITE_PRESETS,
  type SpritePreset,
  SpritePresets
} from "@/model/piskel/SpritePresets";
import type { DrawingsService } from "@/service/DrawingsService";
import { selectPalette } from "@/service/palette/selectPalette";
import { Constants } from "@/Constants";
import { Dom } from "@/utils/Dom";
import { UserAgent } from "@/utils/UserAgent";
import { assertInitialized, escapeHtml } from "@/utils/core";
import { editInPlace } from "@/utils/editInPlace";

const MAX_SIZE = 1024;

/**
 * The home screen: resume the last drawing, start a new one, or open one of
 * the collection.
 */
export class StudioHome {
  root: HTMLElement;
  /** Shows the editor. */
  onLeave: () => void;
  drawings_: DrawingInfo[] = [];

  constructor(root: HTMLElement, onLeave: () => void) {
    this.root = root;
    this.onLeave = onLeave;
  }

  init(): void {
    this.renderPresets_();
    this.root.addEventListener("click", (evt) => this.onClick_(evt));
    this.el_<HTMLFormElement>(".home-custom").addEventListener(
      "submit",
      (evt) => {
        evt.preventDefault();
        const data = new FormData(evt.target as HTMLFormElement);
        this.createCustom_(
          Number(data.get("width")),
          Number(data.get("height"))
        );
      }
    );

    const files = this.el_<HTMLInputElement>(".home-file-input");
    files.addEventListener("change", () => {
      const chosen = Array.from(files.files ?? []);
      files.value = "";
      if (chosen.length) {
        this.onLeave();
        app.fileDropperService?.openFiles(chosen, true);
      }
    });
    const backup = this.el_<HTMLInputElement>(".home-backup-input");
    backup.addEventListener("change", () => {
      const file = backup.files?.[0];
      backup.value = "";
      if (file) {
        void this.restore_(file);
      }
    });

    this.el_(".home-install").hidden =
      !UserAgent.isAppleTouch() || UserAgent.isInstalledApp();
  }

  /** Draw the home screen again, with the sprite of the editor up to date. */
  async show(): Promise<void> {
    const service = this.service_();
    if (!service) {
      return;
    }
    try {
      await service.saveNow();
      this.drawings_ = await service.list();
    } catch {
      this.drawings_ = [];
    }
    this.renderResume_();
    this.renderDrawings_();
  }

  service_(): DrawingsService | undefined {
    return app.drawingsService;
  }

  el_<T extends HTMLElement = HTMLElement>(selector: string): T {
    return Dom.getElement<T>(selector, this.root);
  }

  /** The drawing in the editor, or the last one changed. */
  getLast_(): DrawingInfo | undefined {
    const currentId = this.service_()?.currentId;
    return (
      this.drawings_.find((drawing) => drawing.id === currentId) ??
      this.drawings_[0]
    );
  }

  renderResume_(): void {
    const last = this.getLast_();
    const button = this.el_(".home-resume");
    button.classList.toggle("is-empty", !last);
    const image = this.el_<HTMLImageElement>(".home-resume-image");
    image.hidden = !last;
    if (last) {
      image.src = last.thumbnail;
      image.style.setProperty("--ratio", `${last.width} / ${last.height}`);
    }
    this.el_(".home-resume .kicker").textContent = I18n.t(
      last ? "Resume" : "Blank page"
    );
    this.el_(".home-resume-name").textContent =
      last?.name ?? I18n.t("Start drawing");
    this.el_(".home-resume-meta").textContent = last ? meta(last) : "";
  }

  renderDrawings_(): void {
    this.el_(".home-empty").hidden = this.drawings_.length > 0;
    this.el_(".home-drawings").innerHTML = this.drawings_
      .map(
        (drawing) => `
        <li class="drawing" data-drawing="${escapeHtml(drawing.id)}">
          <button type="button" class="drawing-open" data-drawing-action="open" data-test-id="drawing-open">
            <span class="plate"><img src="${escapeHtml(drawing.thumbnail)}" alt="" style="--ratio:${drawing.width} / ${drawing.height}" loading="lazy"></span>
          </button>
          <span class="drawing-name">${escapeHtml(drawing.name)}</span>
          <span class="meta">${escapeHtml(meta(drawing))}</span>
          <span class="drawing-actions">
            <button type="button" class="text-button" data-drawing-action="rename">${escapeHtml(I18n.t("Rename"))}</button>
            <button type="button" class="text-button" data-drawing-action="duplicate">${escapeHtml(I18n.t("Copy"))}</button>
            <button type="button" class="text-button" data-drawing-action="delete">${escapeHtml(I18n.t("Delete"))}</button>
          </span>
        </li>`
      )
      .join("");
  }

  renderPresets_(): void {
    // The creatures come with guides around their body.
    const sizes = SPRITE_PRESETS.filter((preset) => !preset.visible);
    const creatures = SPRITE_PRESETS.filter((preset) => preset.visible);
    this.el_(".home-presets").innerHTML = sizes
      .map(
        (preset) => `
        <button type="button" class="home-preset" data-preset="${preset.id}" data-test-id="preset-${preset.id}">
          <span class="home-preset-shape"><i style="--w:${preset.width};--h:${preset.height}"></i></span>
          <span class="home-preset-name">${escapeHtml(I18n.t(preset.label))}</span>
          <span class="meta">${preset.width}×${preset.height}</span>
        </button>`
      )
      .join("");
    this.el_(".home-creatures").innerHTML = creatures
      .map(
        (preset) =>
          `<button type="button" class="studio-chip" data-preset="${preset.id}" title="${preset.width}×${preset.height}">${escapeHtml(I18n.t(preset.label))}</button>`
      )
      .join("");
  }

  onClick_(evt: MouseEvent): void {
    const target = evt.target as HTMLElement;
    const preset = target.closest<HTMLElement>("[data-preset]");
    if (preset) {
      const chosen = SpritePresets.get(preset.dataset.preset ?? "");
      if (chosen) {
        this.createFromPreset_(chosen);
      }
      return;
    }
    const action = target.closest<HTMLElement>("[data-studio-action]")?.dataset
      .studioAction;
    if (action === "resume") {
      const last = this.getLast_();
      if (last) {
        void this.open_(last.id);
      } else {
        this.onLeave();
      }
    } else if (action === "open-file") {
      this.el_(".home-file-input").click();
    } else if (action === "import-all") {
      this.el_(".home-backup-input").click();
    } else if (action === "export-all") {
      void this.service_()
        ?.exportAll()
        .catch(() => notify("The backup failed."));
    }
    const drawing = target.closest<HTMLElement>("[data-drawing-action]");
    if (drawing) {
      void this.onDrawingAction_(drawing);
    }
  }

  async onDrawingAction_(button: HTMLElement): Promise<void> {
    const service = assertInitialized(this.service_(), "drawingsService");
    const item = button.closest<HTMLElement>("[data-drawing]");
    const drawing = this.drawings_.find((d) => d.id === item?.dataset.drawing);
    if (!item || !drawing) {
      return;
    }
    switch (button.dataset.drawingAction) {
      case "open":
        await this.open_(drawing.id);
        break;
      case "rename":
        editInPlace(
          Dom.getElement<HTMLElement>(".drawing-name", item),
          drawing.name,
          (name) =>
            void service.rename(drawing.id, name).then(() => this.show())
        );
        break;
      case "duplicate":
        await service.duplicate(drawing.id);
        await this.show();
        break;
      case "delete":
        if (
          window.confirm(
            I18n.t("Delete this drawing for good?") + "\n" + drawing.name
          )
        ) {
          await service.remove(drawing.id);
          await this.show();
        }
        break;
    }
  }

  async open_(id: string): Promise<void> {
    try {
      await this.service_()?.open(id);
      this.onLeave();
    } catch (error) {
      console.error(error);
      notify("This drawing can't be opened.");
    }
  }

  createFromPreset_(preset: SpritePreset): void {
    this.start_(SpritePresets.createPiskel(preset));
    SpritePresets.applyGrid(preset);
    if (preset.palette) {
      selectPalette(preset.palette);
    }
  }

  createCustom_(width: number, height: number): void {
    const isValid = (size: number) =>
      Number.isInteger(size) && size >= 1 && size <= MAX_SIZE;
    if (!isValid(width) || !isValid(height)) {
      return;
    }
    const piskel = new Piskel(
      width,
      height,
      Constants.DEFAULT.FPS,
      new Descriptor(I18n.t("New sprite"), "")
    );
    const layer = new Layer(I18n.t("Layer 1"));
    layer.addFrame(new Frame(width, height));
    piskel.addLayer(layer);
    this.start_(piskel);
  }

  start_(piskel: Piskel): void {
    assertInitialized(app.piskelController, "piskelController").setPiskel(
      piskel,
      { newDrawing: "asIs" }
    );
    this.onLeave();
  }

  async restore_(file: File): Promise<void> {
    try {
      const count = await this.service_()?.importAll(await file.text());
      notify(I18n.t("Backup restored. Drawings added or updated: ") + count);
    } catch (error) {
      notify(error instanceof Error ? error.message : String(error));
    }
    await this.show();
  }
}

/** "32×48 · 8 images · 31/12/2026" */
const meta = (drawing: DrawingInfo): string =>
  [
    `${drawing.width}×${drawing.height}`,
    drawing.frames > 1 ? `${drawing.frames} ${I18n.t("frames")}` : "",
    new Date(drawing.date).toLocaleDateString(I18n.getLocale())
  ]
    .filter(Boolean)
    .join(" · ");

const notify = (message: string): void => {
  $.publish(Events.SHOW_NOTIFICATION, [
    { content: I18n.t(message), hideDelay: 6000 }
  ]);
};
