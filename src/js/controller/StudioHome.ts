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
import { Theme } from "@/utils/Theme";
import { UserAgent } from "@/utils/UserAgent";
import { assertInitialized, escapeHtml } from "@/utils/core";
import { editInPlace } from "@/utils/editInPlace";

const MAX_SIZE = 1024;

/** The home screen: the gallery of drawings, and the way to start a new one. */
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
    this.renderDrawings_();
  }

  service_(): DrawingsService | undefined {
    return app.drawingsService;
  }

  el_<T extends HTMLElement = HTMLElement>(selector: string): T {
    return Dom.getElement<T>(selector, this.root);
  }

  renderDrawings_(): void {
    this.el_(".home-empty").hidden = this.drawings_.length > 0;
    this.el_(".home-drawings").innerHTML = this.drawings_
      .map(
        (drawing) => `
        <li class="drawing" data-drawing="${escapeHtml(drawing.id)}">
          <button type="button" class="drawing-open" data-drawing-action="open" data-test-id="drawing-open" aria-label="${escapeHtml(drawing.name)}">
            <img src="${escapeHtml(drawing.thumbnail)}" alt="" loading="lazy">
          </button>
          <button type="button" class="drawing-name" data-drawing-action="rename">${escapeHtml(drawing.name)}</button>
          <span class="meta">${escapeHtml(meta(drawing))}</span>
          <button type="button" class="drawing-more" data-drawing-action="menu" aria-label="${escapeHtml(I18n.t("More"))}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>
          </button>
          <span class="drawing-menu">
            <button type="button" data-drawing-action="rename">${escapeHtml(I18n.t("Rename"))}</button>
            <button type="button" data-drawing-action="duplicate">${escapeHtml(I18n.t("Copy"))}</button>
            <button type="button" data-drawing-action="delete">${escapeHtml(I18n.t("Delete"))}</button>
          </span>
        </li>`
      )
      .join("");
  }

  renderPresets_(): void {
    // The creatures come with guides around their body.
    this.el_(".home-presets").innerHTML = SPRITE_PRESETS.map(
      (preset) => `
        <button type="button" class="home-preset" data-preset="${preset.id}" data-test-id="preset-${preset.id}">
          <span>${escapeHtml(I18n.t(preset.label))}</span>
          <span class="meta">${preset.width} × ${preset.height}</span>
        </button>`
    ).join("");
  }

  setNewOpen_(isOpen: boolean): void {
    this.el_(".home-new").hidden = !isOpen;
    this.el_(".gallery-new").setAttribute("aria-expanded", String(isOpen));
  }

  closeMenus_(): void {
    this.root
      .querySelectorAll(".drawing.menu-open")
      .forEach((item) => item.classList.remove("menu-open"));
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
    const isNewOpen = !this.el_(".home-new").hidden;
    if (action === "new") {
      this.setNewOpen_(!isNewOpen);
    } else if (isNewOpen && !target.closest(".home-new")) {
      this.setNewOpen_(false);
      return;
    }
    if (action === "theme") {
      Theme.toggle();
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
    if (drawing?.dataset.drawingAction !== "menu") {
      this.closeMenus_();
    }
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
      case "menu": {
        const isOpen = item.classList.contains("menu-open");
        this.closeMenus_();
        item.classList.toggle("menu-open", !isOpen);
        break;
      }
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
    this.setNewOpen_(false);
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

/** "32×48 · 8 images" */
const meta = (drawing: DrawingInfo): string =>
  [
    `${drawing.width}×${drawing.height}`,
    drawing.frames > 1 ? `${drawing.frames} ${I18n.t("frames")}` : ""
  ]
    .filter(Boolean)
    .join(" · ");

const notify = (message: string): void => {
  $.publish(Events.SHOW_NOTIFICATION, [
    { content: I18n.t(message), hideDelay: 6000 }
  ]);
};
