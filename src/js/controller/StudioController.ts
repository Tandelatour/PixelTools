import { Events } from "@/Events";
import { PlantCreatorController } from "@/controller/PlantCreatorController";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { I18n } from "@/i18n/I18n";
import {
  buildFrame,
  buildFrames,
  chooseInState,
  CREATOR_FRAMES,
  IDLE_FPS,
  WALK_FPS,
  CREATOR_HEIGHT,
  CREATOR_WIDTH,
  type CreatorGroup,
  type CreatorLibrary,
  type CreatorState,
  creatorGroups,
  creatorPalette,
  DEFAULT_STATE,
  fixState,
  isGroupUseful,
  indexLibrary,
  type LayeredGrid,
  mergedColors,
  NONE,
  randomState,
  upgradeState
} from "@/model/creator/CharacterCreator";
import {
  characterFrames,
  createCharacterPiskel
} from "@/model/creator/CharacterPiskel";
import { SpritePresets } from "@/model/piskel/SpritePresets";
import type { CharacterLibraryService } from "@/service/CharacterLibraryService";
import { BlobUtils } from "@/utils/BlobUtils";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { Environment } from "@/utils/Environment";
import { FileUtils } from "@/utils/FileUtils";
import { assertInitialized, escapeHtml } from "@/utils/core";

const STATE_KEY = "pixeltools.creator.state";
const BACKGROUND_KEY = "pixeltools.creator.background";
const BACKGROUNDS: [string, string][] = [
  ["grass", "Grass"],
  ["check", "Checkerboard"],
  ["night", "Night"]
];
/** Pieces shown with the whole head; the others are zoomed on the face. */
const HEAD_PIECES = ["cheveux", "barbe", "oreilles", "capuche"];
const FACE_PIECES = ["yeux", "sourcils", "bouche", "nez", "joues", "lunettes"];
/** Part of the 32×48 drawing shown in a piece's thumbnail: x, y, w, h. */
const cropOf = (category: string): [number, number, number, number] =>
  HEAD_PIECES.includes(category)
    ? [0, 0, 32, 32]
    : FACE_PIECES.includes(category)
      ? [7, 7, 18, 14]
      : [0, 0, 32, 48];

/**
 * The tabs of the creator, with the groups each one shows. A group in none
 * of them (a category the user added to the library) goes in the last but
 * one, with the glasses.
 */
const TABS: [string, string, string[]][] = [
  ["corps", "Body", ["race", "epaules", "taille", "poitrine", "peau", "linge"]],
  [
    "visage",
    "Face",
    ["yeux", "sourcils", "bouche", "nez", "joues", "oreilles"]
  ],
  ["cheveux", "Hair", ["cheveux", "couleur", "barbe"]],
  [
    "tenue",
    "Outfit",
    [
      "tenue",
      "tenue-couleur",
      "haut",
      "haut-couleur",
      "pantalon",
      "pantalon-couleur",
      "capuche",
      "capuche-couleur"
    ]
  ],
  ["extras", "Extras", ["lunettes"]],
  ["animation", "Animation", ["direction", "anim", "respiration", "envoi"]]
];
const tabOf = (key: string): string =>
  TABS.find(([, , keys]) => keys.includes(key))?.[0] ?? "extras";

type Screen = "home" | "creator" | "plants";

/**
 * The Studio: a home screen leading to the tools (the editor, the character
 * creator, the library), and the character creator itself.
 */
export class StudioController {
  piskelController: PublicPiskelController;
  libraryService: CharacterLibraryService;
  root_: HTMLElement | undefined;
  plantCreator_: PlantCreatorController | undefined;
  library_: CreatorLibrary = new Map();
  groups_: CreatorGroup[] = [];
  state_: CreatorState = { ...DEFAULT_STATE };
  frames_: LayeredGrid[] = [];
  /** The colors of each frame, kept for the animation. */
  colors_: string[][][] = [];
  /** The tabs whose thumbnails show the current character. */
  drawnTabs_: Set<string> = new Set();
  current_ = 0;
  tab_: string = TABS[0][0];
  playing_ = true;
  timer_: number | undefined;

  constructor(
    piskelController: PublicPiskelController,
    libraryService: CharacterLibraryService
  ) {
    this.piskelController = piskelController;
    this.libraryService = libraryService;
  }

  init(): void {
    this.root_ = Dom.getElement<HTMLElement>("#studio");
    // The document translation leaves aria-label attributes alone.
    this.root_
      .querySelectorAll<HTMLElement>("[aria-label]")
      .forEach((el) =>
        el.setAttribute(
          "aria-label",
          I18n.t(el.getAttribute("aria-label") ?? "")
        )
      );
    this.state_ = readState();
    this.playing_ = !window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;

    this.plantCreator_ = new PlantCreatorController(
      this.piskelController,
      Dom.getElement<HTMLElement>('[data-studio-screen="plants"]', this.root_),
      () => this.hide()
    );
    this.root_.addEventListener("click", this.onClick_.bind(this));
    document
      .querySelectorAll(".studio-home-button")
      .forEach((button) =>
        button.addEventListener("click", () => this.show("home"))
      );
    document.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape" && this.isVisible()) {
        if (this.screen_() !== "home") {
          this.show("home");
        } else {
          this.hide();
        }
      }
    });
    $.subscribe(Events.CHARACTER_LIBRARY_CHANGED, () => {
      if (this.isVisible() && this.screen_() === "creator") {
        this.loadLibrary_();
      }
    });

    const background = localStorage.getItem(BACKGROUND_KEY) ?? "grass";
    this.setBackground_(background);
    this.el_(".studio-play").setAttribute(
      "aria-pressed",
      String(this.playing_)
    );

    if (!Environment.isIntegrationTest()) {
      this.show("home");
    }
  }

  isVisible(): boolean {
    return !this.root().hidden;
  }

  root(): HTMLElement {
    return assertInitialized(this.root_, "studio");
  }

  /** Show the home screen or the character creator. */
  show(screen: Screen): void {
    const root = this.root();
    root.hidden = false;
    document.body.classList.add("studio-open");
    root.querySelectorAll<HTMLElement>("[data-studio-screen]").forEach((el) => {
      el.hidden = el.dataset.studioScreen !== screen;
    });
    if (screen === "creator") {
      this.loadLibrary_();
    } else if (screen === "plants") {
      this.stop_();
      this.plantCreator_?.show();
    } else {
      this.stop_();
      this.plantCreator_?.drawPreview(this.el_(".plant-tile-preview"));
      this.drawHomePreview_();
    }
    const focus = root.querySelector<HTMLElement>(
      `[data-studio-screen="${screen}"] [data-studio-focus]`
    );
    focus?.focus();
  }

  /** Back to the editor. */
  hide(): void {
    this.root().hidden = true;
    document.body.classList.remove("studio-open");
    this.stop_();
  }

  screen_(): Screen {
    const screens: Screen[] = ["creator", "plants"];
    return (
      screens.find(
        (screen) => !this.el_(`[data-studio-screen="${screen}"]`).hidden
      ) ?? "home"
    );
  }

  el_<T extends HTMLElement = HTMLElement>(selector: string): T {
    return Dom.getElement<T>(selector, this.root());
  }

  onClick_(evt: MouseEvent): void {
    const target = evt.target as HTMLElement;
    const action = target.closest<HTMLElement>("[data-studio-action]");
    if (action) {
      this.onAction_(action.dataset.studioAction ?? "");
      return;
    }
    const tab = target.closest<HTMLElement>("[data-tab]");
    if (tab) {
      this.showTab_(tab.dataset.tab ?? TABS[0][0]);
      this.drawThumbnails_();
      return;
    }
    const choice = target.closest<HTMLElement>("[data-key]");
    if (choice?.dataset.key !== undefined) {
      this.choose_(choice.dataset.key, choice.dataset.value ?? NONE);
      return;
    }
    const pose = target.closest<HTMLElement>("[data-pose]");
    if (pose) {
      this.current_ = Number(pose.dataset.pose);
      this.setPlaying_(false);
      this.showFrame_();
      return;
    }
    const background = target.closest<HTMLElement>("[data-background]");
    if (background) {
      this.setBackground_(background.dataset.background ?? "grass");
    }
  }

  onAction_(action: string): void {
    switch (action) {
      case "draw":
        this.hide();
        break;
      case "creator":
        this.show("creator");
        break;
      case "plants":
        this.show("plants");
        break;
      case "decors":
        this.hide();
        $.publish(Events.DIALOG_SHOW, { dialogId: "decor-library" });
        break;
      case "library":
        this.hide();
        $.publish(Events.DIALOG_SHOW, { dialogId: "character-library" });
        break;
      case "home":
        this.show("home");
        break;
      case "random":
        this.setState_(randomState(this.state_, this.groups_, Math.random));
        break;
      case "reset":
        this.setState_(fixState(DEFAULT_STATE, this.groups_));
        break;
      case "play":
        this.setPlaying_(!this.playing_);
        break;
      case "open":
        this.openInEditor_();
        break;
      case "export":
        this.exportPng_();
        break;
    }
  }

  async loadLibrary_(): Promise<void> {
    const entries = await this.libraryService.list();
    this.library_ = indexLibrary(entries);
    this.groups_ = creatorGroups(this.library_);
    this.state_ = fixState(this.state_, this.groups_);
    this.renderOptions_();
    this.rebuild_();
  }

  choose_(key: string, value: string): void {
    this.setState_(chooseInState(this.state_, this.groups_, key, value));
  }

  setState_(state: CreatorState): void {
    this.state_ = state;
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Private browsing: the character is simply not kept.
    }
    this.rebuild_();
  }

  /** The tabs, and the choice buttons with the thumbnails of the pieces. */
  renderOptions_(): void {
    const tabs = TABS.map(
      ([tab, label]) =>
        `<button type="button" class="studio-tab" role="tab" data-tab="${tab}">${escapeHtml(I18n.t(label))}</button>`
    ).join("");
    const html = this.groups_
      .map((group) => {
        const title = `<h3 class="studio-group-title">${escapeHtml(I18n.t(group.label))}</h3>`;
        const buttons = group.choices
          .map((choice) => {
            const label = escapeHtml(I18n.t(choice.label));
            const data = `data-key="${escapeHtml(group.key)}" data-value="${escapeHtml(choice.value)}"`;
            if (group.kind === "swatches") {
              const original = choice.color ? "" : " studio-swatch-original";
              return `<button type="button" class="studio-swatch${original}" ${data} title="${label}" aria-label="${label}"${choice.color ? ` style="background:${choice.color}"` : ""}></button>`;
            }
            if (group.kind === "pieces") {
              const [, , w, h] = cropOf(group.category ?? "");
              return `<button type="button" class="studio-piece" ${data}><canvas width="${w}" height="${h}" style="aspect-ratio:${w}/${h}"></canvas><span>${label}</span></button>`;
            }
            return `<button type="button" class="studio-chip" ${data}>${label}</button>`;
          })
          .join("");
        const list =
          group.kind === "pieces" ? "studio-pieces" : "studio-choice-row";
        return `<div class="studio-group" data-group-tab="${tabOf(group.key)}" data-group="${escapeHtml(group.key)}">${title}<div class="${list}">${buttons}</div></div>`;
      })
      .join("");
    this.el_(".studio-options").innerHTML =
      `<div class="studio-tabs" role="tablist">${tabs}</div><div class="studio-panel">${html}</div>`;
    this.showTab_(this.tab_);
  }

  /** Show the groups of one tab. */
  showTab_(tab: string): void {
    this.tab_ = tab;
    this.root()
      .querySelectorAll<HTMLElement>("[data-tab]")
      .forEach((button) =>
        button.setAttribute("aria-selected", String(button.dataset.tab === tab))
      );
    this.root()
      .querySelectorAll<HTMLElement>("[data-group-tab]")
      .forEach((group) => {
        group.hidden =
          group.dataset.groupTab !== tab ||
          !isGroupUseful(this.state_, group.dataset.group ?? "");
      });
  }

  /** Rebuild the 8 frames, the thumbnails and the pressed buttons. */
  rebuild_(): void {
    const palette = creatorPalette(this.state_);
    this.root()
      .querySelectorAll<HTMLElement>("[data-key]")
      .forEach((button) => {
        const key = button.dataset.key ?? "";
        button.setAttribute(
          "aria-pressed",
          String(this.state_[key] === button.dataset.value)
        );
      });
    // The color of a garment shows up with the garment.
    this.showTab_(this.tab_);
    this.drawnTabs_.clear();
    this.drawThumbnails_();

    this.frames_ = buildFrames(this.state_, this.library_);
    this.colors_ = this.frames_.map((frame) => mergedColors(frame, palette));
    const strip = this.el_(".studio-strip");
    if (!strip.children.length) {
      strip.innerHTML = Array.from(
        { length: CREATOR_FRAMES },
        (_, i) =>
          `<button type="button" data-pose="${i}" aria-label="${escapeHtml(I18n.t("Pose"))} ${i + 1}"><canvas width="${CREATOR_WIDTH}" height="${CREATOR_HEIGHT}"></canvas></button>`
      ).join("");
    }
    const used = new Set<string>();
    strip.querySelectorAll("canvas").forEach((canvas, f) => {
      const colors = this.colors_[f];
      colors.forEach((row) => row.forEach((c) => c && used.add(c)));
      Dom.getContext2d(canvas).clearRect(0, 0, canvas.width, canvas.height);
      drawColors(canvas, colors, 0, 0);
    });
    const count = this.el_(".studio-color-count");
    count.textContent = `${used.size} / 12`;
    count.classList.toggle("studio-too-many", used.size > 12);
    this.showFrame_();
    this.restart_();
  }

  /**
   * Draw the thumbnails of the open tab, unless they are up to date. Those
   * of the other tabs wait until their tab is opened.
   */
  drawThumbnails_(): void {
    if (!this.library_.size || this.drawnTabs_.has(this.tab_)) {
      return;
    }
    this.drawnTabs_.add(this.tab_);
    const palette = creatorPalette(this.state_);
    // Pieces are shown from the front.
    const base: CreatorState = {
      ...this.state_,
      anim: "attente",
      direction: "face"
    };
    this.root()
      .querySelectorAll<HTMLElement>(
        `[data-group-tab="${this.tab_}"] .studio-piece`
      )
      .forEach((button) => {
        const key = button.dataset.key ?? "";
        const canvas = button.querySelector("canvas");
        if (!canvas) {
          return;
        }
        // The piece on the current character, without the other pieces of
        // its kind.
        const value = button.dataset.value ?? NONE;
        const state = chooseInState(base, this.groups_, key, value);
        const frame = buildFrame(state, this.library_, 0);
        const [x, y] = cropOf(key);
        const context = Dom.getContext2d(canvas);
        context.clearRect(0, 0, canvas.width, canvas.height);
        drawColors(canvas, mergedColors(frame, palette), -x, -y);
      });
  }

  showFrame_(): void {
    if (!this.frames_.length) {
      return;
    }
    const big = this.el_<HTMLCanvasElement>(".studio-big");
    Dom.getContext2d(big).clearRect(0, 0, big.width, big.height);
    drawColors(big, this.colors_[this.current_], 0, 0);
    this.root()
      .querySelectorAll("[data-pose]")
      .forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === this.current_))
      );
  }

  setPlaying_(playing: boolean): void {
    this.playing_ = playing;
    const button = this.el_(".studio-play");
    button.setAttribute("aria-pressed", String(playing));
    button.textContent = I18n.t(playing ? "Pause" : "Play");
    this.restart_();
  }

  restart_(): void {
    this.stop_();
    if (this.playing_ && this.isVisible() && this.screen_() === "creator") {
      const fps = this.state_.anim === "marche" ? WALK_FPS : IDLE_FPS;
      this.timer_ = window.setInterval(() => {
        this.current_ = (this.current_ + 1) % CREATOR_FRAMES;
        this.showFrame_();
      }, 1000 / fps);
    }
  }

  stop_(): void {
    if (this.timer_ !== undefined) {
      window.clearInterval(this.timer_);
      this.timer_ = undefined;
    }
  }

  setBackground_(background: string): void {
    const scene = this.el_(".studio-scene");
    BACKGROUNDS.forEach(([name]) =>
      scene.classList.toggle("studio-bg-" + name, name === background)
    );
    this.root()
      .querySelectorAll<HTMLElement>("[data-background]")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.background === background)
        )
      );
    localStorage.setItem(BACKGROUND_KEY, background);
  }

  /** The last character made, on the home screen's creator tile. */
  async drawHomePreview_(): Promise<void> {
    const canvas = this.root().querySelector<HTMLCanvasElement>(
      ".studio-tile-preview"
    );
    if (!canvas) {
      return;
    }
    const library = indexLibrary(await this.libraryService.list());
    const state = fixState(this.state_, creatorGroups(library));
    const frame = buildFrame(
      { ...state, anim: "attente", direction: "face" },
      library,
      0
    );
    Dom.getContext2d(canvas).clearRect(0, 0, canvas.width, canvas.height);
    drawColors(canvas, mergedColors(frame, creatorPalette(state)), 0, 0);
  }

  /**
   * Download the character as a sprite sheet at its real size: a row of 8
   * frames per direction. The sprite in the editor is left alone.
   */
  exportPng_(): void {
    if (!this.library_.size) {
      return;
    }
    const palette = creatorPalette(this.state_);
    const frames = characterFrames(this.state_, this.library_);
    const canvas = CanvasUtils.createCanvas(
      CREATOR_WIDTH * CREATOR_FRAMES,
      CREATOR_HEIGHT * (frames.length / CREATOR_FRAMES)
    );
    frames.forEach((frame, i) =>
      drawColors(
        canvas,
        mergedColors(frame, palette),
        (i % CREATOR_FRAMES) * CREATOR_WIDTH,
        Math.floor(i / CREATOR_FRAMES) * CREATOR_HEIGHT
      )
    );
    const { anim, direction, envoi } = this.state_;
    const view = envoi === "toutes" ? "4-directions" : direction;
    const fileName = `personnage-${anim}-${view}.png`;
    BlobUtils.canvasToBlob(canvas, (blob) =>
      FileUtils.downloadAsFile(blob, fileName)
    );
    $.publish(Events.SHOW_NOTIFICATION, [
      { content: I18n.t("Character exported: ") + fileName, hideDelay: 3000 }
    ]);
  }

  /** Replace the sprite with the character, one layer per piece. */
  openInEditor_(): void {
    if (
      !window.confirm(
        I18n.t(
          "This will replace your current animation, are you sure you want to continue?"
        )
      )
    ) {
      return;
    }
    const piskel = createCharacterPiskel(
      this.state_,
      this.library_,
      I18n.t("Character")
    );
    this.piskelController.setPiskel(piskel);
    const human = SpritePresets.get("human");
    if (human) {
      SpritePresets.applyGrid(human);
    }
    this.hide();
    $.publish(Events.SHOW_NOTIFICATION, [
      {
        content: I18n.t("The character is in the editor: one layer per piece."),
        hideDelay: 3000
      }
    ]);
  }
}

/** The character kept from the last visit, or the default one. */
const readState = (): CreatorState => {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(STATE_KEY) ?? "null"
    );
    if (saved && typeof saved === "object") {
      const state: CreatorState = { ...DEFAULT_STATE };
      for (const [key, value] of Object.entries(saved)) {
        if (typeof value === "string") {
          state[key] = value;
        }
      }
      return upgradeState(state);
    }
  } catch {
    // A broken saved character: start from the default one.
  }
  return { ...DEFAULT_STATE };
};

/** Draw rows of colors ("" for empty) on a canvas, shifted by (dx, dy). */
const drawColors = function (
  canvas: HTMLCanvasElement,
  colors: string[][],
  dx: number,
  dy: number
): void {
  const context = Dom.getContext2d(canvas);
  colors.forEach((row, y) =>
    row.forEach((color, x) => {
      if (color) {
        context.fillStyle = color;
        context.fillRect(x + dx, y + dy, 1, 1);
      }
    })
  );
};
