import { Events } from "@/Events";
import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import {
  LIBRARY_FILE_NAME,
  notify,
  openElementInEditor
} from "@/controller/dialogs/CharacterLibraryController";
import { I18n } from "@/i18n/I18n";
import {
  BODY_CATEGORY,
  CharacterLibrary,
  LIBRARY_MAX_COLORS,
  type LibraryElement,
  type LibraryEntry,
  TRANSPARENT_CHAR
} from "@/model/library/CharacterLibrary";
import { getDefaultElements } from "@/model/library/CharacterLibraryDefaults";
import {
  createElementLayer,
  elementLayerName,
  findBody
} from "@/model/library/ElementPiskel";
import type { Layer } from "@/model/Layer";
import type { CharacterLibraryService } from "@/service/CharacterLibraryService";
import { layoutLibrarySheet } from "@/model/library/LibrarySheet";
import { HistoryService } from "@/service/HistoryService";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { FileUtils } from "@/utils/FileUtils";
import { assertInitialized } from "@/utils/core";

const COLLAPSED_KEY = "piskel.characterLibraryPanel.collapsed";
const CATEGORY_KEY = "piskel.characterLibraryPanel.category";

export const SHEET_IMAGE_NAME = "bibliotheque-personnage-planche.png";
export const SHEET_INDEX_NAME = "bibliotheque-personnage-planche.json";
export const EXPORT_ZIP_NAME = "bibliotheque-personnage.zip";

const THUMB_WIDTH = 32;
const THUMB_HEIGHT = 48;

const THUMB_PADDING = 3;
/** Opacity of the body drawn under a part, to show where it goes. */
const THUMB_BODY_OPACITY = 0.35;

const paint = function (
  context: CanvasRenderingContext2D,
  element: LibraryElement,
  left: number,
  top: number
): void {
  element.frames[0].forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      if (line[x] !== TRANSPARENT_CHAR) {
        context.fillStyle = element.legend[line[x]];
        context.fillRect(x - left, y - top, 1, 1);
      }
    }
  });
};

/**
 * A thumbnail of the drawn part of an element, zoomed to fill the thumbnail
 * box. A part (eyes, hair...) is shown on a faded body, so it reads well.
 */
export const renderCroppedThumbnail = function (
  entry: LibraryEntry
): HTMLCanvasElement {
  let left = entry.width;
  let top = entry.height;
  let right = -1;
  let bottom = -1;
  entry.frames[0].forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      if (line[x] !== TRANSPARENT_CHAR) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  });
  const isBody = entry.category === BODY_CATEGORY;
  if (right < 0) {
    [left, top, right, bottom] = [0, 0, entry.width - 1, entry.height - 1];
  } else if (!isBody) {
    left = Math.max(0, left - THUMB_PADDING);
    top = Math.max(0, top - THUMB_PADDING);
    right = Math.min(entry.width - 1, right + THUMB_PADDING);
    bottom = Math.min(entry.height - 1, bottom + THUMB_PADDING);
  }
  const width = right - left + 1;
  const height = bottom - top + 1;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) {
    const body = getDefaultElements().find(
      (el) => el.category === BODY_CATEGORY
    );
    if (!isBody && body) {
      context.globalAlpha = THUMB_BODY_OPACITY;
      paint(context, body, left, top);
      context.globalAlpha = 1;
    }
    paint(context, entry, left, top);
  }
  const zoom = Math.min(THUMB_WIDTH / width, THUMB_HEIGHT / height);
  canvas.style.width = Math.round(width * zoom) + "px";
  canvas.style.height = Math.round(height * zoom) + "px";
  return canvas;
};

const MODE_KEY = "piskel.characterLibraryPanel.mode";

type PanelMode = "use" | "edit";

/**
 * The library panel of the right column, with two modes:
 * - "use": clicking a thumbnail adds the element as a new layer;
 * - "edit": clicking a thumbnail selects it, then labelled buttons open it
 *   in the editor or duplicate it.
 * While an element is open in the editor, a banner on top saves it back to
 * the library or ends the edit.
 */
export class CharacterLibraryPanelController {
  piskelController: PublicPiskelController;
  container: HTMLElement | undefined;
  entries: LibraryEntry[] = [];
  loaded = false;
  mode: PanelMode = "use";
  selectedId: string | null = null;

  constructor(piskelController: PublicPiskelController) {
    this.piskelController = piskelController;
  }

  init(): void {
    this.container = Dom.getElement<HTMLElement>(".character-library-panel");
    const collapsed = window.localStorage.getItem(COLLAPSED_KEY) === "true";
    this.container.classList.toggle("collapsed", collapsed);
    this.mode =
      window.localStorage.getItem(MODE_KEY) === "edit" ? "edit" : "use";
    this.el_(".character-library-panel-title").addEventListener("click", () =>
      this.toggle_()
    );
    this.el_(".character-library-panel-category").addEventListener(
      "change",
      (evt) => {
        const category = (evt.target as HTMLSelectElement).value;
        window.localStorage.setItem(CATEGORY_KEY, category);
        this.selectedId = null;
        this.renderItems_();
      }
    );
    this.container
      .querySelectorAll<HTMLElement>(".character-library-panel-mode")
      .forEach((button) =>
        button.addEventListener("click", () =>
          this.setMode_(button.dataset.mode === "edit" ? "edit" : "use")
        )
      );
    this.el_(".character-library-panel-save").addEventListener("click", () =>
      this.onSave_()
    );
    this.el_(".character-library-panel-done").addEventListener("click", () =>
      this.onDone_()
    );
    this.el_(".character-library-panel-edit").addEventListener("click", () => {
      const entry = this.selectedEntry_();
      if (entry) {
        this.onEdit_(entry);
      }
    });
    this.el_(".character-library-panel-duplicate").addEventListener(
      "click",
      () => {
        const entry = this.selectedEntry_();
        if (entry) {
          this.onDuplicate_(entry);
        }
      }
    );
    this.el_(".character-library-panel-export").addEventListener("click", () =>
      this.onExport_()
    );
    $.subscribe(Events.PISKEL_RESET, () => this.updateEditing_());
    $.subscribe(Events.CHARACTER_LIBRARY_CHANGED, () => {
      if (this.loaded) {
        this.refresh_();
      }
    });
    this.updateMode_();
    this.updateEditing_();
    // IndexedDB is only opened once the panel is shown.
    if (!collapsed) {
      this.refresh_();
    }
  }

  el_(selector: string): HTMLElement {
    return Dom.getElement<HTMLElement>(
      selector,
      assertInitialized(this.container, "container")
    );
  }

  toggle_(): void {
    const container = assertInitialized(this.container, "container");
    const collapsed = !container.classList.contains("collapsed");
    container.classList.toggle("collapsed", collapsed);
    window.localStorage.setItem(COLLAPSED_KEY, String(collapsed));
    if (!collapsed && !this.loaded) {
      this.refresh_();
    }
  }

  setMode_(mode: PanelMode): void {
    this.mode = mode;
    this.selectedId = null;
    window.localStorage.setItem(MODE_KEY, mode);
    this.updateMode_();
    this.renderItems_();
  }

  updateMode_(): void {
    const container = assertInitialized(this.container, "container");
    container.classList.toggle("edit-mode", this.mode === "edit");
    container
      .querySelectorAll<HTMLElement>(".character-library-panel-mode")
      .forEach((button) => {
        const selected = button.dataset.mode === this.mode;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-selected", String(selected));
      });
    this.el_(".character-library-panel-help").textContent = I18n.t(
      this.mode === "edit"
        ? "Pick the element to edit."
        : "Click an element to add it as a layer."
    );
  }

  selectedEntry_(): LibraryEntry | null {
    return this.entries.find((entry) => entry.id === this.selectedId) ?? null;
  }

  async refresh_(): Promise<void> {
    const service = assertInitialized(
      app.characterLibraryService,
      "characterLibraryService"
    );
    try {
      this.entries = await service.list();
    } catch {
      return;
    }
    this.loaded = true;
    this.renderCategories_();
    this.renderItems_();
  }

  renderCategories_(): void {
    const select = this.el_(
      ".character-library-panel-category"
    ) as HTMLSelectElement;
    const categories = [...new Set(this.entries.map((e) => e.category))];
    const wanted =
      select.value || window.localStorage.getItem(CATEGORY_KEY) || "";
    select.innerHTML = "";
    categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      select.appendChild(option);
    });
    select.value = categories.includes(wanted) ? wanted : (categories[0] ?? "");
  }

  renderItems_(): void {
    if (!this.loaded) {
      return;
    }
    const select = this.el_(
      ".character-library-panel-category"
    ) as HTMLSelectElement;
    const list = this.el_(".character-library-panel-items");
    list.innerHTML = "";
    this.entries
      .filter((entry) => entry.category === select.value)
      .forEach((entry) => list.appendChild(this.renderCell_(entry)));
    this.updateSelection_();
    this.updateEditing_();
  }

  renderCell_(entry: LibraryEntry): HTMLElement {
    const cell = document.createElement("div");
    cell.className = "character-library-panel-cell";
    const opened = this.service_().opened;
    cell.classList.toggle(
      "opened",
      !!opened &&
        CharacterLibrary.elementId(opened.category, opened.name) === entry.id
    );
    cell.classList.toggle("selected", entry.id === this.selectedId);

    const item = document.createElement("button");
    item.type = "button";
    item.className = "character-library-panel-item";
    item.title = entry.name;
    item.dataset.id = entry.id;
    item.dataset.testId = "character-library-panel-item";
    item.appendChild(renderCroppedThumbnail(entry));
    item.addEventListener("click", () => {
      if (this.mode === "edit") {
        this.selectedId = entry.id;
        this.renderItems_();
      } else {
        this.addElement(entry);
      }
    });

    const status = document.createElement("span");
    status.className = "character-library-panel-status " + entry.status;
    if (entry.status !== "original") {
      status.title = I18n.t(entry.status);
    }
    cell.append(item, status);
    return cell;
  }

  updateSelection_(): void {
    const entry = this.mode === "edit" ? this.selectedEntry_() : null;
    const box = this.el_(".character-library-panel-selection");
    box.classList.toggle("visible", !!entry);
    this.el_(".character-library-panel-selection-name").textContent = entry
      ? entry.name
      : "";
  }

  service_(): CharacterLibraryService {
    return assertInitialized(
      app.characterLibraryService,
      "characterLibraryService"
    );
  }

  /** The layer of the element opened in the editor, if it is still there. */
  openedLayer_(): Layer | null {
    const opened = this.service_().opened;
    if (!opened) {
      return null;
    }
    const controller = this.piskelController.getWrappedPiskelController();
    return (
      controller.getLayers().find((layer) => layer.getName() === opened.name) ??
      null
    );
  }

  /** Show the banner of the element being edited, if its layer is there. */
  updateEditing_(): void {
    if (!this.container) {
      return;
    }
    const opened = this.openedLayer_() ? this.service_().opened : null;
    this.el_(".character-library-panel-editing").classList.toggle(
      "visible",
      !!opened
    );
    this.el_(".character-library-panel-editing-name").textContent = opened
      ? opened.category + " – " + opened.name
      : "";
  }

  /** End the edit: the sprite stays, but is no longer tied to the library. */
  onDone_(): void {
    this.service_().opened = null;
    this.selectedId = null;
    this.renderItems_();
    this.updateEditing_();
  }

  onEdit_(entry: LibraryEntry): void {
    this.selectedId = null;
    openElementInEditor(
      this.piskelController,
      this.service_(),
      entry,
      this.entries
    );
  }

  async onDuplicate_(entry: LibraryEntry): Promise<void> {
    const copy = await this.service_().duplicate(entry.id);
    this.selectedId = null;
    await this.refresh_();
    openElementInEditor(
      this.piskelController,
      this.service_(),
      copy,
      this.entries
    );
  }

  /** Save the layer of the element being edited back to the library. */
  async onSave_(): Promise<void> {
    const service = this.service_();
    const opened = service.opened;
    const layer = this.openedLayer_();
    if (!opened || !layer) {
      return;
    }
    const pixels = CharacterLibrary.fromFrames(layer.getFrames());
    if (!pixels) {
      notify(
        I18n.t("Too many colors: an element has at most") +
          " " +
          LIBRARY_MAX_COLORS +
          "."
      );
      return;
    }
    if (CharacterLibrary.isEmpty(pixels)) {
      notify(I18n.t("The layer is empty."));
      return;
    }
    const id = CharacterLibrary.elementId(opened.category, opened.name);
    const existing = await service.get(id);
    const element: LibraryElement = {
      id,
      category: opened.category,
      name: opened.name,
      ...pixels
    };
    if (existing?.anchors) {
      element.anchors = existing.anchors;
    }
    if (existing?.anchor) {
      element.anchor = existing.anchor;
    }
    await service.save(element);
    notify(
      I18n.t("Saved to the library: ") + opened.category + " – " + opened.name
    );
  }

  /**
   * Export the whole library in a zip: the importable JSON, and a sheet
   * with every image of every element plus its index.
   */
  async onExport_(): Promise<void> {
    const data = await this.service_().exportLibrary();
    const sheet = layoutLibrarySheet(data.elements, SHEET_IMAGE_NAME);
    const canvas = document.createElement("canvas");
    canvas.width = sheet.width;
    canvas.height = sheet.height;
    const context = Dom.getContext2d(canvas);
    sheet.elements.forEach((placed, index) => {
      const entry = data.elements[index];
      placed.frames.forEach((rect, frameIndex) => {
        entry.frames[frameIndex].forEach((line, y) => {
          for (let x = 0; x < line.length; x++) {
            if (line[x] !== TRANSPARENT_CHAR) {
              context.fillStyle = entry.legend[line[x]];
              context.fillRect(rect.x + x, rect.y + y, 1, 1);
            }
          }
        });
      });
    });
    const zip = new window.JSZip();
    zip.file(LIBRARY_FILE_NAME, JSON.stringify(data, null, 2));
    zip.file(SHEET_IMAGE_NAME, CanvasUtils.getBase64FromCanvas(canvas) + "\n", {
      base64: true
    });
    zip.file(SHEET_INDEX_NAME, JSON.stringify(sheet, null, 2));
    FileUtils.downloadAsFile(zip.generate({ type: "blob" }), EXPORT_ZIP_NAME);
  }

  /** Add the element as a new layer above the current one, and select it. */
  addElement(entry: LibraryEntry): void {
    const controller = this.piskelController.getWrappedPiskelController();
    const piskel = assertInitialized(controller.piskel, "piskel");
    const base = elementLayerName(entry);
    let name = base;
    for (let n = 2; controller.hasLayerForName_(name); n++) {
      name = base + " " + n;
    }
    const layerNames = controller.getLayers().map((layer) => layer.getName());
    const layer = createElementLayer(
      entry,
      name,
      controller.getWidth(),
      controller.getHeight(),
      controller.getFrameCount(),
      findBody(layerNames, this.entries)
    );
    const index = controller.getCurrentLayerIndex() + 1;
    piskel.addLayerAt(layer, index);
    controller.setCurrentLayerIndex(index);
    $.publish(Events.PISKEL_RESET);
    $.publish(Events.PISKEL_SAVE_STATE, { type: HistoryService.SNAPSHOT });
    $.publish(Events.SHOW_NOTIFICATION, [
      { content: I18n.t("Added as a layer: ") + name, hideDelay: 1500 }
    ]);
  }
}
