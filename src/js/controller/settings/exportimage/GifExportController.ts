import { Events } from "@/Events";
import { app } from "@/app";
import { I18n } from "@/i18n/I18n";
import { BlobUtils } from "@/utils/BlobUtils";
import { ShareUtils } from "@/utils/ShareUtils";
import { TagUtils } from "@/utils/TagUtils";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { ColorUtils } from "@/utils/ColorUtils";
import { Dom } from "@/utils/Dom";
import { FileUtils } from "@/utils/FileUtils";
import { ImageResizer } from "@/utils/ImageResizer";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { AbstractSettingController } from "@/controller/settings/AbstractSettingController";
import type { ExportController } from "./ExportController";

const MAX_GIF_COLORS = 256;

const MAGIC_PINK = "#FF00FF";

const WHITE = "#FFFFFF";

export class GifExportController extends AbstractSettingController {
  piskelController: PublicPiskelController;
  exportController: ExportController;
  uploadStatusContainerEl: HTMLElement | null | undefined;
  downloadButton: HTMLElement | undefined;
  tagSelect: HTMLSelectElement | undefined;
  shareButton: HTMLButtonElement | undefined;
  /**
   * A rendered GIF waiting for a second tap: the browser refused to share it
   * because the first tap was too long ago when the render ended.
   */
  pendingShareBlob: Blob | null = null;
  repeatCheckbox: HTMLInputElement | undefined;
  previewContainerEl: HTMLElement | undefined;

  constructor(
    piskelController: PublicPiskelController,
    exportController: ExportController
  ) {
    super();
    this.piskelController = piskelController;
    this.exportController = exportController;
  }

  init(): void {
    this.uploadStatusContainerEl =
      document.querySelector<HTMLElement>(".gif-upload-status");
    this.downloadButton = Dom.getElement<HTMLElement>(".gif-download-button");
    this.repeatCheckbox = Dom.getElement<HTMLInputElement>(
      ".gif-repeat-checkbox"
    );

    // Initialize repeatCheckbox state
    this.repeatCheckbox.checked = this.getRepeatSetting_();

    this.addEventListener(
      this.downloadButton,
      "click",
      this.onDownloadButtonClick_
    );
    this.addEventListener(
      this.repeatCheckbox,
      "change",
      this.onRepeatCheckboxChange_
    );

    this.initTagSelect_();
    this.initShare_();

    const currentColors = assertInitialized(
      app.currentColorsService,
      "currentColorsService"
    ).getCurrentColors();
    const tooManyColors = currentColors.length >= MAX_GIF_COLORS;
    Dom.getElement<HTMLElement>(".gif-export-warning").classList.toggle(
      "visible",
      tooManyColors
    );
  }

  /** Exports a single tag, in its direction, or all the frames. */
  initTagSelect_(): void {
    this.tagSelect = Dom.getElement<HTMLSelectElement>(".gif-tag-select");
    const tags = this.piskelController.getTags();
    tags.forEach((tag, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = tag.name;
      assertInitialized(this.tagSelect, "tagSelect").appendChild(option);
    });
    Dom.getElement<HTMLElement>(".gif-tag-row").hidden = tags.length === 0;
    this.addEventListener(this.tagSelect, "change", () => {
      this.pendingShareBlob = null;
      this.updateShareButton_();
    });
  }

  /** The frames of the GIF, in order. */
  getExportFrameIndexes_(): number[] {
    const all: number[] = [];
    for (let i = 0; i < this.piskelController.getFrameCount(); i++) {
      all.push(i);
    }
    const value = this.tagSelect ? this.tagSelect.value : "";
    const tag =
      value === ""
        ? undefined
        : this.piskelController.getTags()[parseInt(value, 10)];
    if (!tag) {
      return all;
    }
    return TagUtils.getPlaybackSequence(tag, all);
  }

  initShare_(): void {
    if (!ShareUtils.canShareFiles()) {
      return;
    }
    Dom.getElement<HTMLElement>(".share-row").hidden = false;
    this.shareButton = Dom.getElement<HTMLButtonElement>(".gif-share-button");
    this.addEventListener(this.shareButton, "click", this.onShareClick_);
  }

  onShareClick_(): void {
    const pending = this.pendingShareBlob;
    if (pending) {
      this.pendingShareBlob = null;
      this.updateShareButton_();
      void ShareUtils.shareFile(pending, this.getFileName_());
      return;
    }
    this.renderAsImageDataAnimatedGIF(
      this.getZoom_(),
      this.piskelController.getFPS(),
      (imageData: string) => {
        BlobUtils.dataToBlob(imageData, "image/gif", (blob: Blob) => {
          void ShareUtils.shareFile(blob, this.getFileName_()).then(
            (done: boolean) => {
              if (!done) {
                this.pendingShareBlob = blob;
                this.updateShareButton_();
              }
            }
          );
        });
      }
    );
  }

  updateShareButton_(): void {
    if (this.shareButton) {
      this.shareButton.textContent = I18n.t(
        this.pendingShareBlob ? "GIF ready: tap to share" : "Share"
      );
    }
  }

  getFileName_(): string {
    return this.piskelController.getPiskel().getDescriptor().name + ".gif";
  }

  getZoom_(): number {
    return this.exportController.getExportZoom();
  }

  onDownloadButtonClick_(): void {
    const zoom = this.getZoom_();
    const fps = this.piskelController.getFPS();

    this.renderAsImageDataAnimatedGIF(
      zoom,
      fps,
      this.downloadImageData_.bind(this)
    );
  }

  downloadImageData_(imageData: string): void {
    const fileName = this.getFileName_();
    BlobUtils.dataToBlob(imageData, "image/gif", function (blob: Blob) {
      FileUtils.downloadAsFile(blob, fileName);
    });
  }

  updatePreview_(src: string): void {
    assertInitialized(this.previewContainerEl, "previewContainerEl").innerHTML =
      '<div><img style="max-width:32px;" src="' + src + '"/></div>';
  }

  renderAsImageDataAnimatedGIF(
    zoom: number,
    _fps: number,
    cb: (imageData: string) => void
  ): void {
    const currentColors = assertInitialized(
      app.currentColorsService,
      "currentColorsService"
    ).getCurrentColors();

    const layers = this.piskelController.getLayers();
    const isTransparent = layers.some(function (l) {
      return l.isTransparent();
    });
    const preserveColors =
      !isTransparent && currentColors.length < MAX_GIF_COLORS;

    let transparentColor;
    let transparent;
    // transparency only supported if preserveColors is true, see Issue #357
    if (preserveColors) {
      transparentColor = this.getTransparentColor(currentColors);
      transparent = parseInt(transparentColor.substring(1), 16);
    } else {
      transparentColor = WHITE;
      transparent = null;
    }

    const width = this.piskelController.getWidth();
    const height = this.piskelController.getHeight();

    const gif = new window.GIF({
      workers: 5,
      quality: 1,
      width: width * zoom,
      height: height * zoom,
      preserveColors: preserveColors,
      repeat: this.getRepeatSetting_() ? 0 : -1,
      transparent: transparent
    });

    // Create a background canvas that will be filled with the transparent color before each render.
    const background = CanvasUtils.createCanvas(width, height);
    const context = Dom.getContext2d(background);
    context.fillStyle = transparentColor;

    for (const i of this.getExportFrameIndexes_()) {
      const render = this.piskelController.renderFrameAt(i, true);
      context.clearRect(0, 0, width, height);
      context.fillRect(0, 0, width, height);
      context.drawImage(render, 0, 0, width, height);

      const canvas = ImageResizer.scale(background, zoom);
      gif.addFrame(Dom.getContext2d(canvas), {
        delay: this.piskelController.getFrameDuration(i)
      });
    }

    $.publish(Events.SHOW_PROGRESS, [{ name: "Building animated GIF ..." }]);
    gif.on("progress", (percentage: number) => {
      $.publish(Events.UPDATE_PROGRESS, [
        { progress: (percentage * 100).toFixed(1) }
      ]);
    });

    gif.on("finished", (blob: Blob) => {
      $.publish(Events.HIDE_PROGRESS);
      FileUtils.readFile(blob, cb);
    });

    gif.render();
  }

  getTransparentColor(currentColors: string[]): string {
    let transparentColor = ColorUtils.getUnusedColor(currentColors);

    if (!transparentColor) {
      console.error(
        "Unable to find unused color to use as transparent color in the current sprite"
      );
      transparentColor = MAGIC_PINK;
    }

    return transparentColor;
  }

  onRepeatCheckboxChange_(): void {
    const checked = assertInitialized(
      this.repeatCheckbox,
      "repeatCheckbox"
    ).checked;
    UserSettings.set(UserSettings.EXPORT_GIF_REPEAT, checked);
  }

  getRepeatSetting_(): boolean {
    return UserSettings.get(UserSettings.EXPORT_GIF_REPEAT);
  }
}
