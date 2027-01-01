import { Events } from "@/Events";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { I18n } from "@/i18n/I18n";
import type { Frame } from "@/model/Frame";
import type { Layer } from "@/model/Layer";
import {
  CharacterLibrary,
  LIBRARY_HEIGHT,
  LIBRARY_MAX_COLORS,
  LIBRARY_WIDTH,
  type LibraryElement
} from "@/model/library/CharacterLibrary";
import { DRAWING_LAYER_NAME, DecorLibrary } from "@/model/library/DecorLibrary";
import type { LibraryLink } from "@/model/library/LibraryLink";
import type { CharacterLibraryService } from "@/service/CharacterLibraryService";
import type { DecorLibraryService } from "@/service/DecorLibraryService";

type Write = () => Promise<unknown>;

/** Tells two states of a layer apart, without keeping its pixels. */
const contentOf = (frames: Frame[]): string =>
  frames
    .map((frame) => {
      let hash = 0x811c9dc5;
      for (const pixel of frame.getPixels()) {
        hash = Math.imul(hash ^ pixel, 0x01000193) >>> 0;
        hash ^= hash >>> 15;
      }
      return [frame.getWidth(), frame.getHeight(), hash].join("x");
    })
    .join();

const isEmpty = (frames: Frame[]): boolean =>
  frames.every((frame) => frame.getPixels().every((pixel) => pixel === 0));

/**
 * Keeps the library in step with the drawing opened from it: a retouched
 * piece or decor is saved there by itself, each time the drawing is.
 */
export class LibrarySync {
  piskelController: PublicPiskelController;
  pieces: CharacterLibraryService;
  decors: DecorLibraryService;
  link: LibraryLink | null = null;
  /** Why the library doesn't hold the drawing as it is now. */
  problem: string | null = null;
  /** The layer as the library last got it, or as it was opened. */
  content_ = "";

  constructor(
    piskelController: PublicPiskelController,
    pieces: CharacterLibraryService,
    decors: DecorLibraryService
  ) {
    this.piskelController = piskelController;
    this.pieces = pieces;
    this.decors = decors;
  }

  /** Follow the sprite in the editor from now on, or stop with null. */
  follow(link: LibraryLink | null): void {
    this.link = link;
    this.problem = null;
    this.content_ = contentOf(this.layer()?.getFrames() ?? []);
    this.publish_();
  }

  /** The layer the library holds. */
  layer(): Layer | null {
    if (!this.link) {
      return null;
    }
    const name =
      this.link.kind === "piece" ? this.link.name : DRAWING_LAYER_NAME;
    return this.piskelController.getPiskel().getLayersByName(name)[0] ?? null;
  }

  /**
   * Read the layer right away, as it may change next. Returns how to save it
   * in the library, or null when there is nothing to save.
   */
  read(): Write | null {
    const link = this.link;
    if (!link) {
      return null;
    }
    const layer = this.layer();
    if (!layer) {
      this.setProblem_(I18n.t("Its layer was renamed or deleted."));
      return null;
    }
    const frames = layer.getFrames();
    const content = contentOf(frames);
    if (content === this.content_) {
      this.setProblem_(null);
      return null;
    }
    const write =
      link.kind === "piece"
        ? this.readPiece_(link, frames)
        : this.readDecor_(link, frames);
    if (typeof write === "string") {
      this.setProblem_(write);
      return null;
    }
    const previous = this.content_;
    this.content_ = content;
    link.changed = true;
    this.setProblem_(null);
    this.publish_();
    return () =>
      write().catch((error) => {
        console.error(error);
        if (this.link === link && this.content_ === content) {
          // Try again at the next change.
          this.content_ = previous;
          this.setProblem_(I18n.t("The library could not be saved."));
        }
      });
  }

  /** Put back what the library held when the drawing was opened. */
  async restore(link: LibraryLink): Promise<void> {
    const { before } = link;
    if (link.kind === "piece") {
      await (before
        ? this.pieces.save(before as LibraryElement)
        : this.pieces.remove(
            CharacterLibrary.elementId(link.category, link.name)
          ));
      return;
    }
    await this.decors.remove(link.id);
    if (link.before) {
      // Its new date makes it win over the retouch in an older backup.
      await this.decors.database.put({
        ...link.before,
        date: new Date().toISOString()
      });
      this.decors.onChange?.(link.id, false);
    }
  }

  readPiece_(
    link: LibraryLink & { kind: "piece" },
    frames: Frame[]
  ): Write | string {
    const pixels = CharacterLibrary.fromFrames(frames);
    if (!pixels) {
      return `${I18n.t("Too many colors: an element has at most")} ${LIBRARY_MAX_COLORS}.`;
    }
    if (CharacterLibrary.isEmpty(pixels)) {
      return I18n.t("The layer is empty.");
    }
    if (pixels.width !== LIBRARY_WIDTH || pixels.height !== LIBRARY_HEIGHT) {
      return I18n.t("The size of the drawing changed.");
    }
    const { category, name } = link;
    const id = CharacterLibrary.elementId(category, name);
    return async () => {
      const existing = await this.pieces.get(id);
      const element: LibraryElement = { id, category, name, ...pixels };
      if (existing?.anchors) {
        element.anchors = existing.anchors;
      }
      if (existing?.anchor) {
        element.anchor = existing.anchor;
      }
      await this.pieces.save(element);
    };
  }

  readDecor_(
    link: LibraryLink & { kind: "decor" },
    frames: Frame[]
  ): Write | string {
    const source = this.decors.sources.find(({ id }) => id === link.id);
    if (!source) {
      return I18n.t("This decor is no longer in the library.");
    }
    const size = DecorLibrary.targetSize(source);
    // Only a map can change size.
    if (
      source.map === undefined &&
      (frames[0].getWidth() !== size.width ||
        frames[0].getHeight() !== size.height)
    ) {
      return I18n.t("The size of the drawing changed.");
    }
    if (isEmpty(frames)) {
      // Undone up to the blank page: it is to redraw again.
      return link.before
        ? I18n.t("The layer is empty.")
        : () => this.decors.remove(link.id);
    }
    const copies = frames.map((frame) => frame.clone());
    return () => this.decors.save(link.id, copies);
  }

  setProblem_(problem: string | null): void {
    if (problem === this.problem) {
      return;
    }
    this.problem = problem;
    if (problem) {
      $.publish(Events.SHOW_NOTIFICATION, [
        {
          content: `${I18n.t("Not saved in the library.")} ${problem}`,
          hideDelay: 5000
        }
      ]);
    }
    this.publish_();
  }

  publish_(): void {
    $.publish(Events.LIBRARY_LINK_CHANGED);
  }
}
