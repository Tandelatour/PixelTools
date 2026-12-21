import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import type { JQueryEvent } from "@/lib/jquery-1.8.0";
import type { CurrentColorsService } from "@/service/CurrentColorsService";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import {
  PALETTE_RAMP_SIZE_CHOICES,
  getPaletteRampSize,
  setPaletteRampSize
} from "@/service/palette/PaletteRampSize";
import type {
  PaletteLike,
  PaletteService
} from "@/service/palette/PaletteService";
import { Dom } from "@/utils/Dom";
import { downloadProcreatePalette } from "@/service/ProcreatePackService";
import { I18n } from "@/i18n/I18n";
import {
  PaletteConvert,
  type PaletteConvertScope
} from "@/tools/transform/PaletteConvert";
import { Template } from "@/utils/Template";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";

const PRIMARY_COLOR_CLASSNAME = "palettes-list-primary-color";

const SECONDARY_COLOR_CLASSNAME = "palettes-list-secondary-color";
const ACTIVE_RAMP_CLASSNAME = "palettes-list-active-ramp";
const PALETTE_SHADE_TOOL_ID = "tool-palette-shade";

export class PalettesListController {
  usedColorService: CurrentColorsService;
  paletteService: PaletteService | undefined;
  paletteColorTemplate_: string | undefined;
  colorListContainer_: HTMLElement | undefined;
  colorPaletteSelect_: HTMLInputElement | undefined;
  rampSizeSelect_: HTMLSelectElement | undefined;
  paletteShadeNotice_: HTMLElement | undefined;
  isPaletteShadeSelected_: boolean;

  constructor(usedColorService: CurrentColorsService) {
    this.usedColorService = usedColorService;
    this.paletteService = app.paletteService;
    this.isPaletteShadeSelected_ = false;
  }

  init(): void {
    this.paletteColorTemplate_ = Template.get("palette-color-template");

    this.colorListContainer_ = Dom.getElement<HTMLElement>(
      ".palettes-list-colors"
    );
    this.colorPaletteSelect_ = Dom.getElement<HTMLInputElement>(
      ".palettes-list-select"
    );
    this.rampSizeSelect_ = Dom.getElement<HTMLSelectElement>(
      ".palettes-list-ramp-size"
    );
    this.rampSizeSelect_.innerHTML = PALETTE_RAMP_SIZE_CHOICES.map(
      (size) => '<option value="' + size + '">' + size + "</option>"
    ).join("");
    this.rampSizeSelect_.addEventListener(
      "change",
      this.onRampSizeSelected_.bind(this)
    );
    this.paletteShadeNotice_ = Dom.getElement<HTMLElement>(
      ".palettes-list-palette-shade-notice"
    );

    const createPaletteButton_ = Dom.getElement<HTMLElement>(
      ".create-palette-button"
    );
    const editPaletteButton_ = Dom.getElement<HTMLElement>(
      ".edit-palette-button"
    );

    assertInitialized(
      this.colorPaletteSelect_,
      "colorPaletteSelect_"
    ).addEventListener("change", this.onPaletteSelected_.bind(this));
    this.colorListContainer_.addEventListener(
      "mouseup",
      this.onColorContainerMouseup.bind(this)
    );
    this.colorListContainer_.addEventListener(
      "contextmenu",
      this.onColorContainerContextMenu.bind(this)
    );

    createPaletteButton_.addEventListener(
      "click",
      this.onCreatePaletteClick_.bind(this)
    );
    editPaletteButton_.addEventListener(
      "click",
      this.onEditPaletteClick_.bind(this)
    );
    Dom.getElement<HTMLElement>(".procreate-palette-button").addEventListener(
      "click",
      () => {
        const palette = this.getSelectedPalette_();
        if (palette) {
          downloadProcreatePalette(I18n.t(palette.name), palette.getColors());
        }
      }
    );

    const paletteConvert = new PaletteConvert();
    const convert = Dom.getElement<HTMLElement>(".palettes-list-convert");
    const convertMenu = Dom.getElement<HTMLElement>(
      ".palettes-list-convert-menu",
      convert
    );
    const setConvertMenuOpen = (open: boolean) => {
      convertMenu.hidden = !open;
      convert.classList.toggle("open", open);
    };
    convert.addEventListener("click", (evt) => {
      const target = evt.target as HTMLElement;
      const button = target.closest<HTMLElement>(
        ".palettes-list-convert-button"
      );
      if (button) {
        setConvertMenuOpen(false);
        this.convertToPalette_(
          paletteConvert,
          button.dataset.scope as PaletteConvertScope
        );
      } else if (target.closest(".palettes-list-convert-toggle")) {
        setConvertMenuOpen(convertMenu.hidden);
      }
    });
    document.addEventListener("mousedown", (evt) => {
      if (!convert.contains(evt.target as Node)) {
        setConvertMenuOpen(false);
      }
    });

    $.subscribe(
      Events.PALETTE_LIST_UPDATED,
      this.onPaletteListUpdated.bind(this)
    );
    $.subscribe(
      Events.CURRENT_COLORS_UPDATED,
      this.fillColorListContainer.bind(this)
    );
    $.subscribe(
      Events.PRIMARY_COLOR_SELECTED,
      this.highlightSelectedColors.bind(this)
    );
    $.subscribe(
      Events.SECONDARY_COLOR_SELECTED,
      this.highlightSelectedColors.bind(this)
    );
    $.subscribe(
      Events.USER_SETTINGS_CHANGED,
      this.onUserSettingsChange_.bind(this)
    );
    $.subscribe(Events.TOOL_SELECTED, this.onToolSelected_.bind(this));

    const shortcuts = Shortcuts;
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.COLOR.PREVIOUS_COLOR,
      this.selectPreviousColor_.bind(this)
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.COLOR.NEXT_COLOR,
      this.selectNextColor_.bind(this)
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.COLOR.SELECT_COLOR,
      this.selectColorForKey_.bind(this)
    );

    this.fillPaletteList();
    this.updateFromUserSettings();
    this.fillColorListContainer();
  }

  /** Gives the pixels in the scope the nearest colors of the selected palette. */
  convertToPalette_(
    paletteConvert: PaletteConvert,
    scope: PaletteConvertScope
  ): void {
    const palette = this.getSelectedPalette_();
    const colors = palette ? palette.getColors() : [];
    let message = "Choose a palette with colors first.";
    if (colors.length) {
      const changed = paletteConvert.apply(scope, colors);
      message = changed
        ? "Colors converted to the palette (undo with Ctrl+Z)."
        : "The colors already come from the palette.";
    }
    $.publish(Events.SHOW_NOTIFICATION, [
      { content: I18n.t(message), hideDelay: 3000 }
    ]);
  }

  fillPaletteList(): void {
    const palettes = assertInitialized(
      this.paletteService,
      "paletteService"
    ).getPalettes();

    const html = palettes
      .map(function (palette: PaletteLike) {
        return Template.replace('<option value="{{id}}">{{name}}</option>', {
          id: palette.id,
          name: palette.name
        });
      })
      .join("");
    assertInitialized(
      this.colorPaletteSelect_,
      "colorPaletteSelect_"
    ).innerHTML = html;
  }

  fillColorListContainer(): void {
    const colors = this.getSelectedPaletteColors_();

    const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
    const rampSize = getPaletteRampSize(paletteId);
    const container = assertInitialized(
      this.colorListContainer_,
      "colorListContainer_"
    );
    container.style.setProperty("--palette-ramp-size", String(rampSize));
    container.classList.toggle("palettes-list-wide-ramps", rampSize > 4);

    if (colors.length > 0) {
      const ramps = [];
      for (let index = 0; index < colors.length; index += rampSize) {
        const rampColors = colors.slice(index, index + rampSize);
        const rampHtml = rampColors
          .map((color: string, offset: number) => {
            if (!color) {
              return "";
            }
            return Template.replace(
              assertInitialized(
                this.paletteColorTemplate_,
                "paletteColorTemplate_"
              ),
              {
                color: color,
                index: index + offset + 1,
                title: color.toUpperCase()
              }
            );
          })
          .join("");
        ramps.push('<div class="palettes-list-ramp">' + rampHtml + "</div>");
      }
      const html = ramps.join("");
      assertInitialized(
        this.colorListContainer_,
        "colorListContainer_"
      ).innerHTML = html;

      this.highlightSelectedColors();
    } else {
      assertInitialized(
        this.colorListContainer_,
        "colorListContainer_"
      ).innerHTML = Template.get("palettes-list-no-colors-partial");
    }

    this.updatePaletteShadeUi_();
  }

  selectPalette(paletteId: string): void {
    UserSettings.set(UserSettings.SELECTED_PALETTE, paletteId);
  }

  getSelectedPaletteColors_(): string[] {
    let colors: string[] = [];
    const palette = this.getSelectedPalette_();
    if (palette) {
      colors = palette.getColors();
    }

    if (colors.length > Constants.MAX_PALETTE_COLORS) {
      colors = colors.slice(0, Constants.MAX_PALETTE_COLORS);
    }

    return colors;
  }

  getSelectedPalette_(): PaletteLike | null {
    const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
    return assertInitialized(
      this.paletteService,
      "paletteService"
    ).getPaletteById(paletteId);
  }

  selectNextColor_(): void {
    this.selectColor_(this.getCurrentColorIndex_() + 1);
  }

  selectPreviousColor_(): void {
    this.selectColor_(this.getCurrentColorIndex_() - 1);
  }

  getCurrentColorIndex_(): number {
    let currentIndex = 0;
    const selectedColor = document.querySelector<HTMLElement>(
      "." + PRIMARY_COLOR_CLASSNAME
    );
    if (selectedColor) {
      currentIndex = parseInt(String(selectedColor.dataset.colorIndex), 10) - 1;
    }
    return currentIndex;
  }

  selectColorForKey_(key: string): void {
    let index = parseInt(key, 10);
    index = (index + 9) % 10;
    this.selectColor_(index);
  }

  selectColor_(index: number): void {
    const colors = this.getSelectedPaletteColors_();
    const color = colors[index];
    if (color) {
      $.publish(Events.SELECT_PRIMARY_COLOR, [color]);
    }
  }

  onUserSettingsChange_(_evt: JQueryEvent, name: string): void {
    if (
      name == UserSettings.SELECTED_PALETTE ||
      name == UserSettings.PALETTE_RAMP_SIZES
    ) {
      this.updateFromUserSettings();
    }
  }

  onRampSizeSelected_(): void {
    const select = assertInitialized(this.rampSizeSelect_, "rampSizeSelect_");
    const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
    setPaletteRampSize(paletteId, parseInt(select.value, 10));
  }

  updateFromUserSettings(): void {
    const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
    this.fillColorListContainer();
    assertInitialized(this.colorPaletteSelect_, "colorPaletteSelect_").value =
      paletteId;
    assertInitialized(this.rampSizeSelect_, "rampSizeSelect_").value = String(
      getPaletteRampSize(paletteId)
    );
  }

  onToolSelected_(_evt: JQueryEvent, tool: { toolId?: string }): void {
    this.isPaletteShadeSelected_ = tool.toolId === PALETTE_SHADE_TOOL_ID;
    this.updatePaletteShadeUi_();
  }

  onPaletteSelected_(): void {
    const paletteId = assertInitialized(
      this.colorPaletteSelect_,
      "colorPaletteSelect_"
    ).value;
    this.selectPalette(paletteId);
    assertInitialized(this.colorPaletteSelect_, "colorPaletteSelect_").blur();
  }

  onCreatePaletteClick_(): void {
    $.publish(Events.DIALOG_SHOW, {
      dialogId: "create-palette"
    });
  }

  onEditPaletteClick_(): void {
    const paletteId = assertInitialized(
      this.colorPaletteSelect_,
      "colorPaletteSelect_"
    ).value;
    $.publish(Events.DIALOG_SHOW, {
      dialogId: "create-palette",
      initArgs: paletteId
    });
  }

  onColorContainerContextMenu(event: Event): void {
    event.preventDefault();
  }

  onColorContainerMouseup(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const color = target.dataset.color;

    if (color) {
      if (event.button == Constants.LEFT_BUTTON) {
        $.publish(Events.SELECT_PRIMARY_COLOR, [color]);
      } else if (event.button == Constants.RIGHT_BUTTON) {
        $.publish(Events.SELECT_SECONDARY_COLOR, [color]);
      }
    }
  }

  highlightSelectedColors(): void {
    this.removeClass_(PRIMARY_COLOR_CLASSNAME);
    this.removeClass_(SECONDARY_COLOR_CLASSNAME);

    let colorContainer = this.getColorContainer_(
      assertInitialized(
        app.selectedColorsService,
        "selectedColorsService"
      ).getSecondaryColor()
    );
    if (colorContainer) {
      colorContainer.classList.remove(PRIMARY_COLOR_CLASSNAME);
      colorContainer.classList.add(SECONDARY_COLOR_CLASSNAME);
    }

    colorContainer = this.getColorContainer_(
      assertInitialized(
        app.selectedColorsService,
        "selectedColorsService"
      ).getPrimaryColor()
    );
    if (colorContainer) {
      colorContainer.classList.remove(SECONDARY_COLOR_CLASSNAME);
      colorContainer.classList.add(PRIMARY_COLOR_CLASSNAME);
    }

    this.updatePaletteShadeUi_();
  }

  getColorContainer_(color: string | number): Element | null {
    return assertInitialized(
      this.colorListContainer_,
      "colorListContainer_"
    ).querySelector('.palettes-list-color[data-color="' + color + '"]');
  }

  removeClass_(cssClass: string): void {
    assertInitialized(this.colorListContainer_, "colorListContainer_")
      .querySelectorAll("." + cssClass)
      .forEach((element) => element.classList.remove(cssClass));
  }

  updatePaletteShadeUi_(): void {
    const colorListContainer = assertInitialized(
      this.colorListContainer_,
      "colorListContainer_"
    );
    colorListContainer
      .querySelectorAll("." + ACTIVE_RAMP_CLASSNAME)
      .forEach((element) => element.classList.remove(ACTIVE_RAMP_CLASSNAME));

    const needsSavedPalette =
      this.isPaletteShadeSelected_ &&
      UserSettings.get(UserSettings.SELECTED_PALETTE) ===
        Constants.CURRENT_COLORS_PALETTE_ID;
    assertInitialized(this.paletteShadeNotice_, "paletteShadeNotice_").hidden =
      !needsSavedPalette;

    if (needsSavedPalette || !this.isPaletteShadeSelected_) {
      return;
    }

    const primaryColor = assertInitialized(
      app.selectedColorsService,
      "selectedColorsService"
    ).getPrimaryColor();
    const colorElement = this.getColorContainer_(primaryColor);
    colorElement
      ?.closest(".palettes-list-ramp")
      ?.classList.add(ACTIVE_RAMP_CLASSNAME);
  }

  onPaletteListUpdated(): void {
    this.fillPaletteList();
    this.updateFromUserSettings();
  }
}
