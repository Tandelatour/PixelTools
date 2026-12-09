import { Events } from "@/Events";
import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { I18n } from "@/i18n/I18n";
import {
  BODY_CATEGORY,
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
import { HistoryService } from "@/service/HistoryService";
import { Dom } from "@/utils/Dom";
import { assertInitialized } from "@/utils/core";

const COLLAPSED_KEY = "piskel.characterLibraryPanel.collapsed";
const CATEGORY_KEY = "piskel.characterLibraryPanel.category";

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

/**
 * The library panel of the right column: thumbnails of the elements of one
 * category. Clicking one adds it as a new layer of the current sprite.
 */
export class CharacterLibraryPanelController {
  piskelController: PublicPiskelController;
  container: HTMLElement | undefined;
  entries: LibraryEntry[] = [];
  loaded = false;

  constructor(piskelController: PublicPiskelController) {
    this.piskelController = piskelController;
  }

  init(): void {
    this.container = Dom.getElement<HTMLElement>(".character-library-panel");
    const collapsed = window.localStorage.getItem(COLLAPSED_KEY) === "true";
    this.container.classList.toggle("collapsed", collapsed);
    this.el_(".character-library-panel-title").addEventListener("click", () =>
      this.toggle_()
    );
    this.el_(".character-library-panel-category").addEventListener(
      "change",
      (evt) => {
        const category = (evt.target as HTMLSelectElement).value;
        window.localStorage.setItem(CATEGORY_KEY, category);
        this.renderItems_();
      }
    );
    $.subscribe(Events.CHARACTER_LIBRARY_CHANGED, () => {
      if (this.loaded) {
        this.refresh_();
      }
    });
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
    const select = this.el_(
      ".character-library-panel-category"
    ) as HTMLSelectElement;
    const list = this.el_(".character-library-panel-items");
    list.innerHTML = "";
    this.entries
      .filter((entry) => entry.category === select.value)
      .forEach((entry) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "character-library-panel-item";
        item.title = entry.name;
        item.dataset.id = entry.id;
        item.dataset.testId = "character-library-panel-item";
        item.appendChild(renderCroppedThumbnail(entry));
        item.addEventListener("click", () => this.addElement(entry));
        list.appendChild(item);
      });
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
