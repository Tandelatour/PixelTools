import { Dom } from "@/utils/Dom";
import { Theme } from "@/utils/Theme";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { AbstractSettingController } from "@/controller/settings/AbstractSettingController";
import type { PreferencesController } from "@/controller/settings/PreferencesController";

export class MiscPreferencesController extends AbstractSettingController {
  piskelController: PublicPiskelController;
  preferencesController: PreferencesController;
  backgroundContainer: HTMLElement | undefined;

  constructor(
    piskelController: PublicPiskelController,
    preferencesController: PreferencesController
  ) {
    super();
    this.piskelController = piskelController;
    this.preferencesController = preferencesController;
  }

  init(): void {
    this.backgroundContainer = Dom.getElement<HTMLElement>(
      ".background-picker-wrapper"
    );
    this.addEventListener(
      this.backgroundContainer,
      "click",
      this.onBackgroundClick_
    );

    // Highlight selected background :
    const background = UserSettings.get(UserSettings.CANVAS_BACKGROUND);
    const selectedBackground = this.backgroundContainer.querySelector(
      "[data-background=" + background + "]"
    );
    if (selectedBackground) {
      selectedBackground.classList.add("selected");
    }

    const themeSelect = Dom.getElement<HTMLSelectElement>(".theme-select");
    themeSelect.value = Theme.get();
    this.addEventListener(themeSelect, "change", () =>
      Theme.set(themeSelect.value === "light" ? "light" : "dark")
    );

    // Max FPS
    const maxFpsInput = Dom.getElement<HTMLInputElement>(".max-fps-input");
    maxFpsInput.value = String(UserSettings.get(UserSettings.MAX_FPS));
    this.addEventListener(maxFpsInput, "change", this.onMaxFpsChange_);

    // Color format
    const colorFormat = UserSettings.get(UserSettings.COLOR_FORMAT);
    const colorFormatSelect = Dom.getElement<HTMLSelectElement>(
      ".color-format-select"
    );
    const selectedColorFormatOption = colorFormatSelect.querySelector(
      'option[value="' + colorFormat + '"]'
    );
    if (selectedColorFormatOption) {
      selectedColorFormatOption.setAttribute("selected", "selected");
    }
    this.addEventListener(
      colorFormatSelect,
      "change",
      this.onColorFormatChange_
    );

    const touchLoupeCheckbox = Dom.getElement<HTMLInputElement>(
      ".touch-loupe-checkbox"
    );
    touchLoupeCheckbox.checked = UserSettings.get(UserSettings.TOUCH_LOUPE);
    this.addEventListener(touchLoupeCheckbox, "change", (evt: Event) => {
      UserSettings.set(
        UserSettings.TOUCH_LOUPE,
        (evt.currentTarget as HTMLInputElement).checked
      );
    });

    // Layer preview opacity
    const layerPreviewToggle = Dom.getElement<HTMLInputElement>(
      ".layer-preview-toggle"
    );
    layerPreviewToggle.checked = UserSettings.get(UserSettings.LAYER_PREVIEW);
    this.addEventListener(
      layerPreviewToggle,
      "change",
      this.onLayerPreviewToggleChange_
    );

    const layerOpacityInput = Dom.getElement<HTMLInputElement>(
      ".layer-opacity-input"
    );
    layerOpacityInput.value = String(
      UserSettings.get(UserSettings.LAYER_OPACITY)
    );
    this.addEventListener(
      layerOpacityInput,
      "change",
      this.onLayerOpacityChange_
    );
    this.addEventListener(
      layerOpacityInput,
      "input",
      this.onLayerOpacityChange_
    );
    this.updateLayerOpacityText_(layerOpacityInput.value);
    this.updateLayerPreviewControls_(layerPreviewToggle.checked);
  }

  onBackgroundClick_(evt: Event): void {
    const target = evt.target as HTMLInputElement;
    const background = target.dataset.background;
    if (background) {
      UserSettings.set(UserSettings.CANVAS_BACKGROUND, background);
      const selected = assertInitialized(
        this.backgroundContainer,
        "backgroundContainer"
      ).querySelector(".selected");
      if (selected) {
        selected.classList.remove("selected");
      }
      target.classList.add("selected");
    }
  }

  onColorFormatChange_(evt: Event): void {
    UserSettings.set(
      UserSettings.COLOR_FORMAT,
      (evt.target as HTMLInputElement).value
    );
  }

  onMaxFpsChange_(evt: Event): void {
    const target = evt.target as HTMLInputElement;
    const fps = parseInt(target.value, 10);
    if (fps && !isNaN(fps)) {
      UserSettings.set(UserSettings.MAX_FPS, fps);
    } else {
      target.value = String(UserSettings.get(UserSettings.MAX_FPS));
    }
  }

  onLayerOpacityChange_(evt: Event): void {
    const target = evt.target as HTMLInputElement;
    const opacity = parseFloat(target.value);
    if (!isNaN(opacity)) {
      UserSettings.set(UserSettings.LAYER_OPACITY, opacity);
      this.updateLayerOpacityText_(opacity);
    } else {
      target.value = String(UserSettings.get(UserSettings.LAYER_OPACITY));
    }
  }

  onLayerPreviewToggleChange_(evt: Event): void {
    const isEnabled = (evt.target as HTMLInputElement).checked;
    UserSettings.set(UserSettings.LAYER_PREVIEW, isEnabled);
    this.updateLayerPreviewControls_(isEnabled);
  }

  updateLayerPreviewControls_(isEnabled: boolean): void {
    const opacityInput = Dom.getElement<HTMLInputElement>(
      ".layer-opacity-input"
    );
    const opacityContainer = Dom.getElement<HTMLElement>(
      ".settings-layer-preview-opacity"
    );
    const state = Dom.getElement<HTMLElement>(".layer-preview-state");
    opacityInput.disabled = !isEnabled;
    opacityContainer.classList.toggle("is-disabled", !isEnabled);
    state.textContent = isEnabled ? "On" : "Off";
  }

  updateLayerOpacityText_(opacity: string | number): void {
    const layerOpacityText = Dom.getElement<HTMLElement>(".layer-opacity-text");
    layerOpacityText.innerHTML = Number(opacity).toFixed(2);
  }
}
