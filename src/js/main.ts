import "../css/main.css";
import "./bridge";
import { Constants } from "./Constants";
import { Events } from "./Events";
import { app } from "./app";
import { CanvasBackgroundController } from "./controller/CanvasBackgroundController";
import { CursorCoordinatesController } from "./controller/CursorCoordinatesController";
import { DrawingController } from "./controller/DrawingController";
import { FramesListController } from "./controller/FramesListController";
import { HeaderController } from "./controller/HeaderController";
import { LayersListController } from "./controller/LayersListController";
import { TagsListController } from "@/controller/TagsListController";
import { MinimapController } from "./controller/MinimapController";
import { MobileLayoutController } from "./controller/MobileLayoutController";
import { NotificationController } from "./controller/NotificationController";
import { PaletteController } from "./controller/PaletteController";
import { PalettesListController } from "./controller/PalettesListController";
import { PenSizeController } from "./controller/PenSizeController";
import { PlantShapeController } from "./controller/PlantShapeController";
import { ProgressBarController } from "./controller/ProgressBarController";
import { ToolController } from "./controller/ToolController";
import { TransformationsController } from "./controller/TransformationsController";
import { CharacterLibraryPanelController } from "./controller/CharacterLibraryPanelController";
import { StudioController } from "./controller/StudioController";
import { UserWarningController } from "./controller/UserWarningController";
import { WorkspaceController } from "./controller/WorkspaceController";
import { DialogsController } from "./controller/dialogs/DialogsController";
import { PiskelController } from "./controller/piskel/PiskelController";
import { PublicPiskelController } from "./controller/piskel/PublicPiskelController";
import { PreviewController } from "./controller/preview/PreviewController";
import { SettingsController } from "./controller/settings/SettingsController";
import { DefaultSizeController } from "./controller/settings/resize/DefaultSizeController";
import { Frame } from "./model/Frame";
import { Layer } from "./model/Layer";
import { Piskel } from "./model/Piskel";
import { RenderedFrame } from "./model/frame/RenderedFrame";
import { Descriptor } from "./model/piskel/Descriptor";
import { DrawingLoop } from "./rendering/DrawingLoop";
import { PiskelRenderer } from "./rendering/PiskelRenderer";
import { SelectionManager } from "./selection/SelectionManager";
import { BackupService } from "./service/BackupService";
import { BeforeUnloadService } from "./service/BeforeUnloadService";
import { ClipboardService } from "./service/ClipboardService";
import { PwaService } from "./service/PwaService";
import { CurrentColorsService } from "./service/CurrentColorsService";
import { DrawingsService } from "./service/DrawingsService";
import { FileDropperService } from "./service/FileDropperService";
import { HistoryService } from "./service/HistoryService";
import { ImportService } from "./service/ImportService";
import { MouseStateService } from "./service/MouseStateService";
import { MirrorModeService } from "./service/MirrorModeService";
import { SavedStatusService } from "./service/SavedStatusService";
import { SelectedColorsService } from "./service/SelectedColorsService";
import { ShortcutService } from "./service/keyboard/ShortcutService";
import {
  COSYRPG_V4_PALETTE_ID,
  createCosyRpgV4Palette
} from "./service/palette/CosyRpgPaletteV4";
import { UserSettings } from "./utils/UserSettings";
import { createCharacterRolesPalette } from "./service/palette/CharacterRolesPalette";
import { createMapPalette } from "./service/palette/MapPalette";
import { CharacterLibraryService } from "./service/CharacterLibraryService";
import { DecorLibraryService } from "./service/DecorLibraryService";
import { DriveSyncService } from "./service/DriveSyncService";
import { LibrarySync } from "./service/LibrarySync";
import { CurrentColorsPalette } from "./service/palette/CurrentColorsPalette";
import { PaletteImportService } from "./service/palette/PaletteImportService";
import { PaletteService } from "./service/palette/PaletteService";
import { PenSizeService } from "./service/pensize/PenSizeService";
import { PerformanceReportService } from "./service/performance/PerformanceReportService";
import { DesktopStorageService } from "./service/storage/DesktopStorageService";
import { FileDownloadStorageService } from "./service/storage/FileDownloadStorageService";
import { IndexedDbStorageService } from "./service/storage/IndexedDbStorageService";
import { LocalStorageService } from "./service/storage/LocalStorageService";
import { StorageService } from "./service/storage/StorageService";
import { CanvasUtils } from "./utils/CanvasUtils";
import { Dom } from "./utils/Dom";
import { Environment } from "./utils/Environment";
import { I18n } from "./i18n/I18n";
import { FrameUtils } from "./utils/FrameUtils";
import { LayerUtils } from "./utils/LayerUtils";
import { UserAgent } from "./utils/UserAgent";
import { Uuid } from "./utils/Uuid";
import { Deserializer } from "./utils/serialization/Deserializer";

/** Built-in palettes taken out: CosyRPG V1 and "Personnage 2D". */
const REMOVED_PALETTE_IDS = ["__cosyrpg", "__character-2d"];

function initTooltips_(): void {
  if (window.matchMedia("(hover: none)").matches) {
    // A tap would leave the tooltip on the screen.
    return;
  }
  $("body").tooltip({
    selector: "[rel=tooltip]"
  });
}

function init(): void {
  I18n.translateDocument();
  // This id is used to keep track of sessions in the BackupService.
  app.sessionId = Uuid.generate();

  const shortcutService = new ShortcutService();
  app.shortcutService = shortcutService;
  shortcutService.init();

  const size = DefaultSizeController.getDefaultSize();
  const fps = Constants.DEFAULT.FPS;
  const descriptor = new Descriptor(I18n.t("New sprite"), "");
  const piskel = new Piskel(size.width, size.height, fps, descriptor);

  const layer = new Layer(I18n.t("Layer 1"));
  const frame = new Frame(size.width, size.height);

  layer.addFrame(frame);
  piskel.addLayer(layer);

  const corePiskelController = new PiskelController(piskel);
  app.corePiskelController = corePiskelController;
  corePiskelController.init();

  const piskelController = new PublicPiskelController(corePiskelController);
  app.piskelController = piskelController;
  piskelController.init();

  const paletteImportService = new PaletteImportService();
  app.paletteImportService = paletteImportService;
  paletteImportService.init();

  const paletteService = new PaletteService();
  app.paletteService = paletteService;
  paletteService.addDynamicPalette(createCosyRpgV4Palette());
  paletteService.addDynamicPalette(new CurrentColorsPalette());
  paletteService.addDynamicPalette(createCharacterRolesPalette());
  paletteService.addDynamicPalette(createMapPalette());
  // CosyRPG V1 and "Personnage 2D" are no longer offered: CosyRPG V4 replaces
  // them when one of them was the palette chosen.
  if (
    REMOVED_PALETTE_IDS.includes(
      UserSettings.get(UserSettings.SELECTED_PALETTE)
    )
  ) {
    UserSettings.set(UserSettings.SELECTED_PALETTE, COSYRPG_V4_PALETTE_ID);
  }

  const selectedColorsService = new SelectedColorsService();
  app.selectedColorsService = selectedColorsService;
  selectedColorsService.init();

  const mouseStateService = new MouseStateService();
  app.mouseStateService = mouseStateService;
  mouseStateService.init();

  const paletteController = new PaletteController();
  app.paletteController = paletteController;
  paletteController.init();

  const currentColorsService = new CurrentColorsService(piskelController);
  app.currentColorsService = currentColorsService;
  currentColorsService.init();

  const palettesListController = new PalettesListController(
    currentColorsService
  );
  app.palettesListController = palettesListController;
  palettesListController.init();

  const cursorCoordinatesController = new CursorCoordinatesController(
    piskelController
  );
  app.cursorCoordinatesController = cursorCoordinatesController;
  cursorCoordinatesController.init();

  // Before the drawing controller, which sizes the canvas for the layout.
  const mobileLayoutController = new MobileLayoutController();
  mobileLayoutController.init();

  const drawingController = new DrawingController(
    piskelController,
    Dom.getElement<HTMLElement>("#drawing-canvas-container")
  );
  app.drawingController = drawingController;
  drawingController.init();

  const previewController = new PreviewController(
    piskelController,
    Dom.getElement<HTMLElement>("#animated-preview-canvas-container")
  );
  app.previewController = previewController;
  previewController.init();

  const minimapController = new MinimapController(
    piskelController,
    previewController,
    drawingController,
    Dom.getElement<HTMLElement>(".minimap-container")
  );
  app.minimapController = minimapController;
  minimapController.init();

  const framesListController = new FramesListController(
    piskelController,
    Dom.getElement<HTMLElement>("#preview-list-wrapper")
  );
  app.framesListController = framesListController;
  framesListController.init();

  const layersListController = new LayersListController(piskelController);
  app.layersListController = layersListController;
  layersListController.init();

  const tagsListController = new TagsListController(piskelController);
  app.tagsListController = tagsListController;
  tagsListController.init();

  const settingsController = new SettingsController(piskelController);
  app.settingsController = settingsController;
  settingsController.init();

  // Opened lazily: IndexedDB is only touched when the library is used.
  app.characterLibraryService = new CharacterLibraryService();
  app.decorLibraryService = new DecorLibraryService();
  app.driveSyncService = new DriveSyncService(app.decorLibraryService);
  app.driveSyncService.init();

  const dialogsController = new DialogsController(piskelController);
  app.dialogsController = dialogsController;
  dialogsController.init();

  const toolController = new ToolController();
  app.toolController = toolController;
  toolController.init();

  const selectionManager = new SelectionManager(piskelController);
  app.selectionManager = selectionManager;
  selectionManager.init();

  const mirrorModeService = new MirrorModeService();
  app.mirrorModeService = mirrorModeService;
  mirrorModeService.init();

  const historyService = new HistoryService(piskelController);
  app.historyService = historyService;
  historyService.init();

  const notificationController = new NotificationController();
  app.notificationController = notificationController;
  notificationController.init();

  const transformationsController = new TransformationsController();
  app.transformationsController = transformationsController;
  transformationsController.init();

  const characterLibraryPanelController = new CharacterLibraryPanelController(
    piskelController
  );
  app.characterLibraryPanelController = characterLibraryPanelController;
  characterLibraryPanelController.init();

  // Before the home screen, which lists the collection.
  const drawingsService = new DrawingsService(
    piskelController,
    new LibrarySync(
      piskelController,
      app.characterLibraryService,
      app.decorLibraryService
    )
  );
  app.drawingsService = drawingsService;
  drawingsService.init();

  // The home screen, shown over the editor at start.
  const studioController = new StudioController(
    piskelController,
    app.characterLibraryService
  );
  studioController.init();

  const progressBarController = new ProgressBarController();
  app.progressBarController = progressBarController;
  progressBarController.init();

  const canvasBackgroundController = new CanvasBackgroundController();
  app.canvasBackgroundController = canvasBackgroundController;
  canvasBackgroundController.init();

  const indexedDbStorageService = new IndexedDbStorageService(piskelController);
  app.indexedDbStorageService = indexedDbStorageService;
  indexedDbStorageService.init();

  const localStorageService = new LocalStorageService(piskelController);
  app.localStorageService = localStorageService;
  localStorageService.init();

  const fileDownloadStorageService = new FileDownloadStorageService();
  app.fileDownloadStorageService = fileDownloadStorageService;
  fileDownloadStorageService.init();

  const desktopStorageService = new DesktopStorageService(piskelController);
  app.desktopStorageService = desktopStorageService;
  desktopStorageService.init();

  const storageService = new StorageService(piskelController);
  app.storageService = storageService;
  storageService.init();

  const importService = new ImportService(piskelController);
  app.importService = importService;
  importService.init();

  const savedStatusService = new SavedStatusService(
    piskelController,
    historyService
  );
  app.savedStatusService = savedStatusService;
  savedStatusService.init();

  const backupService = new BackupService(piskelController);
  app.backupService = backupService;
  backupService.init();

  const beforeUnloadService = new BeforeUnloadService(piskelController);
  app.beforeUnloadService = beforeUnloadService;
  beforeUnloadService.init();

  const headerController = new HeaderController(
    piskelController,
    savedStatusService
  );
  app.headerController = headerController;
  headerController.init();

  const workspaceController = new WorkspaceController();
  workspaceController.init();

  const penSizeService = new PenSizeService();
  app.penSizeService = penSizeService;
  penSizeService.init();

  const penSizeController = new PenSizeController();
  app.penSizeController = penSizeController;
  penSizeController.init();

  const plantShapeController = new PlantShapeController();
  app.plantShapeController = plantShapeController;
  plantShapeController.init();

  const fileDropperService = new FileDropperService(piskelController);
  app.fileDropperService = fileDropperService;
  fileDropperService.init();

  const userWarningController = new UserWarningController(piskelController);
  app.userWarningController = userWarningController;
  userWarningController.init();

  const performanceReportService = new PerformanceReportService(
    piskelController,
    currentColorsService
  );
  app.performanceReportService = performanceReportService;
  performanceReportService.init();

  const pwaService = new PwaService();
  pwaService.init();

  const clipboardService = new ClipboardService(piskelController);
  app.clipboardService = clipboardService;
  clipboardService.init();

  const drawingLoop = new DrawingLoop();
  app.drawingLoop = drawingLoop;
  drawingLoop.addCallback(render, undefined);
  drawingLoop.start();

  initTooltips_();

  $.subscribe(Events.EXTERNAL_PISKEL_READY, function () {
    const externalPiskel = window._externalPiskel;
    if (!externalPiskel) {
      console.error("No external piskel found");
      return;
    }
    Deserializer.deserialize(externalPiskel, (piskel: Piskel) => {
      piskelController.setPiskel(piskel, { newDrawing: "store" });
    });
  });

  if (Environment.detectNodeWebkit() && UserAgent.isMac) {
    const gui = window.require("nw.gui");
    const mb = new gui.Menu({ type: "menubar" });
    mb.createMacBuiltin("PixelTools");
    gui.Window.get().menu = mb;
  }

  // Phone browsers are not on the supported list, but the mobile layout is
  // made for them: don't greet them with a warning.
  if (
    !Environment.isIntegrationTest() &&
    !MobileLayoutController.isTouchDevice() &&
    !UserAgent.isAppleTouch() &&
    UserAgent.isUnsupported()
  ) {
    $.publish(Events.DIALOG_SHOW, {
      dialogId: "unsupported-browser"
    });
  }

  function render(delta: number): void {
    drawingController.render();
    previewController.render(delta);
    framesListController.render();
  }

  app.getFirstFrameAsPng = function (): string {
    const frame = LayerUtils.mergeFrameAt(piskelController.getLayers(), 0);
    let canvas;
    if (frame instanceof RenderedFrame) {
      canvas = CanvasUtils.createFromImage(frame.getRenderedFrame());
    } else {
      canvas = FrameUtils.toImage(frame);
    }
    return canvas.toDataURL("image/png");
  };

  app.getFramesheetAsPng = function (): string {
    const renderer = new PiskelRenderer(piskelController);
    const framesheetCanvas = renderer.renderAsCanvas();
    return framesheetCanvas.toDataURL("image/png");
  };
}

app.init = init;
