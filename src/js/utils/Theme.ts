import { UserSettings } from "@/utils/UserSettings";

const STORAGE_KEY = "pixeltools.theme";
const LIGHT_CLASS = "theme-light";

export type ThemeName = "dark" | "light";

/** Around the drawing and behind the top bar. Same values in variables.css. */
const CANVAS_COLORS: Record<ThemeName, string> = {
  dark: "#1c1c1e",
  light: "#dedcd8"
};
const BAR_COLORS: Record<ThemeName, string> = {
  dark: "#242426",
  light: "#f7f6f3"
};

/** The checkerboard behind the drawing, unless the user picked another one. */
const CHECKERBOARDS: Record<ThemeName, string> = {
  dark: "lowcont-dark-canvas-background",
  light: "lowcont-light-canvas-background"
};

const current = (): ThemeName =>
  document.documentElement.classList.contains(LIGHT_CLASS) ? "light" : "dark";

let canvasColor = CANVAS_COLORS[current()];

/**
 * The dark theme, or the light one. A script in index.html applies the saved
 * choice before the first paint.
 */
export const Theme: {
  get(): ThemeName;
  set(theme: ThemeName): void;
  toggle(): void;
  getCanvasColor(): string;
} = {
  get: current,

  set(theme: ThemeName): void {
    const previous = current();
    document.documentElement.classList.toggle(LIGHT_CLASS, theme === "light");
    canvasColor = CANVAS_COLORS[theme];
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", BAR_COLORS[theme]);
    if (
      previous !== theme &&
      UserSettings.get(UserSettings.CANVAS_BACKGROUND) ===
        CHECKERBOARDS[previous]
    ) {
      UserSettings.set(UserSettings.CANVAS_BACKGROUND, CHECKERBOARDS[theme]);
    }
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (_e) {
      // Without storage, the choice lasts until the page closes.
    }
  },

  toggle(): void {
    Theme.set(current() === "light" ? "dark" : "light");
  },

  /** The color around the sprite, painted by the canvas renderers. */
  getCanvasColor(): string {
    return canvasColor;
  }
};
