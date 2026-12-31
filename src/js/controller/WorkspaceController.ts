import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import { MobileLayoutController } from "@/controller/MobileLayoutController";
import type { DrawingStatus } from "@/service/DrawingsService";
import { I18n } from "@/i18n/I18n";
import { Dom } from "@/utils/Dom";
import { editInPlace } from "@/utils/editInPlace";
import { assertInitialized } from "@/utils/core";

const TAB_KEY = "pixeltools.workspace.tab";
const DEFAULT_TAB = "layers";
const TIMELINE_HIDDEN_CLASS = "timeline-hidden";

/** Panels that can stay open while drawing, when the screen is wide enough. */
const LASTING_POPOVERS = ["layers", "colors"];
const WIDE_SCREEN = "(min-width: 1000px)";

const STATUS_LABELS: Record<DrawingStatus, string> = {
  saved: "Saved",
  pending: "Saving…",
  failed: "Not saved"
};

/**
 * What surrounds the drawing on a tablet or a computer: the top bar, the
 * panels it opens one at a time, undo and redo beside the drawing, and the
 * timeline.
 */
export class WorkspaceController {
  /** Name of the open panel. */
  popover_: string | null = null;
  /** The timeline as the user set it for this drawing. */
  timelineChoice_: boolean | null = null;

  init(): void {
    document.addEventListener("click", (evt) => {
      const target = evt.target as HTMLElement;
      const popover = target.closest<HTMLElement>("[data-popover]");
      if (popover) {
        this.togglePopover_(String(popover.dataset.popover));
        return;
      }
      const action = target.closest<HTMLElement>("[data-topbar-action]")
        ?.dataset.topbarAction;
      const history = assertInitialized(app.historyService, "historyService");
      if (action === "undo") {
        history.undo();
      } else if (action === "redo") {
        history.redo();
      } else if (action === "timeline") {
        this.timelineChoice_ = document.body.classList.contains(
          TIMELINE_HIDDEN_CLASS
        );
        this.updateTimeline_();
      } else if (action === "library-link") {
        this.openLibrary_();
      }
    });

    const undo = Dom.getElement<HTMLButtonElement>("[data-topbar-action=undo]");
    const redo = Dom.getElement<HTMLButtonElement>("[data-topbar-action=redo]");
    const updateHistoryButtons = () => {
      undo.disabled = !app.historyService?.canUndo();
      redo.disabled = !app.historyService?.canRedo();
    };
    $.subscribe(Events.HISTORY_STATE_SAVED, updateHistoryButtons);
    $.subscribe(Events.HISTORY_STATE_LOADED, updateHistoryButtons);
    updateHistoryButtons();

    const name = Dom.getElement<HTMLElement>(".piskel-name");
    name.addEventListener("click", () => {
      const current = assertInitialized(
        app.piskelController,
        "piskelController"
      )
        .getPiskel()
        .getDescriptor().name;
      editInPlace(name, current, (value) =>
        app.drawingsService?.renameCurrent(value)
      );
    });

    const status = Dom.getElement<HTMLElement>(".drawing-status");
    const showStatus = (value: DrawingStatus) => {
      status.textContent = I18n.t(STATUS_LABELS[value]);
      status.dataset.status = value;
    };
    $.subscribe(Events.DRAWING_STATUS_CHANGED, (_evt, value) =>
      showStatus(value)
    );
    showStatus("saved");

    $.subscribe(Events.LIBRARY_LINK_CHANGED, () => this.updateLibraryLink_());
    this.updateLibraryLink_();

    this.initColor_();
    this.initPopovers_();
    this.initTimeline_();
    this.initTouch_();
  }

  /** Beside the name, for a drawing that retouches the library. */
  updateLibraryLink_(): void {
    const library = app.drawingsService?.library;
    const button = Dom.getElement<HTMLElement>(".library-link");
    const problem = library?.problem ?? null;
    button.hidden = !library?.link;
    button.textContent = I18n.t(problem ? "Not in the library" : "In library");
    button.title = problem ?? I18n.t("Saved in the library by itself.");
    button.classList.toggle("has-problem", !!problem);
  }

  /** Where the previous version of the piece or the decor can come back. */
  openLibrary_(): void {
    if (app.drawingsService?.library.link?.kind === "decor") {
      $.publish(Events.DIALOG_SHOW, { dialogId: "decor-library" });
      return;
    }
    this.showTab_("library");
    if (this.popover_ !== "layers") {
      this.togglePopover_("layers");
    }
  }

  /** The disc of the top bar has the current color. */
  initColor_(): void {
    const disc = Dom.getElement<HTMLElement>(".topbar-color");
    const show = (color: string) => {
      disc.style.setProperty(
        "--color",
        color === Constants.TRANSPARENT_COLOR ? "transparent" : color
      );
    };
    $.subscribe(Events.PRIMARY_COLOR_SELECTED, (_evt, color) => show(color));
    show(app.selectedColorsService?.getPrimaryColor() ?? "#000000");
  }

  initPopovers_(): void {
    document.addEventListener("click", (evt) => {
      const tab = (evt.target as HTMLElement).closest<HTMLElement>(
        "[data-panel-tab]"
      );
      if (tab) {
        this.showTab_(tab.dataset.panelTab ?? DEFAULT_TAB);
      }
    });
    this.showTab_(localStorage.getItem(TAB_KEY) ?? DEFAULT_TAB);

    $.subscribe(Events.TOGGLE_POPOVER, (_evt, name) =>
      this.togglePopover_(name)
    );
    $.subscribe(Events.NEW_DRAWING, () => this.closePopover_());
    // The settings close by themselves too (Escape, resize, import).
    $.subscribe(Events.CLOSE_SETTINGS_DRAWER, () => {
      if (this.popover_ === "actions") {
        this.closePopover_();
      }
    });

    // Picking a tool is done in one tap.
    Dom.getElement<HTMLElement>("#tools-container").addEventListener(
      "click",
      (evt) => {
        if ((evt.target as HTMLElement).closest("[data-tool-id]")) {
          this.closePopover_();
        }
      }
    );

    // A touch on the drawing closes the open panel. It doesn't draw, unless
    // the panel leaves room for the drawing. Before the drawing's listeners.
    const drawing = Dom.getElement<HTMLElement>("#drawing-canvas-container");
    for (const type of ["touchstart", "mousedown"]) {
      drawing.addEventListener(
        type,
        (evt) => {
          if (!this.popover_ || this.canStayOpen_(this.popover_)) {
            return;
          }
          evt.preventDefault();
          evt.stopImmediatePropagation();
          this.closePopover_();
        },
        { passive: false, capture: true }
      );
    }
    document.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape") {
        this.closePopover_();
      }
    });
  }

  canStayOpen_(name: string): boolean {
    return (
      LASTING_POPOVERS.includes(name) && window.matchMedia(WIDE_SCREEN).matches
    );
  }

  togglePopover_(name: string): void {
    if (MobileLayoutController.isActive()) {
      return;
    }
    const isOpen = this.popover_ === name;
    this.closePopover_();
    if (!isOpen) {
      this.popover_ = name;
      this.updatePopovers_();
    }
  }

  closePopover_(): void {
    if (this.popover_) {
      this.popover_ = null;
      this.updatePopovers_();
    }
  }

  updatePopovers_(): void {
    $.publish(Events.POPOVER_CHANGED, [this.popover_]);
    document
      .querySelectorAll<HTMLElement>("[data-popover-panel]")
      .forEach((panel) =>
        panel.classList.toggle(
          "popover-open",
          panel.dataset.popoverPanel === this.popover_
        )
      );
    document
      .querySelectorAll<HTMLElement>("[data-popover]")
      .forEach((button) =>
        button.setAttribute(
          "aria-expanded",
          String(button.dataset.popover === this.popover_)
        )
      );
  }

  /** The timeline shows for an animation, or on demand. */
  initTimeline_(): void {
    $.subscribe(Events.NEW_DRAWING, () => {
      this.timelineChoice_ = null;
      this.updateTimeline_();
    });
    $.subscribe(Events.PISKEL_RESET, () => this.updateTimeline_());
    this.updateTimeline_();
  }

  updateTimeline_(): void {
    const frames = app.piskelController?.getPiskel().getLayerAt(0)?.size() ?? 1;
    const isShown = this.timelineChoice_ ?? frames > 1;
    document.body.classList.toggle(TIMELINE_HIDDEN_CLASS, !isShown);
    Dom.getElement<HTMLElement>("[data-topbar-action=timeline]").setAttribute(
      "aria-pressed",
      String(isShown)
    );
  }

  showTab_(name: string): void {
    const panels = document.querySelectorAll<HTMLElement>("[data-panel]");
    const exists = Array.from(panels).some((p) => p.dataset.panel === name);
    const shown = exists ? name : DEFAULT_TAB;
    panels.forEach((panel) =>
      panel.classList.toggle("active", panel.dataset.panel === shown)
    );
    document
      .querySelectorAll<HTMLElement>("[data-panel-tab]")
      .forEach((tab) =>
        tab.setAttribute(
          "aria-selected",
          String(tab.dataset.panelTab === shown)
        )
      );
    localStorage.setItem(TAB_KEY, shown);
  }

  /**
   * Safari zooms the whole page on a pinch outside the drawing, whatever the
   * viewport says.
   */
  initTouch_(): void {
    document.addEventListener("gesturestart", (evt) => evt.preventDefault(), {
      passive: false
    });
  }
}
