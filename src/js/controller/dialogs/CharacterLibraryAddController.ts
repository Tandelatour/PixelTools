import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { I18n } from "@/i18n/I18n";
import {
  BODY_CATEGORY,
  CharacterLibrary,
  LIBRARY_MAX_COLORS,
  type LibraryAnchor,
  type LibraryElement,
  REFERENCE_LAYER_NAME
} from "@/model/library/CharacterLibrary";
import type { CharacterLibraryService } from "@/service/CharacterLibraryService";
import { assertInitialized } from "@/utils/core";
import { AbstractDialogController } from "./AbstractDialogController";
import { notify } from "./CharacterLibraryController";

const NEW_CATEGORY = "__new";

/**
 * "Add to the library": saves the selected layer as an element, in a
 * category, replacing the element of the same name after confirmation.
 */
export class CharacterLibraryAddController extends AbstractDialogController {
  piskelController: PublicPiskelController;
  service: CharacterLibraryService;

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
    this.setTitle(I18n.t("Add to the library"));
    this.addEventListener(
      this.el_(".character-library-add"),
      "submit",
      this.onSubmit_
    );
    this.addEventListener(
      this.el_(".character-library-category"),
      "change",
      this.onCategoryChange_
    );
    this.fill_();
  }

  el_<T extends HTMLElement = HTMLElement>(selector: string): T {
    return assertInitialized(
      document.querySelector<T>("#dialog-container " + selector),
      selector
    );
  }

  async fill_(): Promise<void> {
    const layer = this.piskelController.getCurrentLayer();
    const opened = app.drawingsService?.library.link;
    // The element opened in the editor keeps its category and name.
    const fromOpened =
      opened?.kind === "piece" && opened.name === layer.getName()
        ? opened
        : null;

    const select = this.el_<HTMLSelectElement>(".character-library-category");
    let categories: string[];
    try {
      categories = await this.service.categories();
    } catch {
      notify(I18n.t("The character library could not be opened."));
      return;
    }
    categories.forEach((category) =>
      select.add(new Option(category, category))
    );
    select.add(new Option(I18n.t("New category…"), NEW_CATEGORY));
    if (fromOpened) {
      select.value = fromOpened.category;
      const existing = await this.service.get(
        CharacterLibrary.elementId(fromOpened.category, fromOpened.name)
      );
      this.setAnchors_(existing?.anchors);
    }
    this.el_<HTMLInputElement>(".character-library-name").value =
      layer.getName();
    this.onCategoryChange_();

    if (layer.getName() === REFERENCE_LAYER_NAME) {
      this.el_(".character-library-add-info").textContent = I18n.t(
        "The reference layer cannot be added: select the layer of the element."
      );
    }
  }

  category_(): string {
    const select = this.el_<HTMLSelectElement>(".character-library-category");
    return select.value === NEW_CATEGORY
      ? this.el_<HTMLInputElement>(
          ".character-library-new-category"
        ).value.trim()
      : select.value;
  }

  onCategoryChange_(): void {
    const isNew =
      this.el_<HTMLSelectElement>(".character-library-category").value ===
      NEW_CATEGORY;
    this.el_(".character-library-new-category-field").style.display = isNew
      ? ""
      : "none";
    this.el_(".character-library-anchors").style.display =
      this.category_() === BODY_CATEGORY ? "" : "none";
  }

  setAnchors_(anchors: LibraryElement["anchors"]): void {
    document
      .querySelectorAll<HTMLInputElement>(
        "#dialog-container .character-library-anchor"
      )
      .forEach((input) => {
        const point = anchors?.[input.dataset.anchor as LibraryAnchor];
        input.value = String(point?.[Number(input.dataset.axis)] ?? 0);
      });
  }

  anchors_(): LibraryElement["anchors"] {
    const anchors: Record<LibraryAnchor, [number, number]> = {
      head: [0, 0],
      hips: [0, 0]
    };
    document
      .querySelectorAll<HTMLInputElement>(
        "#dialog-container .character-library-anchor"
      )
      .forEach((input) => {
        const point = anchors[input.dataset.anchor as LibraryAnchor];
        point[Number(input.dataset.axis)] = Math.round(
          Number(input.value) || 0
        );
      });
    return anchors;
  }

  async onSubmit_(evt: Event): Promise<void> {
    evt.preventDefault();
    const info = this.el_(".character-library-add-info");
    const layer = this.piskelController.getCurrentLayer();
    const category = this.category_();
    const name = this.el_<HTMLInputElement>(
      ".character-library-name"
    ).value.trim();

    if (layer.getName() === REFERENCE_LAYER_NAME) {
      info.textContent = I18n.t(
        "The reference layer cannot be added: select the layer of the element."
      );
      return;
    }
    if (
      !category ||
      !name ||
      !CharacterLibrary.slug(category) ||
      !CharacterLibrary.slug(name)
    ) {
      info.textContent = I18n.t("Give a category and a name.");
      return;
    }
    const pixels = CharacterLibrary.fromFrames(layer.getFrames());
    if (!pixels) {
      info.textContent =
        I18n.t("Too many colors: an element has at most") +
        " " +
        LIBRARY_MAX_COLORS +
        ".";
      return;
    }
    if (CharacterLibrary.isEmpty(pixels)) {
      info.textContent = I18n.t("The layer is empty.");
      return;
    }

    const id = CharacterLibrary.elementId(category, name);
    const existing = await this.service.get(id);
    if (
      existing &&
      !window.confirm(I18n.t("This element already exists. Replace it?"))
    ) {
      return;
    }

    const element: LibraryElement = { id, category, name, ...pixels };
    if (category === BODY_CATEGORY) {
      element.anchors = this.anchors_();
    } else if (existing?.anchor) {
      element.anchor = existing.anchor;
    }
    await this.service.save(element);
    notify(I18n.t("Added to the library: ") + category + " – " + name);
    this.closeDialog();
  }
}
