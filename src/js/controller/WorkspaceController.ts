import { Events } from "@/Events";
import { app } from "@/app";
import type { DrawingStatus } from "@/service/DrawingsService";
import { I18n } from "@/i18n/I18n";
import { Dom } from "@/utils/Dom";
import { editInPlace } from "@/utils/editInPlace";
import { assertInitialized } from "@/utils/core";

const TAB_KEY = "pixeltools.workspace.tab";
const PANEL_HIDDEN_KEY = "pixeltools.workspace.panelHidden";
const PANEL_HIDDEN_CLASS = "panel-hidden";
const DEFAULT_TAB = "colors";

const STATUS_LABELS: Record<DrawingStatus, string> = {
  saved: "Saved",
  pending: "Saving…",
  failed: "Not saved"
};

/**
 * What surrounds the drawing on a tablet or a computer: the top bar (undo,
 * redo, name of the drawing), and the panels, one tab at a time.
 */
export class WorkspaceController {
  init(): void {
    Dom.getElement<HTMLElement>("#topbar").addEventListener("click", (evt) => {
      const button = (evt.target as HTMLElement).closest<HTMLElement>(
        "[data-topbar-action]"
      );
      const history = assertInitialized(app.historyService, "historyService");
      if (button?.dataset.topbarAction === "undo") {
        history.undo();
      } else if (button?.dataset.topbarAction === "redo") {
        history.redo();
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

    this.initPanels_();
    this.initTouch_();
  }

  initPanels_(): void {
    const column = Dom.getElement<HTMLElement>(".right-column");
    column.addEventListener("click", (evt) => {
      const tab = (evt.target as HTMLElement).closest<HTMLElement>(
        "[data-panel-tab]"
      );
      if (tab) {
        this.showTab_(tab.dataset.panelTab ?? DEFAULT_TAB);
      }
    });
    this.showTab_(localStorage.getItem(TAB_KEY) ?? DEFAULT_TAB);

    const toggle = Dom.getElement<HTMLElement>("[data-workspace-action=panel]");
    const setHidden = (hidden: boolean) => {
      document.body.classList.toggle(PANEL_HIDDEN_CLASS, hidden);
      toggle.setAttribute("aria-pressed", String(!hidden));
      localStorage.setItem(PANEL_HIDDEN_KEY, hidden ? "1" : "");
    };
    setHidden(localStorage.getItem(PANEL_HIDDEN_KEY) === "1");
    toggle.addEventListener("click", () =>
      setHidden(!document.body.classList.contains(PANEL_HIDDEN_CLASS))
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
