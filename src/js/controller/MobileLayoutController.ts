import { Events } from "@/Events";
import { app } from "@/app";
import { Dom } from "@/utils/Dom";
import { assertInitialized } from "@/utils/core";

/**
 * Screens at most this wide, or short touch screens held in landscape, use the
 * mobile layout: a top bar, the drawing tools in a bottom bar, and the frames,
 * the side panels and the settings in drawers that open on demand.
 */
const MOBILE_QUERY =
  "(max-width: 700px), (pointer: coarse) and (max-height: 540px)";

const MOBILE_CLASS = "mobile-layout";

/** The layout of tablets and computers: see workspace.css. */
const WORKSPACE_CLASS = "workspace-layout";

const TOOLS_OPEN_CLASS = "mobile-tools-open";

/** localStorage key set once the touch gestures tip was dismissed. */
const TIP_SEEN_KEY = "pixeltools.mobileTipSeen";

type Drawer = "frames" | "panels" | "settings";

const DRAWER_CLASSES: Record<Drawer, string> = {
  frames: "mobile-frames-open",
  panels: "mobile-panels-open",
  settings: "mobile-settings-open"
};

export class MobileLayoutController {
  mediaQuery: MediaQueryList | undefined;
  colorStrip: HTMLElement | null = null;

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

    this.initToolsToggle_();
    this.initZoomControls_();
    this.initPenSizeCycle_();
    this.initColorStrip_();
    this.initTip_();
  }

  /**
   * Buttons on the right edge of the drawing: zoom in, zoom out, move (one
   * finger then pans instead of drawing) and fit the drawing to the screen.
   * Holding + or - keeps zooming.
   */
  initZoomControls_(): void {
    const controls = Dom.getElement<HTMLElement>("#mobile-zoom-controls");
    const drawing = () =>
      assertInitialized(app.drawingController, "drawingController");
    let repeatTimer: number | undefined;
    const stopRepeat = () => {
      window.clearTimeout(repeatTimer);
      repeatTimer = undefined;
    };
    const repeatZoom = (direction: number, delay: number) => {
      drawing().zoomAtCenter(direction);
      repeatTimer = window.setTimeout(() => repeatZoom(direction, 90), delay);
    };
    controls.addEventListener("pointerdown", (evt) => {
      const button = (evt.target as HTMLElement).closest<HTMLElement>(
        "[data-zoom-action]"
      );
      if (!button) {
        return;
      }
      evt.preventDefault();
      const action = button.dataset.zoomAction;
      if (action === "in" || action === "out") {
        stopRepeat();
        repeatZoom(action === "in" ? 1 : -1, 400);
      } else if (action === "hand") {
        const enabled = !drawing().handMode;
        drawing().setHandMode(enabled);
        button.classList.toggle("active", enabled);
        button.setAttribute("aria-pressed", String(enabled));
      } else if (action === "fit") {
        drawing().fitToScreen();
      }
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
      controls.addEventListener(type, stopRepeat);
    }
    // No double-tap zoom of the page or long-press menu on the buttons.
    controls.addEventListener("contextmenu", (evt) => evt.preventDefault());
  }

  /** The dotted button at the end of the tools row opens every tool as a grid. */
  initToolsToggle_(): void {
    Dom.getElement<HTMLElement>("#mobile-tools-toggle").addEventListener(
      "click",
      () => {
        const open = !document.body.classList.contains(TOOLS_OPEN_CLASS);
        this.closeDrawers_();
        document.body.classList.toggle(TOOLS_OPEN_CLASS, open);
        if (!open) {
          this.scrollSelectedToolIntoView_();
        }
      }
    );
    // Picking a tool in the grid closes it.
    Dom.getElement<HTMLElement>("#tools-container").addEventListener(
      "click",
      (evt) => {
        const tool = (evt.target as HTMLElement).closest(".tool-icon");
        if (tool && !tool.classList.contains("mirror-mode-toggle")) {
          this.closeTools_();
        }
      }
    );
    $.subscribe(Events.TOOL_SELECTED, () => {
      if (MobileLayoutController.isActive()) {
        window.setTimeout(() => this.scrollSelectedToolIntoView_(), 0);
      }
    });
  }

  /**
   * The tools row only shows the current pen size: tapping it moves to the
   * next one: the square sizes, then the round ones, then back to the first.
   * The open grid shows them all.
   */
  initPenSizeCycle_(): void {
    const container = Dom.getElement<HTMLElement>(".pen-size-container");
    container.addEventListener(
      "click",
      (evt) => {
        if (
          !MobileLayoutController.isActive() ||
          document.body.classList.contains(TOOLS_OPEN_CLASS)
        ) {
          return;
        }
        evt.preventDefault();
        evt.stopImmediatePropagation();
        const options = Array.from(
          container.querySelectorAll<HTMLElement>(".pen-size-option")
        );
        const current = options.findIndex((option) =>
          option.classList.contains("selected")
        );
        const next = options[(current + 1) % options.length];
        const penSizeService = assertInitialized(
          app.penSizeService,
          "penSizeService"
        );
        penSizeService.setPenShape(
          next.closest(".pen-size-round") ? "round" : "square"
        );
        penSizeService.setPenSize(Number(next.dataset.size));
      },
      { capture: true }
    );
  }

  closeTools_(): void {
    if (document.body.classList.contains(TOOLS_OPEN_CLASS)) {
      document.body.classList.remove(TOOLS_OPEN_CLASS);
      this.scrollSelectedToolIntoView_();
    }
  }

  scrollSelectedToolIntoView_(): void {
    const tool = document.querySelector<HTMLElement>(
      "#tool-section .tool-icon.selected"
    );
    const bar = document.querySelector<HTMLElement>("#tool-section");
    if (!tool || !bar || !MobileLayoutController.isActive()) {
      return;
    }
    const toolBox = tool.getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    const visibleRight = barBox.right - 56;
    if (toolBox.left < barBox.left || toolBox.right > visibleRight) {
      bar.scrollLeft +=
        toolBox.left - barBox.left - (visibleRight - barBox.left) / 2;
    }
  }

  /**
   * The palette strip mirrors the swatches of the palette panel, which keeps
   * them up to date (palette change, ramp size, selected colors).
   */
  initColorStrip_(): void {
    this.colorStrip = Dom.getElement<HTMLElement>("#mobile-color-strip");
    const source = document.querySelector<HTMLElement>(".palettes-list-colors");
    if (!source) {
      return;
    }
    let pending = false;
    const render = () => {
      if (!pending) {
        pending = true;
        window.requestAnimationFrame(() => {
          pending = false;
          this.renderColorStrip_(source);
        });
      }
    };
    new MutationObserver(render).observe(source, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"]
    });
    this.renderColorStrip_(source);
    this.scrollPrimaryColorIntoView_();

    this.colorStrip.addEventListener("click", (evt) => {
      const swatch = (evt.target as HTMLElement).closest<HTMLElement>(
        ".mobile-color"
      );
      if (swatch?.dataset.color) {
        $.publish(Events.SELECT_PRIMARY_COLOR, [swatch.dataset.color]);
      }
    });
  }

  renderColorStrip_(source: HTMLElement): void {
    const strip = assertInitialized(this.colorStrip, "colorStrip");
    const ramps = source.querySelectorAll<HTMLElement>(".palettes-list-ramp");
    if (ramps.length === 0) {
      strip.innerHTML = '<span class="mobile-color-strip-empty"></span>';
      (strip.firstChild as HTMLElement).textContent = (
        source.textContent || ""
      ).trim();
      return;
    }
    const html: string[] = [];
    ramps.forEach((ramp) => {
      html.push('<div class="mobile-color-ramp">');
      ramp
        .querySelectorAll<HTMLElement>(".palettes-list-color")
        .forEach((color) => {
          const value = color.dataset.color || "";
          const classes = ["mobile-color"];
          if (color.classList.contains("palettes-list-primary-color")) {
            classes.push("primary");
          } else if (
            color.classList.contains("palettes-list-secondary-color")
          ) {
            classes.push("secondary");
          }
          html.push(
            `<div class="${classes.join(" ")}" data-color="${value}" style="background:${value}"></div>`
          );
        });
      html.push("</div>");
    });
    strip.innerHTML = html.join("");
  }

  scrollPrimaryColorIntoView_(): void {
    const strip = assertInitialized(this.colorStrip, "colorStrip");
    const primary = strip.querySelector<HTMLElement>(".mobile-color.primary");
    if (primary) {
      strip.scrollLeft = primary.offsetLeft - strip.clientWidth / 2;
    }
  }

  /** A one-time tip on the touch gestures, on the first visit on a phone. */
  initTip_(): void {
    const tip = Dom.getElement<HTMLElement>("#mobile-tip");
    let seen = true;
    try {
      seen = window.localStorage.getItem(TIP_SEEN_KEY) === "1";
    } catch (_e) {
      // No storage: don't show it on every visit.
    }
    if (seen || !MobileLayoutController.isTouchDevice()) {
      return;
    }
    tip.hidden = false;
    const close = () => {
      tip.hidden = true;
      try {
        window.localStorage.setItem(TIP_SEEN_KEY, "1");
      } catch (_e) {
        // Ignore.
      }
    };
    tip.querySelector("button")?.addEventListener("click", close);
    $.subscribe(Events.PISKEL_SAVE_STATE, () => {
      if (!tip.hidden) {
        window.setTimeout(close, 4000);
      }
    });
  }

  applyLayout_(): void {
    const isMobile = assertInitialized(this.mediaQuery, "mediaQuery").matches;
    document.body.classList.toggle(MOBILE_CLASS, isMobile);
    document.body.classList.toggle(WORKSPACE_CLASS, !isMobile);
    // The pen sizes: in the tools row, or beside the drawing.
    Dom.getElement<HTMLElement>(
      isMobile ? "#tool-section .vertical-centerer" : ".tool-options-size"
    ).prepend(Dom.getElement<HTMLElement>(".pen-size-container"));
    // The two colors: in the tools row, or over the palette.
    Dom.getElement<HTMLElement>(
      isMobile ? "#tool-section .vertical-centerer" : ".popover-colors-current"
    ).append(Dom.getElement<HTMLElement>(".palette-wrapper"));
    if (!isMobile) {
      this.closeDrawers_();
      document.body.classList.remove(TOOLS_OPEN_CLASS);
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
    if (document.body.classList.contains(TOOLS_OPEN_CLASS)) {
      return true;
    }
    return Object.values(DRAWER_CLASSES).some((className) =>
      document.body.classList.contains(className)
    );
  }

  closeDrawers_(): void {
    document.body.classList.remove(TOOLS_OPEN_CLASS);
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
