import { Events } from "@/Events";
import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { I18n } from "@/i18n/I18n";
import {
  type LibraryElement,
  type LibraryEntry,
  TRANSPARENT_CHAR
} from "@/model/library/CharacterLibrary";
import {
  getDefaultElements,
  REFERENCE_PARTS
} from "@/model/library/CharacterLibraryDefaults";
import { createElementPiskel } from "@/model/library/ElementPiskel";
import { indexLibrary, pieceInView } from "@/model/creator/CharacterCreator";
import { viewOf } from "@/model/creator/CharacterViews";
import { SpritePresets } from "@/model/piskel/SpritePresets";
import type { CharacterLibraryService } from "@/service/CharacterLibraryService";
import { CHARACTER_ROLES_PALETTE_ID } from "@/service/palette/CharacterRolesPalette";
import { selectPalette } from "@/service/palette/selectPalette";
import { FileUtils } from "@/utils/FileUtils";
import { assertInitialized } from "@/utils/core";
import { AbstractDialogController } from "./AbstractDialogController";

export const LIBRARY_FILE_NAME = "bibliotheque-personnage.json";
const STATUS_LABELS = {
  original: "original",
  modified: "modified",
  new: "new"
};

export const notify = function (message: string): void {
  $.publish(Events.SHOW_NOTIFICATION, [{ content: message, hideDelay: 2500 }]);
};

/** Draw one image of an element in a small canvas. */
export const renderThumbnail = function (
  element: LibraryElement,
  canvas: HTMLCanvasElement
): void {
  canvas.width = element.width;
  canvas.height = element.height;
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  element.frames[0].forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      if (line[x] !== TRANSPARENT_CHAR) {
        context.fillStyle = element.legend[line[x]];
        context.fillRect(x, y, 1, 1);
      }
    }
  });
};

/**
 * Open an element in the editor, after confirmation: a faded, locked
 * reference of the rest of a character (in the user's version of
 * `entries`), and the element's own layer above it. Returns false when the
 * user cancels.
 */
export const openElementInEditor = function (
  piskelController: PublicPiskelController,
  entry: LibraryEntry,
  entries: LibraryElement[]
): boolean {
  const front = REFERENCE_PARTS.map(
    (id) =>
      entries.find((el) => el.id === id) ??
      getDefaultElements().find((el) => el.id === id)
  ).filter((el): el is LibraryElement => Boolean(el));
  // An element seen from the back or the side is shown on a character seen
  // from there.
  const view = viewOf(entry);
  const library = view === "face" ? null : indexLibrary(entries);
  const references =
    view === "face" || !library
      ? front
      : front
          .map((el) => pieceInView(library, el, view))
          .filter((el): el is LibraryElement => Boolean(el));
  piskelController.setPiskel(createElementPiskel(entry, references), {
    newDrawing: "asIs"
  });
  // The element's layer, above the reference.
  piskelController.setCurrentLayerIndex(1);
  const { status, ...element } = entry;
  app.drawingsService?.library.follow({
    kind: "piece",
    category: entry.category,
    name: entry.name,
    before: status === "original" ? null : element,
    changed: false
  });
  $.publish(Events.CHARACTER_LIBRARY_CHANGED);
  const human = SpritePresets.get("human");
  if (human) {
    SpritePresets.applyGrid(human);
  }
  selectPalette(CHARACTER_ROLES_PALETTE_ID);
  return true;
};

/**
 * The character library window: browse the elements, open one in the
 * editor, delete or reset it, export and import the whole library.
 */
export class CharacterLibraryController extends AbstractDialogController {
  piskelController: PublicPiskelController;
  service: CharacterLibraryService;
  entries: LibraryEntry[] = [];
  selected: LibraryEntry | null = null;

  constructor(piskelController: PublicPiskelController) {
    super();
    this.piskelController = piskelController;
    this.service = assertInitialized(
      app.characterLibraryService,
      "characterLibraryService"
    );
  }

  init(): void {
    super.init();
    this.setTitle(I18n.t("Character library"));
    this.addEventListener(
      this.el_(".character-library-open"),
      "click",
      this.onOpen_
    );
    this.addEventListener(
      this.el_(".character-library-remove"),
      "click",
      this.onRemove_
    );
    this.addEventListener(
      this.el_(".character-library-export"),
      "click",
      this.onExport_
    );
    this.addEventListener(this.el_(".character-library-import"), "click", () =>
      (this.el_(".character-library-import-input") as HTMLInputElement).click()
    );
    this.addEventListener(
      this.el_(".character-library-import-input"),
      "change",
      this.onImportFile_
    );
    this.refresh_();
  }

  el_(selector: string): HTMLElement {
    return assertInitialized(
      document.querySelector<HTMLElement>("#dialog-container " + selector),
      selector
    );
  }

  async refresh_(): Promise<void> {
    try {
      // The piece in the editor may still be to save.
      await app.drawingsService?.saveNow();
      this.entries = await this.service.list();
    } catch {
      notify(I18n.t("The character library could not be opened."));
      return;
    }
    const keep = this.selected?.id;
    this.selected = this.entries.find((entry) => entry.id === keep) ?? null;
    this.render_();
  }

  render_(): void {
    const list = this.el_(".character-library-list");
    list.innerHTML = "";
    const categories = [
      ...new Set(this.entries.map((entry) => entry.category))
    ];
    categories.forEach((category) => {
      const title = document.createElement("h4");
      title.className = "character-library-category-title";
      title.textContent = category;
      const items = document.createElement("div");
      items.className = "character-library-items";
      this.entries
        .filter((entry) => entry.category === category)
        .forEach((entry) => items.appendChild(this.renderItem_(entry)));
      list.append(title, items);
    });
    this.renderSelection_();
  }

  renderItem_(entry: LibraryEntry): HTMLElement {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "character-library-item";
    item.dataset.id = entry.id;
    item.dataset.testId = "character-library-item";
    item.classList.toggle("selected", entry.id === this.selected?.id);

    const canvas = document.createElement("canvas");
    renderThumbnail(entry, canvas);
    const name = document.createElement("span");
    name.className = "character-library-item-name";
    name.textContent = entry.name;
    const status = document.createElement("span");
    status.className = "character-library-status " + entry.status;
    status.dataset.testId = "character-library-status";
    status.textContent = I18n.t(STATUS_LABELS[entry.status]);
    item.append(canvas, name, status);

    item.addEventListener("click", () => {
      this.selected = entry;
      this.el_(".character-library-list")
        .querySelectorAll(".character-library-item")
        .forEach((el) => el.classList.toggle("selected", el === item));
      this.renderSelection_();
    });
    item.addEventListener("dblclick", () => this.onOpen_());
    return item;
  }

  renderSelection_(): void {
    const open = this.el_(".character-library-open") as HTMLButtonElement;
    const remove = this.el_(".character-library-remove") as HTMLButtonElement;
    const label = this.el_(".character-library-selection");
    const entry = this.selected;
    open.disabled = !entry;
    remove.disabled = !entry || entry.status === "original";
    remove.textContent = I18n.t(
      entry?.status === "modified" ? "Reset to original" : "Delete"
    );
    label.textContent = entry
      ? entry.category + " – " + entry.name
      : I18n.t("Pick an element");
  }

  onOpen_(): void {
    if (
      this.selected &&
      openElementInEditor(this.piskelController, this.selected, this.entries)
    ) {
      this.closeDialog();
    }
  }

  async onRemove_(): Promise<void> {
    const entry = this.selected;
    if (!entry || entry.status === "original") {
      return;
    }
    const question =
      entry.status === "modified"
        ? "Bring this element back to the original? Your changes will be lost."
        : "Delete this element from the library?";
    if (!window.confirm(I18n.t(question))) {
      return;
    }
    await this.service.remove(entry.id);
    await this.refresh_();
  }

  async onExport_(): Promise<void> {
    const data = await this.service.exportLibrary();
    FileUtils.downloadAsFile(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      LIBRARY_FILE_NAME
    );
  }

  onImportFile_(evt: Event): void {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) {
      return;
    }
    file
      .text()
      .then((text) => this.service.importLibrary(text))
      .then((count) => {
        notify(I18n.t("Elements imported: ") + count);
        return this.refresh_();
      })
      .catch((error: Error) => notify(I18n.t(error.message)));
  }
}
