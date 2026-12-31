import { Constants } from "@/Constants";
import { I18n } from "@/i18n/I18n";
import { Events } from "@/Events";
import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import type { Palette } from "@/model/Palette";
import type { Piskel } from "@/model/Piskel";
import { FileUtils } from "@/utils/FileUtils";
import { FrameUtils } from "@/utils/FrameUtils";
import { PiskelFileUtils } from "@/utils/PiskelFileUtils";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { HistoryService } from "./HistoryService";

export class FileDropperService {
  piskelController: PublicPiskelController;
  dropPosition_: { x: number; y: number } | null;
  isMultipleFiles_: boolean | undefined;

  constructor(piskelController: PublicPiskelController) {
    this.piskelController = piskelController;
    this.dropPosition_ = null;
  }

  init(): void {
    document.body.addEventListener("drop", this.onFileDrop.bind(this), false);
    document.body.addEventListener(
      "dragover",
      this.onFileDragOver.bind(this),
      false
    );
  }

  onFileDragOver(event: DragEvent): void {
    event.stopPropagation();
    event.preventDefault();
    assertInitialized(event.dataTransfer, "dataTransfer").dropEffect = "copy";
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    this.dropPosition_ = {
      x: event.clientX,
      y: event.clientY
    };

    const files = assertInitialized(event.dataTransfer, "dataTransfer").files;
    this.isMultipleFiles_ = files.length > 1;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isImage = file.type.indexOf("image") === 0;
      const isPiskel = /\.piskel$/i.test(file.name);
      const isPalette = /\.(gpl|txt|pal)$/i.test(file.name);
      if (isImage) {
        FileUtils.readImageFile(
          file,
          (image: HTMLImageElement | HTMLCanvasElement) => {
            this.onImageLoaded_(image, file);
          }
        );
      } else if (isPiskel) {
        PiskelFileUtils.loadFromFile(
          file,
          this.onPiskelFileLoaded_,
          this.onPiskelFileError_
        );
      } else if (isPalette) {
        assertInitialized(
          app.paletteImportService,
          "paletteImportService"
        ).read(file, this.onPaletteLoaded_.bind(this));
      }
    }
  }

  /**
   * Opens files that come from outside the page: opened with the installed
   * app (file handlers) or shared to it from another app (share target).
   * A .piskel file becomes a new drawing, palettes are saved, and images go
   * to the import wizard, which adds them to the sprite, or makes a new
   * drawing of them.
   */
  openFiles(files: File[], asNewDrawing = false): void {
    const images = files.filter((file) => file.type.indexOf("image") === 0);
    for (const file of files) {
      if (/\.piskel$/i.test(file.name)) {
        PiskelFileUtils.loadFromFile(
          file,
          this.onPiskelFileLoaded_,
          this.onPiskelFileError_
        );
      } else if (/\.(gpl|txt|pal)$/i.test(file.name)) {
        assertInitialized(
          app.paletteImportService,
          "paletteImportService"
        ).read(file, this.onPaletteLoaded_.bind(this));
      }
    }
    if (images.length) {
      $.publish(Events.DIALOG_SHOW, {
        dialogId: "import",
        initArgs: {
          rawFiles: images,
          asNewDrawing
        }
      });
    }
  }

  onPaletteLoaded_(palette: Palette): void {
    assertInitialized(app.paletteService, "paletteService").savePalette(
      palette
    );
    UserSettings.set(UserSettings.SELECTED_PALETTE, palette.id);
  }

  onPiskelFileLoaded_(piskel: Piskel): void {
    assertInitialized(app.piskelController, "piskelController").setPiskel(
      piskel,
      { newDrawing: "store" }
    );
  }

  onPiskelFileError_(reason: string): void {
    $.publish(Events.PISKEL_FILE_IMPORT_FAILED, [reason]);
  }

  onImageLoaded_(
    importedImage: HTMLImageElement | HTMLCanvasElement,
    file: File
  ): void {
    const piskelWidth = assertInitialized(
      app.piskelController,
      "piskelController"
    ).getWidth();
    const piskelHeight = assertInitialized(
      app.piskelController,
      "piskelController"
    ).getHeight();

    if (this.isMultipleFiles_) {
      this.piskelController.addFrameAtCurrentIndex();
      this.piskelController.selectNextFrame();
    } else if (
      importedImage.width > piskelWidth ||
      importedImage.height > piskelHeight
    ) {
      // For single file imports, if the file is too big, trigger the import wizard.
      $.publish(Events.DIALOG_SHOW, {
        dialogId: "import",
        initArgs: {
          rawFiles: [file]
        }
      });

      return;
    }

    const currentFrame = this.piskelController.getCurrentFrame();
    // Convert client coordinates to sprite coordinates
    const spriteDropPosition = assertInitialized(
      app.drawingController,
      "drawingController"
    ).getSpriteCoordinates(
      assertInitialized(this.dropPosition_, "dropPosition_").x,
      assertInitialized(this.dropPosition_, "dropPosition_").y
    );

    const x = spriteDropPosition.x;
    const y = spriteDropPosition.y;

    FrameUtils.addImageToFrame(currentFrame, importedImage, x, y);

    $.publish(Events.PISKEL_RESET);
    $.publish(Events.PISKEL_SAVE_STATE, {
      type: HistoryService.SNAPSHOT
    });
  }
}
