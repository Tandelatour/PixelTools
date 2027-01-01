import { Events } from "@/Events";
import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { I18n } from "@/i18n/I18n";
import { type DecorEntry, DecorLibrary } from "@/model/library/DecorLibrary";
import type { LibraryLink } from "@/model/library/LibraryLink";
import { MAP_GROUNDS, MAP_PLACES } from "@/model/library/MapLegend";
import { createDecorPiskel } from "@/model/library/DecorPiskel";
import {
  type DecorLibraryService,
  loadFrames
} from "@/service/DecorLibraryService";
import type { DriveStatus, DriveSyncService } from "@/service/DriveSyncService";
import { COSYRPG_V4_PALETTE_ID } from "@/service/palette/CosyRpgPaletteV4";
import { MAP_PALETTE_ID } from "@/service/palette/MapPalette";
import { selectPalette } from "@/service/palette/selectPalette";
import { FileUtils } from "@/utils/FileUtils";
import { FrameUtils } from "@/utils/FrameUtils";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { AbstractDialogController } from "./AbstractDialogController";
import { notify } from "./CharacterLibraryController";

const DRIVE_LABELS: Record<DriveStatus, string> = {
  off: "Drive: not connected. Your drawings stay on this device.",
  code: "Drive: type the code of your authentication app.",
  syncing: "Drive: saving…",
  synced: "Drive: everything is saved.",
  offline: "Drive: not reachable. The drawings will leave later.",
  failed: "Drive: something could not be saved. Try again."
};

const STATUS_LABELS = {
  todo: "To redraw",
  done: "Redrawn"
};

/** Grid of a map: a line per tile, or every 8 tiles when they are tiny. */
const mapGrid = (pixelsPerTile: number): number =>
  pixelsPerTile < 8 ? pixelsPerTile * 8 : pixelsPerTile;

/** File name of a decor's PNG: "campement-tente.png". */
export const decorFileName = function (entry: DecorEntry): string {
  return entry.id.replace("/", "-") + ".png";
};

/**
 * The decor library window: every decor of the game, the ones still to
 * redraw at 32 px and the ones done. A decor opens in the editor over its
 * enlarged model; the drawing then saves itself back here.
 */
export class DecorLibraryController extends AbstractDialogController {
  piskelController: PublicPiskelController;
  service: DecorLibraryService;
  entries: DecorEntry[] = [];
  selected: DecorEntry | null = null;

  constructor(piskelController: PublicPiskelController) {
    super();
    this.piskelController = piskelController;
    this.service = assertInitialized(
      app.decorLibraryService,
      "decorLibraryService"
    );
  }

  init(): void {
    super.init();
    this.setTitle(I18n.t("Decor library"));
    this.addEventListener(this.el_(".decor-library-open"), "click", () =>
      this.onOpen_()
    );
    this.addEventListener(this.el_(".decor-library-restore"), "click", () =>
      this.onRestore_()
    );
    this.addEventListener(this.el_(".decor-library-reset"), "click", () =>
      this.onReset_()
    );
    this.addEventListener(this.el_(".decor-library-download"), "click", () =>
      this.onDownload_()
    );
    this.addEventListener(this.el_(".decor-library-retouch"), "click", () =>
      this.onOpen_(true)
    );
    this.addEventListener(
      this.el_(".decor-library-drive"),
      "submit",
      (event: Event) => {
        event.preventDefault();
        this.onDrive_();
      }
    );
    this.addEventListener(
      this.el_(".decor-library-drive-logout"),
      "click",
      () => this.drive_().logout()
    );
    this.drive_().onStatus = (received) => {
      this.renderDrive_();
      if (received) {
        this.refresh_();
      }
    };
    this.renderDrive_();
    this.refresh_().then(() => this.drive_().sync());
  }

  destroy(): void {
    this.drive_().onStatus = null;
    super.destroy();
  }

  drive_(): DriveSyncService {
    return assertInitialized(app.driveSyncService, "driveSyncService");
  }

  renderDrive_(): void {
    const { status } = this.drive_();
    this.el_(".decor-library-drive-status").textContent = I18n.t(
      DRIVE_LABELS[status]
    );
    const connected = status !== "off" && status !== "code";
    this.el_(".decor-library-drive-button").textContent = I18n.t(
      connected ? "Update now" : "Connect to the drive"
    );
    this.el_(".decor-library-drive-logout").hidden = !connected;
    if (connected) {
      this.showLogin_(false);
    }
    this.el_(".decor-library-drive-code").hidden = status !== "code";
  }

  logins_(): HTMLInputElement[] {
    return [
      ...document.querySelectorAll<HTMLInputElement>(
        "#dialog-container .decor-library-drive-login"
      )
    ];
  }

  showLogin_(visible: boolean): void {
    this.logins_().forEach((input) => {
      input.hidden = !visible;
      input.disabled = !visible;
      if (!visible) {
        input.value = "";
      }
    });
  }

  /** The form: show the fields, then log in; once connected, synchronize. */
  async onDrive_(): Promise<void> {
    const drive = this.drive_();
    if (drive.status !== "off" && drive.status !== "code") {
      await drive.sync();
      return;
    }
    const [user, password] = this.logins_();
    if (user.hidden) {
      this.showLogin_(true);
      user.focus();
      return;
    }
    const code = this.el_(".decor-library-drive-code") as HTMLInputElement;
    const error = await drive.login(user.value, password.value, code.value);
    code.value = "";
    if (error) {
      notify(I18n.t(error));
    }
  }

  el_(selector: string): HTMLElement {
    return assertInitialized(
      document.querySelector<HTMLElement>("#dialog-container " + selector),
      selector
    );
  }

  /** The decor in the editor. */
  opened_(): (LibraryLink & { kind: "decor" }) | null {
    const link = app.drawingsService?.library.link;
    return link?.kind === "decor" ? link : null;
  }

  async refresh_(): Promise<void> {
    try {
      // The decor in the editor may still be to save.
      await app.drawingsService?.saveNow();
      this.entries = await this.service.list();
    } catch {
      notify(I18n.t("The decor library could not be opened."));
      return;
    }
    const keep = this.selected?.id ?? this.opened_()?.id;
    this.selected = this.entries.find((entry) => entry.id === keep) ?? null;
    this.render_();
  }

  render_(): void {
    const done = this.entries.filter((e) => e.status === "done").length;
    this.el_(".decor-library-progress").textContent =
      I18n.t("Redrawn: ") + done + " / " + this.entries.length;

    const opened = this.opened_();
    this.el_(".decor-library-opened").textContent = opened
      ? I18n.t("In the editor: ") +
        opened.name +
        ". " +
        (app.drawingsService?.library.problem ??
          I18n.t("Saved in the library by itself."))
      : "";
    this.el_(".decor-library-restore").hidden = !opened?.changed;

    const list = this.el_(".decor-library-list");
    list.innerHTML = "";
    const categories = [...new Set(this.entries.map((e) => e.category))];
    categories.forEach((category) => {
      const title = document.createElement("h4");
      title.className = "decor-library-category-title";
      title.textContent = category;
      const items = document.createElement("div");
      items.className = "decor-library-items";
      this.entries
        .filter((entry) => entry.category === category)
        .forEach((entry) => items.appendChild(this.renderItem_(entry)));
      list.append(title, items);
    });
    this.renderSelection_();
  }

  renderItem_(entry: DecorEntry): HTMLElement {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "decor-library-item";
    item.dataset.id = entry.id;
    item.dataset.testId = "decor-library-item";
    item.classList.toggle("selected", entry.id === this.selected?.id);

    const image = document.createElement("img");
    image.alt = "";
    image.src = entry.drawing ? entry.drawing.frames[0] : entry.frames[0];
    const name = document.createElement("span");
    name.className = "decor-library-item-name";
    name.textContent = entry.name;
    const size = DecorLibrary.currentSize(entry);
    const info = document.createElement("span");
    info.className = "decor-library-item-size";
    info.textContent = size.width + "×" + size.height;
    const status = document.createElement("span");
    status.className = "decor-library-status " + entry.status;
    status.dataset.testId = "decor-library-status";
    status.textContent = I18n.t(STATUS_LABELS[entry.status]);
    item.append(image, name, info, status);

    item.addEventListener("click", () => {
      this.selected = entry;
      this.el_(".decor-library-list")
        .querySelectorAll(".decor-library-item")
        .forEach((el) => el.classList.toggle("selected", el === item));
      this.renderSelection_();
    });
    item.addEventListener("dblclick", () => this.onOpen_());
    return item;
  }

  renderSelection_(): void {
    const entry = this.selected;
    (this.el_(".decor-library-open") as HTMLButtonElement).disabled = !entry;
    (this.el_(".decor-library-reset") as HTMLButtonElement).disabled =
      entry?.status !== "done";
    (this.el_(".decor-library-download") as HTMLButtonElement).disabled =
      entry?.status !== "done";
    (this.el_(".decor-library-retouch") as HTMLButtonElement).disabled =
      !entry ||
      entry.status === "done" ||
      entry.map !== undefined ||
      DecorLibrary.scale(entry) !== 1;
    this.renderLegend_(entry?.map !== undefined);
    this.el_(".decor-library-selection").textContent = entry?.map
      ? entry.name +
        " (" +
        Math.round(DecorLibrary.currentSize(entry).width / entry.map) +
        "×" +
        Math.round(DecorLibrary.currentSize(entry).height / entry.map) +
        I18n.t(" tiles, pixels per tile: ") +
        entry.map +
        ")"
      : entry
        ? entry.category +
          " – " +
          entry.name +
          " (" +
          entry.width +
          "×" +
          entry.height +
          " → " +
          DecorLibrary.targetSize(entry).width +
          "×" +
          DecorLibrary.targetSize(entry).height +
          ")"
        : I18n.t("Pick a decor");
  }

  /** What each color of a map means. */
  renderLegend_(visible: boolean): void {
    const legend = this.el_(".decor-library-legend");
    legend.hidden = !visible;
    legend.innerHTML = "";
    if (!visible) {
      return;
    }
    [...MAP_GROUNDS, ...MAP_PLACES].forEach(({ name, color }) => {
      const item = document.createElement("span");
      item.className = "decor-library-legend-item";
      const swatch = document.createElement("i");
      swatch.style.background = color;
      item.append(swatch, name);
      legend.appendChild(item);
    });
  }

  async onOpen_(fromModel = false): Promise<void> {
    const entry = this.selected;
    if (!entry) {
      return;
    }
    const model = await loadFrames(entry.frames);
    const drawing = entry.drawing
      ? await loadFrames(entry.drawing.frames)
      : fromModel
        ? model.map((frame) => frame.clone())
        : null;
    this.piskelController.setPiskel(createDecorPiskel(entry, model, drawing), {
      newDrawing: "asIs"
    });
    // The drawing layer, above the model.
    this.piskelController.setCurrentLayerIndex(1);
    app.drawingsService?.library.follow({
      kind: "decor",
      id: entry.id,
      name: entry.name,
      before: entry.drawing,
      changed: false
    });
    const size = DecorLibrary.targetSize(entry);
    UserSettings.set(
      UserSettings.GRID_SPACING,
      entry.map
        ? mapGrid(entry.map)
        : Math.max(size.width, size.height) > 32
          ? 32
          : 16
    );
    UserSettings.set(UserSettings.GRID_ENABLED, true);
    selectPalette(entry.map ? MAP_PALETTE_ID : COSYRPG_V4_PALETTE_ID);
    this.closeDialog();
  }

  /** Put the decor of the editor back as it was, and open it again. */
  async onRestore_(): Promise<void> {
    const link = await app.drawingsService?.restoreLibrary();
    if (link?.kind !== "decor") {
      return;
    }
    await this.refresh_();
    this.selected = this.entries.find((e) => e.id === link.id) ?? null;
    await this.onOpen_();
    notify(I18n.t("Version before put back. The retouch is in the gallery."));
  }

  async onReset_(): Promise<void> {
    const entry = this.selected;
    if (
      !entry ||
      entry.status !== "done" ||
      !window.confirm(
        I18n.t("Forget the drawing of this decor? It will be to redraw again.")
      )
    ) {
      return;
    }
    await this.service.remove(entry.id);
    await this.refresh_();
  }

  /** The drawing as one PNG, its images side by side, ready for the game. */
  async onDownload_(): Promise<void> {
    const entry = this.selected;
    if (!entry?.drawing) {
      return;
    }
    const frames = await loadFrames(entry.drawing.frames);
    const { width, height } = entry.drawing;
    const canvas = document.createElement("canvas");
    canvas.width = width * frames.length;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    frames.forEach((frame, i) =>
      context.drawImage(FrameUtils.toImage(frame), i * width, 0)
    );
    canvas.toBlob((blob) => {
      if (blob) {
        FileUtils.downloadAsFile(blob, decorFileName(entry));
      }
    }, "image/png");
  }
}
