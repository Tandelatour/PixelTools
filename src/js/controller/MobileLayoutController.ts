import { app } from "@/app";
import { Dom } from "@/utils/Dom";
import { assertInitialized } from "@/utils/core";

/**
 * Screens at most this wide, or short touch screens held in landscape, use the
 * mobile layout: a top bar, the drawing tools in a bottom bar, and the frames,
 * the side panels and the settings in drawers that open on demand.
 */
const MOBILE_QUERY =
  "(max-width: 820px), (pointer: coarse) and (max-height: 540px)";

const MOBILE_CLASS = "mobile-layout";

type Drawer = "frames" | "panels" | "settings";

const DRAWER_CLASSES: Record<Drawer, string> = {
  frames: "mobile-frames-open",
  panels: "mobile-panels-open",
  settings: "mobile-settings-open"
};

export class MobileLayoutController {
  mediaQuery: MediaQueryList | undefined;

  /** True when the mobile layout is active. */
  static isActive(): boolean {
    return document.body.classList.contains(MOBILE_CLASS);
  }

  /** True on devices whose main input is a finger. */
  static isTouchDevice(): boolean {
    return window.matchMedia("(pointer: coarse)").matches;
  }

  init(): void {
    this.mediaQuery = window.matchMedia(MOBILE_QUERY);
    this.applyLayout_();
    this.mediaQuery.addEventListener("change", () => this.applyLayout_());

    const toolbar = Dom.getElement<HTMLElement>("#mobile-toolbar");
    toolbar.addEventListener("click", (evt) => {
      const button = (evt.target as HTMLElement).closest<HTMLElement>(
        "[data-mobile-action]"
      );
      if (button) {
        this.onAction_(button.dataset.mobileAction || "");
      }
    });

    // Tapping the drawing area while a drawer is open only closes the drawer:
    // it doesn't draw. Registered before the drawing controller's listener.
    Dom.getElement<HTMLElement>("#drawing-canvas-container").addEventListener(
      "touchstart",
      (evt) => {
        if (this.isDrawerOpen_()) {
          evt.preventDefault();
          evt.stopImmediatePropagation();
          this.closeDrawers_();
        }
      },
      { passive: false, capture: true }
    );
  }

  applyLayout_(): void {
    const isMobile = assertInitialized(this.mediaQuery, "mediaQuery").matches;
    document.body.classList.toggle(MOBILE_CLASS, isMobile);
    if (!isMobile) {
      this.closeDrawers_();
    }
  }

  onAction_(action: string): void {
    if (action === "undo") {
      assertInitialized(app.historyService, "historyService").undo();
    } else if (action === "redo") {
      assertInitialized(app.historyService, "historyService").redo();
    } else if (
      action === "frames" ||
      action === "panels" ||
      action === "settings"
    ) {
      this.toggleDrawer_(action);
    }
  }

  toggleDrawer_(drawer: Drawer): void {
    const className = DRAWER_CLASSES[drawer];
    const wasOpen = document.body.classList.contains(className);
    this.closeDrawers_();
    if (!wasOpen) {
      document.body.classList.add(className);
    }
    this.updateButtons_();
  }

  isDrawerOpen_(): boolean {
    return Object.values(DRAWER_CLASSES).some((className) =>
      document.body.classList.contains(className)
    );
  }

  closeDrawers_(): void {
    for (const className of Object.values(DRAWER_CLASSES)) {
      document.body.classList.remove(className);
    }
    this.updateButtons_();
  }

  updateButtons_(): void {
    const buttons = document.querySelectorAll<HTMLElement>(
      "#mobile-toolbar [data-mobile-action]"
    );
    for (const button of buttons) {
      const action = button.dataset.mobileAction;
      const isOpen =
        (action === "frames" || action === "panels" || action === "settings") &&
        document.body.classList.contains(DRAWER_CLASSES[action]);
      button.classList.toggle("selected", isOpen);
    }
  }
}
