import { app } from "@/app";
import { Constants } from "@/Constants";
import { I18n } from "@/i18n/I18n";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { Descriptor } from "@/model/piskel/Descriptor";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { ElementSplitter, type SplitResult } from "@/utils/ElementSplitter";
import { FileUtils } from "@/utils/FileUtils";
import {
  type CleanupResult,
  PixelArtCleanup,
  type RgbaImage
} from "@/utils/PixelArtCleanup";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import type { ImportWizard } from "@/controller/dialogs/importwizard/ImportWizard";
import { AbstractImportStep } from "./AbstractImportStep";

export class ImageImport extends AbstractImportStep {
  importedImage_: HTMLImageElement | HTMLCanvasElement | null;
  file_: File | null;
  importPreview: HTMLElement | undefined;
  fileNameContainer: HTMLElement | undefined;
  singleImportType: HTMLInputElement | null | undefined;
  sheetImportType: HTMLInputElement | null | undefined;
  resizeWidth: HTMLInputElement | undefined;
  resizeHeight: HTMLInputElement | undefined;
  smoothResize: HTMLInputElement | undefined;
  frameSizeX: HTMLInputElement | undefined;
  frameSizeY: HTMLInputElement | undefined;
  frameOffsetX: HTMLInputElement | undefined;
  frameOffsetY: HTMLInputElement | undefined;
  cleanupImportType: HTMLInputElement | undefined;
  cleanupPixelSize: HTMLInputElement | undefined;
  cleanupRemoveBackground: HTMLInputElement | undefined;
  cleanupFit: HTMLInputElement | undefined;
  cleanupSummary: HTMLElement | undefined;
  cleanupPreview: HTMLCanvasElement | undefined;
  splitImportType: HTMLInputElement | undefined;
  splitTargetLayers: HTMLInputElement | undefined;
  splitSummary: HTMLElement | undefined;
  /** The elements found in the image, once split. */
  split_: SplitResult | null = null;
  /** The image's pixels, read once for the cleanup. */
  imageData_: RgbaImage | null = null;
  /** The cleaned up drawing and where it goes in the sprite. */
  cleanup_: { result: CleanupResult; x: number; y: number } | null = null;

  constructor(
    piskelController: PublicPiskelController,
    importController: ImportWizard,
    container: HTMLElement
  ) {
    super(piskelController, importController, container);
    this.importedImage_ = null;
    this.file_ = null;
  }

  init(): void {
    super.init();

    // This step is only used if rawFiles contains a single image.
    this.file_ = this.mergeData.rawFiles[0];

    this.importPreview = Dom.getElement<HTMLElement>(
      ".import-section-preview",
      this.container
    );

    this.fileNameContainer = Dom.getElement<HTMLElement>(
      ".import-image-file-name",
      this.container
    );

    this.singleImportType = this.container.querySelector<HTMLInputElement>(
      "[name=import-type][value=single]"
    );
    this.sheetImportType = this.container.querySelector<HTMLInputElement>(
      "[name=import-type][value=sheet]"
    );

    this.resizeWidth = Dom.getElement<HTMLInputElement>(
      "[name=resize-width]",
      this.container
    );
    this.resizeHeight = Dom.getElement<HTMLInputElement>(
      "[name=resize-height]",
      this.container
    );
    this.smoothResize = Dom.getElement<HTMLInputElement>(
      "[name=smooth-resize-checkbox]",
      this.container
    );

    this.frameSizeX = Dom.getElement<HTMLInputElement>(
      "[name=frame-size-x]",
      this.container
    );
    this.frameSizeY = Dom.getElement<HTMLInputElement>(
      "[name=frame-size-y]",
      this.container
    );
    this.frameOffsetX = Dom.getElement<HTMLInputElement>(
      "[name=frame-offset-x]",
      this.container
    );
    this.frameOffsetY = Dom.getElement<HTMLInputElement>(
      "[name=frame-offset-y]",
      this.container
    );

    this.cleanupImportType = Dom.getElement<HTMLInputElement>(
      "[name=import-type][value=cleanup]",
      this.container
    );
    this.cleanupPixelSize = Dom.getElement<HTMLInputElement>(
      "[name=cleanup-pixel-size]",
      this.container
    );
    this.cleanupRemoveBackground = Dom.getElement<HTMLInputElement>(
      "[name=cleanup-remove-background]",
      this.container
    );
    this.cleanupFit = Dom.getElement<HTMLInputElement>(
      "[name=cleanup-fit]",
      this.container
    );
    this.cleanupSummary = Dom.getElement<HTMLElement>(
      ".import-cleanup-summary",
      this.container
    );
    this.cleanupPreview = CanvasUtils.createCanvas(1, 1);
    this.cleanupPreview.classList.add("import-cleanup-preview");
    this.cleanupPreview.setAttribute("data-test-id", "cleanup-preview");

    this.splitImportType = Dom.getElement<HTMLInputElement>(
      "[name=import-type][value=split]",
      this.container
    );
    this.splitTargetLayers = Dom.getElement<HTMLInputElement>(
      "[name=split-target][value=layers]",
      this.container
    );
    this.splitSummary = Dom.getElement<HTMLElement>(
      ".import-split-summary",
      this.container
    );

    // The cleanup is selected again if it was used for the last import.
    if (UserSettings.get(UserSettings.IMPORT_CLEANUP)) {
      this.cleanupImportType.checked = true;
      this.container.classList.add("import-cleanup-mode");
    }

    this.addEventListener(
      assertInitialized(this.singleImportType, "singleImportType"),
      "change",
      this.onImportTypeChange_
    );
    this.addEventListener(
      this.cleanupImportType,
      "change",
      this.onImportTypeChange_
    );
    this.addEventListener(
      this.splitImportType,
      "change",
      this.onImportTypeChange_
    );
    this.addEventListener(
      this.cleanupPixelSize,
      "keyup",
      this.onCleanupPixelSizeKeyUp_
    );
    this.addEventListener(
      this.cleanupRemoveBackground,
      "change",
      this.onCleanupOptionChange_
    );
    this.addEventListener(
      this.cleanupFit,
      "change",
      this.onCleanupOptionChange_
    );
    this.addEventListener(
      assertInitialized(this.sheetImportType, "sheetImportType"),
      "change",
      this.onImportTypeChange_
    );

    this.addEventListener(this.resizeWidth, "keyup", this.onResizeInputKeyUp_);
    this.addEventListener(this.resizeHeight, "keyup", this.onResizeInputKeyUp_);
    this.addEventListener(this.frameSizeX, "keyup", this.onFrameInputKeyUp_);
    this.addEventListener(this.frameSizeY, "keyup", this.onFrameInputKeyUp_);
    this.addEventListener(this.frameOffsetX, "keyup", this.onFrameInputKeyUp_);
    this.addEventListener(this.frameOffsetY, "keyup", this.onFrameInputKeyUp_);

    FileUtils.readImageFile(
      assertInitialized(this.file_, "file_"),
      this.onImageLoaded_.bind(this)
    );

    assertInitialized(this.nextButton, "nextButton").textContent = I18n.t(
      this.mergeData.asNewDrawing ? "Open as a new drawing" : "add as layer"
    );
  }

  onNextClick(): void {
    const cleanup = this.getImportType_() === "cleanup";
    UserSettings.set(UserSettings.IMPORT_CLEANUP, cleanup);
    this.mergeData.cleanupImport = cleanup;
    this.mergeData.splitImport =
      this.getImportType_() === "split" ? this.getSplitTarget_() : undefined;
    this.container.classList.add("import-image-loading");
    this.createPiskelFromImage()
      .then((piskel: Piskel) => {
        this.mergeData.mergePiskel = piskel;
        this.container.classList.remove("import-image-loading");
        super.onNextClick();
      })
      .catch(function (e: Event) {
        console.error(e);
      });
  }

  onShow(): void {
    this.container.classList.remove("import-image-loading");
  }

  createPiskelFromImage(): Promise<Piskel> {
    let name = this.extractFileNameFromPath_(
      assertInitialized(this.file_, "file_").name
    );
    // Remove extension from filename.
    name = name.replace(/\.[a-zA-Z]+$/, "");

    if (this.getImportType_() === "cleanup") {
      return Promise.resolve(this.createPiskelFromCleanup_(name));
    }
    if (this.getImportType_() === "split") {
      return Promise.resolve(this.createPiskelFromSplit_(name));
    }

    return new Promise<Piskel>((resolve) => {
      assertInitialized(app.importService, "importService").newPiskelFromImage(
        assertInitialized(this.importedImage_, "importedImage_"),
        {
          importType: this.getImportType_(),
          frameSizeX:
            this.getImportType_() === "single"
              ? Number(assertInitialized(this.resizeWidth, "resizeWidth").value)
              : this.sanitizeInputValue_(this.frameSizeX, 1),
          frameSizeY:
            this.getImportType_() === "single"
              ? Number(
                  assertInitialized(this.resizeHeight, "resizeHeight").value
                )
              : this.sanitizeInputValue_(this.frameSizeY, 1),
          frameOffsetX: this.sanitizeInputValue_(this.frameOffsetX, 0),
          frameOffsetY: this.sanitizeInputValue_(this.frameOffsetY, 0),
          smoothing: !!assertInitialized(this.smoothResize, "smoothResize")
            .checked,
          name: name
        },
        resolve
      );
    });
  }

  onImportTypeChange_(): void {
    const cleanup = this.getImportType_() === "cleanup";
    const split = this.getImportType_() === "split";
    this.container.classList.toggle("import-cleanup-mode", cleanup);
    this.container.classList.toggle("import-split-mode", split);
    if (cleanup) {
      this.hideFrameGrid_();
      this.runCleanup_();
    } else if (split) {
      this.runSplit_();
    } else if (this.getImportType_() === "single") {
      // Using single image, so remove the frame grid
      this.hideFrameGrid_();
    } else {
      // Using spritesheet import, so draw the frame grid in the preview
      const x = this.sanitizeInputValue_(this.frameOffsetX, 0);
      const y = this.sanitizeInputValue_(this.frameOffsetY, 0);
      const w = this.sanitizeInputValue_(this.frameSizeX, 1);
      const h = this.sanitizeInputValue_(this.frameSizeY, 1);
      this.drawFrameGrid_(x, y, w, h);
    }
  }

  onResizeInputKeyUp_(evt: Event): void {
    const from = (evt.target as HTMLElement).getAttribute("name");
    if (this.importedImage_) {
      this.synchronizeResizeFields_(
        (evt.target as HTMLInputElement).value,
        from
      );
    }
  }

  onFrameInputKeyUp_(evt: Event): void {
    if (this.importedImage_) {
      this.synchronizeFrameFields_((evt.target as HTMLInputElement).value);
    }
  }

  synchronizeResizeFields_(input: string, from: string | null): void {
    let value = parseInt(input, 10);
    if (isNaN(value)) {
      value = 0;
    }
    const height = assertInitialized(
      this.importedImage_,
      "importedImage_"
    ).height;
    const width = assertInitialized(
      this.importedImage_,
      "importedImage_"
    ).width;

    // Select single image import type since the user changed a value here
    assertInitialized(this.singleImportType, "singleImportType").checked = true;

    if (from === "resize-width") {
      assertInitialized(this.resizeHeight, "resizeHeight").value = String(
        Math.round((value * height) / width)
      );
    } else {
      assertInitialized(this.resizeWidth, "resizeWidth").value = String(
        Math.round((value * width) / height)
      );
    }
  }

  synchronizeFrameFields_(input: string): void {
    let value = parseInt(input, 10);
    if (isNaN(value)) {
      value = 0;
    }

    // Parse the frame input values
    const frameSizeX = this.sanitizeInputValue_(this.frameSizeX, 1);
    const frameSizeY = this.sanitizeInputValue_(this.frameSizeY, 1);
    const frameOffsetX = this.sanitizeInputValue_(this.frameOffsetX, 0);
    const frameOffsetY = this.sanitizeInputValue_(this.frameOffsetY, 0);

    // Select spritesheet import type since the user changed a value here
    assertInitialized(this.sheetImportType, "sheetImportType").checked = true;

    // Draw the grid
    this.drawFrameGrid_(frameOffsetX, frameOffsetY, frameSizeX, frameSizeY);
  }

  sanitizeInputValue_(
    maybeInput: HTMLInputElement | undefined,
    minValue: number
  ): number {
    const input = assertInitialized(maybeInput, "input");
    let value = parseInt(input.value, 10);
    if (value <= minValue || isNaN(value)) {
      input.value = String(minValue);
      value = minValue;
    }
    return value;
  }

  getImportType_(): string {
    if (assertInitialized(this.singleImportType, "singleImportType").checked) {
      return assertInitialized(this.singleImportType, "singleImportType").value;
    } else if (
      assertInitialized(this.sheetImportType, "sheetImportType").checked
    ) {
      return assertInitialized(this.sheetImportType, "sheetImportType").value;
    } else if (
      assertInitialized(this.cleanupImportType, "cleanupImportType").checked
    ) {
      return "cleanup";
    } else if (
      assertInitialized(this.splitImportType, "splitImportType").checked
    ) {
      return "split";
    } else {
      throw "Could not find the currently selected import type";
    }
  }

  onImageLoaded_(image: HTMLImageElement | HTMLCanvasElement): void {
    this.importedImage_ = image;

    const w = this.importedImage_.width;
    const h = this.importedImage_.height;

    // FIXME : We remove the onload callback here because JsGif will insert
    // the image again and we want to avoid retriggering the image onload
    this.importedImage_.onload = function () {};

    const fileName = this.extractFileNameFromPath_(
      assertInitialized(this.file_, "file_").name
    );
    assertInitialized(this.fileNameContainer, "fileNameContainer").textContent =
      fileName;
    assertInitialized(this.fileNameContainer, "fileNameContainer").setAttribute(
      "title",
      fileName
    );

    assertInitialized(this.resizeWidth, "resizeWidth").value = String(w);
    assertInitialized(this.resizeHeight, "resizeHeight").value = String(h);

    assertInitialized(this.frameSizeX, "frameSizeX").value = String(w);
    assertInitialized(this.frameSizeY, "frameSizeY").value = String(h);
    assertInitialized(this.frameOffsetX, "frameOffsetX").value = String(0);
    assertInitialized(this.frameOffsetY, "frameOffsetY").value = String(0);

    assertInitialized(this.importPreview, "importPreview").innerHTML = "";
    assertInitialized(this.importPreview, "importPreview").appendChild(
      this.createImagePreview_()
    );
    assertInitialized(this.importPreview, "importPreview").appendChild(
      assertInitialized(this.cleanupPreview, "cleanupPreview")
    );

    this.imageData_ = this.readImageData_(this.importedImage_);
    assertInitialized(this.cleanupPixelSize, "cleanupPixelSize").value = "";
    this.split_ = null;
    if (this.getImportType_() === "cleanup") {
      this.runCleanup_();
    }
  }

  getSplitTarget_(): "frames" | "layers" {
    return assertInitialized(this.splitTargetLayers, "splitTargetLayers")
      .checked
      ? "layers"
      : "frames";
  }

  /** Finds the elements of the image and outlines them on the preview. */
  runSplit_(): void {
    if (!this.imageData_) {
      return;
    }
    if (!this.split_) {
      this.split_ = ElementSplitter.split(this.imageData_);
    }
    const { cells, width, height, grid } = this.split_;
    const summary = assertInitialized(this.splitSummary, "splitSummary");
    if (cells.length === 0) {
      summary.textContent = I18n.t("No drawing found in the image.");
    } else {
      const found = I18n.t(
        cells.length > 1 ? "elements found" : "element found"
      );
      summary.textContent =
        `${cells.length} ${found}, ${width}×${height} px` +
        (grid ? ` (${I18n.t("on a grid")})` : "");
    }
    this.drawCells_(cells);
  }

  /**
   * One frame of the sprite's size per element, each centered like a cleaned
   * up drawing: in the guides frame and standing on its bottom, or in the
   * middle of the sprite.
   */
  createSplitFrames_(width: number, height: number): Frame[] {
    if (!this.imageData_) {
      return [];
    }
    const image = this.imageData_;
    const split = this.split_ || ElementSplitter.split(image);
    const box = PixelArtCleanup.getGuidesBox(
      width,
      height,
      this.piskelController.getPiskel().guides
    );
    const position = PixelArtCleanup.placeInSprite(
      { width: split.width, height: split.height, pixels: [] },
      width,
      height,
      box
    );
    return split.cells.map((cell) => {
      const pixels = ElementSplitter.readCell(image, cell);
      const frame = new Frame(width, height);
      for (let row = 0; row < cell.height; row++) {
        for (let col = 0; col < cell.width; col++) {
          const color = pixels[row * cell.width + col];
          if (color !== 0) {
            frame.setPixel(position.x + col, position.y + row, color);
          }
        }
      }
      return frame;
    });
  }

  /**
   * A sprite of the current size holding the elements: one layer of frames,
   * or one layer per element. Empty when nothing is found.
   */
  createPiskelFromSplit_(name: string): Piskel {
    const width = this.piskelController.getWidth();
    const height = this.piskelController.getHeight();
    const frames = this.createSplitFrames_(width, height);
    if (frames.length === 0) {
      frames.push(new Frame(width, height));
    }
    const descriptor = new Descriptor(name, "");
    if (this.getSplitTarget_() === "layers") {
      const layers = frames.map((frame, i) =>
        Layer.fromFrames(`${name} ${i + 1}`, [frame])
      );
      return Piskel.fromLayers(layers, Constants.DEFAULT.FPS, descriptor);
    }
    return Piskel.fromLayers(
      [Layer.fromFrames(name, frames)],
      Constants.DEFAULT.FPS,
      descriptor
    );
  }

  /** Outlines the given areas of the image on the preview. */
  drawCells_(
    cells: { x: number; y: number; width: number; height: number }[]
  ): void {
    const canvas = this.getGridCanvas_();
    if (!canvas || !this.importedImage_) {
      return;
    }
    const scaleX = (canvas.width - 1) / this.importedImage_.width;
    const scaleY = (canvas.height - 1) / this.importedImage_.height;
    const context = Dom.getContext2d(canvas);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();
    for (const cell of cells) {
      context.rect(
        Math.round(cell.x * scaleX) + 0.5,
        Math.round(cell.y * scaleY) + 0.5,
        Math.round(cell.width * scaleX),
        Math.round(cell.height * scaleY)
      );
    }
    context.lineWidth = 1;
    context.strokeStyle = "#efd28a";
    context.stroke();
    canvas.style.display = "block";
  }

  readImageData_(image: HTMLImageElement | HTMLCanvasElement): RgbaImage {
    const canvas = CanvasUtils.createCanvas(image.width, image.height);
    const context = Dom.getContext2d(canvas);
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height);
  }

  /** Typing a pixel size selects the cleanup; an empty field detects it again. */
  onCleanupPixelSizeKeyUp_(): void {
    assertInitialized(this.cleanupImportType, "cleanupImportType").checked =
      true;
    this.onImportTypeChange_();
  }

  onCleanupOptionChange_(): void {
    // Without the background, the blocks may be found at another size.
    assertInitialized(this.cleanupPixelSize, "cleanupPixelSize").value = "";
    this.runCleanup_();
  }

  /** The colors of the selected palette, or none to keep the image colors. */
  getCleanupPalette_(): { name: string; colors: string[] } {
    const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
    const palette = app.paletteService
      ? app.paletteService.getPaletteById(paletteId)
      : null;
    const colors = palette ? palette.getColors() : [];
    return palette && colors.length
      ? { name: palette.name, colors }
      : { name: I18n.t("image colors"), colors: [] };
  }

  runCleanup_(): void {
    if (!this.imageData_) {
      return;
    }
    const sizeField = assertInitialized(
      this.cleanupPixelSize,
      "cleanupPixelSize"
    );
    const typedSize = parseFloat(sizeField.value.replace(",", "."));
    const width = this.piskelController.getWidth();
    const height = this.piskelController.getHeight();
    const box = PixelArtCleanup.getGuidesBox(
      width,
      height,
      this.piskelController.getPiskel().guides
    );
    const area = box || { x: 0, y: 0, width, height };
    const fit = assertInitialized(this.cleanupFit, "cleanupFit").checked;
    const palette = this.getCleanupPalette_();

    const result = PixelArtCleanup.cleanup(this.imageData_, {
      pixelSize: typedSize >= 1 ? typedSize : undefined,
      removeBackground: assertInitialized(
        this.cleanupRemoveBackground,
        "cleanupRemoveBackground"
      ).checked,
      palette: palette.colors,
      maxWidth: fit ? area.width : undefined,
      maxHeight: fit ? area.height : undefined
    });
    if (!(typedSize >= 1)) {
      sizeField.value = String(result.pixelSize);
    }
    const position = PixelArtCleanup.placeInSprite(result, width, height, box);
    this.cleanup_ = { result, x: position.x, y: position.y };

    const summary = assertInitialized(this.cleanupSummary, "cleanupSummary");
    summary.textContent =
      result.width === 0
        ? I18n.t("No drawing found in the image.")
        : `${I18n.t("Result:")} ${result.width}×${result.height} px, ${I18n.t("palette:")} ${palette.name}`;
    this.drawCleanupPreview_(this.createCleanupFrame_(width, height));
  }

  /** A frame of the sprite's size with the cleaned up drawing in place. */
  createCleanupFrame_(width: number, height: number): Frame {
    const frame = new Frame(width, height);
    if (!this.cleanup_) {
      return frame;
    }
    const { result, x, y } = this.cleanup_;
    for (let row = 0; row < result.height; row++) {
      for (let col = 0; col < result.width; col++) {
        const color = result.pixels[row * result.width + col];
        if (color !== null) {
          frame.setPixel(x + col, y + row, color);
        }
      }
    }
    return frame;
  }

  drawCleanupPreview_(frame: Frame): void {
    const canvas = assertInitialized(this.cleanupPreview, "cleanupPreview");
    const width = frame.getWidth();
    const height = frame.getHeight();
    canvas.width = width;
    canvas.height = height;
    // Shown at a whole zoom level, as big as the preview allows.
    const zoom = Math.max(1, Math.floor(220 / Math.max(width, height)));
    canvas.style.width = `${width * zoom}px`;
    canvas.style.height = `${height * zoom}px`;
    const context = Dom.getContext2d(canvas);
    context.clearRect(0, 0, width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = frame.getPixel(x, y);
        // Pixels are stored as ABGR integers.
        if (color !== null && color >>> 24 !== 0) {
          context.fillStyle = `rgb(${color & 255}, ${(color >> 8) & 255}, ${(color >> 16) & 255})`;
          context.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  createPiskelFromCleanup_(name: string): Piskel {
    const width = this.piskelController.getWidth();
    const height = this.piskelController.getHeight();
    const piskel = new Piskel(
      width,
      height,
      Constants.DEFAULT.FPS,
      new Descriptor(name, "")
    );
    const layer = new Layer(name);
    layer.addFrame(this.createCleanupFrame_(width, height));
    piskel.addLayer(layer);
    return piskel;
  }

  createImagePreview_(): HTMLImageElement {
    const image = document.createElement("img");
    image.src = (
      assertInitialized(
        this.importedImage_,
        "importedImage_"
      ) as HTMLImageElement
    ).src;
    return image;
  }

  extractFileNameFromPath_(path: string): string {
    let parts = [];
    if (path.indexOf("/") !== -1) {
      parts = path.split("/");
    } else if (path.indexOf("\\") !== -1) {
      parts = path.split("\\");
    } else {
      parts = [path];
    }
    return parts[parts.length - 1];
  }

  drawFrameGrid_(
    frameX: number,
    frameY: number,
    frameW: number,
    frameH: number
  ): void {
    if (!this.importedImage_) {
      return;
    }

    // Grab the sizes of the source and preview images
    const width = this.importedImage_.width;
    const height = this.importedImage_.height;

    const canvas = this.getGridCanvas_();
    if (!canvas) {
      return;
    }
    const previewWidth = canvas.width - 1;
    const previewHeight = canvas.height - 1;

    const context = Dom.getContext2d(canvas);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();

    // Calculate the number of whole frames
    const countX = Math.floor((width - frameX) / frameW);
    const countY = Math.floor((height - frameY) / frameH);

    if (countX > 0 && countY > 0) {
      const scaleX = previewWidth / width;
      const scaleY = previewHeight / height;
      const maxWidth = countX * frameW + frameX;
      const maxHeight = countY * frameH + frameY;

      // Draw the vertical lines
      for (
        let x = frameX + 0.5;
        x < maxWidth + 1 && x < width + 1;
        x += frameW
      ) {
        context.moveTo(x * scaleX, frameY * scaleY);
        context.lineTo(x * scaleX, maxHeight * scaleY);
      }

      // Draw the horizontal lines
      for (
        let y = frameY + 0.5;
        y < maxHeight + 1 && y < height + 1;
        y += frameH
      ) {
        context.moveTo(frameX * scaleX, y * scaleY);
        context.lineTo(maxWidth * scaleX, y * scaleY);
      }

      context.lineWidth = 1;
      context.strokeStyle = "#efd28a";
      context.stroke();

      // Show the canvas
      canvas.style.display = "block";
    } else {
      this.hideFrameGrid_();
    }
  }

  /** The canvas drawn over the preview image, created on first use. */
  getGridCanvas_(): HTMLCanvasElement | null {
    const preview = assertInitialized(this.importPreview, "importPreview");
    const image = preview.querySelector<HTMLElement>("img");
    if (!image) {
      return null;
    }
    const previewWidth = image.offsetWidth;
    const previewHeight = image.offsetHeight;
    let canvas = preview.querySelector<HTMLCanvasElement>(
      "canvas.import-grid-canvas"
    );
    if (!canvas) {
      canvas = CanvasUtils.createCanvas(previewWidth + 1, previewHeight + 1);
      canvas.classList.add("import-grid-canvas");
      preview.appendChild(canvas);
    } else if (
      canvas.width !== previewWidth + 1 ||
      canvas.height !== previewHeight + 1
    ) {
      canvas.width = previewWidth + 1;
      canvas.height = previewHeight + 1;
    }
    return canvas;
  }

  hideFrameGrid_(): void {
    const canvas = assertInitialized(
      this.importPreview,
      "importPreview"
    ).querySelector<HTMLCanvasElement>("canvas.import-grid-canvas");
    if (canvas) {
      canvas.style.display = "none";
    }
  }
}
