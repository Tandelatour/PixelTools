import { Events } from "@/Events";
import { app } from "@/app";
import {
  SPRITE_PRESETS,
  type SpritePreset,
  SpritePresets
} from "@/model/piskel/SpritePresets";
import { Dom } from "@/utils/Dom";
import { ResizeUtils } from "@/utils/ResizeUtils";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { AnchorWidget } from "@/widgets/AnchorWidget";
import { SizeInput } from "@/widgets/SizeInput";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { AbstractSettingController } from "@/controller/settings/AbstractSettingController";
import { DefaultSizeController } from "./DefaultSizeController";

export class ResizeController extends AbstractSettingController {
  piskelController: PublicPiskelController;
  container: HTMLElement;
  anchorWidget: AnchorWidget;
  defaultSizeController: DefaultSizeController;
  widthInput: HTMLInputElement | undefined;
  heightInput: HTMLInputElement | undefined;
  resizeForm: HTMLElement | undefined;
  resizeContentCheckbox: HTMLInputElement | undefined;
  maintainRatioCheckbox: HTMLInputElement | undefined;
  sizeInputWidget: SizeInput | undefined;
  presetsContainer: HTMLElement | undefined;
  selectedPreset: SpritePreset | null = null;

  constructor(piskelController: PublicPiskelController) {
    super();
    this.piskelController = piskelController;

    this.container = Dom.getElement<HTMLElement>(".resize-canvas");

    const anchorWidgetContainer = Dom.getElement<HTMLElement>(
      ".resize-anchor-container",
      this.container
    );
    this.anchorWidget = new AnchorWidget(anchorWidgetContainer);
    this.defaultSizeController = new DefaultSizeController(piskelController);
  }

  init(): void {
    this.widthInput = Dom.getElement<HTMLInputElement>(
      '[name="resize-width"]',
      this.container
    );
    this.heightInput = Dom.getElement<HTMLInputElement>(
      '[name="resize-height"]',
      this.container
    );
    this.resizeForm = Dom.getElement<HTMLFormElement>("form", this.container);
    this.resizeContentCheckbox = Dom.getElement<HTMLInputElement>(
      ".resize-content-checkbox",
      this.container
    );
    this.maintainRatioCheckbox = Dom.getElement<HTMLInputElement>(
      ".resize-ratio-checkbox",
      this.container
    );

    this.sizeInputWidget = new SizeInput({
      widthInput: this.widthInput,
      heightInput: this.heightInput,
      initWidth: this.piskelController.getWidth(),
      initHeight: this.piskelController.getHeight()
    });

    const settings = UserSettings.get("RESIZE_SETTINGS");
    const origin =
      settings.origin in AnchorWidget.ORIGIN ? settings.origin : "TOPLEFT";
    this.anchorWidget.setOrigin(origin);

    if (settings.resizeContent) {
      this.resizeContentCheckbox.checked = true;
      this.anchorWidget.disable();
    }

    if (settings.maintainRatio) {
      this.maintainRatioCheckbox.checked = true;
    } else {
      // the SizeInput widget is enabled by default
      this.sizeInputWidget.disableSync();
    }

    this.addEventListener(this.resizeForm, "submit", this.onResizeFormSubmit_);
    this.addEventListener(
      this.resizeContentCheckbox,
      "change",
      this.onResizeContentChange_
    );
    this.addEventListener(
      this.maintainRatioCheckbox,
      "change",
      this.onMaintainRatioChange_
    );

    this.initPresets_();

    this.defaultSizeController.init();
  }

  /**
   * One button per sprite preset: it fills width and height, and the grid
   * spacing of the preset is applied when the canvas is resized.
   */
  initPresets_(): void {
    this.presetsContainer = Dom.getElement<HTMLElement>(
      ".resize-presets",
      this.container
    );
    SPRITE_PRESETS.forEach((preset) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button resize-preset-button";
      button.dataset.presetId = preset.id;
      button.dataset.testId = "resize-preset";
      button.textContent = SpritePresets.getDisplayLabel(preset);
      assertInitialized(this.presetsContainer, "presetsContainer").appendChild(
        button
      );
    });

    this.addEventListener(this.presetsContainer, "click", this.onPresetClick_);
    // Typing a size by hand means the preset no longer applies.
    this.addEventListener(
      assertInitialized(this.widthInput, "widthInput"),
      "input",
      this.clearSelectedPreset_
    );
    this.addEventListener(
      assertInitialized(this.heightInput, "heightInput"),
      "input",
      this.clearSelectedPreset_
    );
  }

  onPresetClick_(evt: Event): void {
    const button = (evt.target as HTMLElement).closest<HTMLElement>(
      "[data-preset-id]"
    );
    const preset = button && SpritePresets.get(button.dataset.presetId ?? "");
    if (!button || !preset) {
      return;
    }

    // Set the values directly: maintaining the aspect ratio would otherwise
    // change the other dimension.
    assertInitialized(this.widthInput, "widthInput").value = String(
      preset.width
    );
    assertInitialized(this.heightInput, "heightInput").value = String(
      preset.height
    );

    this.clearSelectedPreset_();
    this.selectedPreset = preset;
    button.classList.add("selected");
  }

  clearSelectedPreset_(): void {
    this.selectedPreset = null;
    this.presetsContainer
      ?.querySelector(".selected")
      ?.classList.remove("selected");
  }

  destroy(): void {
    this.updateUserPreferences_();

    this.anchorWidget.destroy();
    assertInitialized(this.sizeInputWidget, "sizeInputWidget").destroy();
    super.destroy();
  }

  onResizeFormSubmit_(evt: Event): void {
    evt.preventDefault();

    const currentPiskel = this.piskelController.getPiskel();
    const piskel = ResizeUtils.resizePiskel(currentPiskel, {
      width: parseInt(
        assertInitialized(this.widthInput, "widthInput").value,
        10
      ),
      height: parseInt(
        assertInitialized(this.heightInput, "heightInput").value,
        10
      ),
      origin: assertInitialized(this.anchorWidget.getOrigin(), "origin"),
      resizeContent: assertInitialized(
        this.resizeContentCheckbox,
        "resizeContentCheckbox"
      ).checked
    });

    assertInitialized(app.piskelController, "piskelController").setPiskel(
      piskel,
      {
        preserveState: true
      }
    );

    if (this.selectedPreset) {
      SpritePresets.applyGrid(this.selectedPreset);
      if (this.selectedPreset.visible) {
        this.piskelController.setGuides(
          SpritePresets.getGuides(this.selectedPreset)
        );
      }
    }

    $.publish(Events.CLOSE_SETTINGS_DRAWER);
  }

  onResizeContentChange_(evt: Event): void {
    const target = evt.target as HTMLInputElement;
    if (target.checked) {
      this.anchorWidget.disable();
    } else {
      this.anchorWidget.enable();
    }
  }

  onMaintainRatioChange_(evt: Event): void {
    const target = evt.target as HTMLInputElement;
    if (target.checked) {
      assertInitialized(this.sizeInputWidget, "sizeInputWidget").enableSync();
    } else {
      assertInitialized(this.sizeInputWidget, "sizeInputWidget").disableSync();
    }
  }

  updateUserPreferences_(): void {
    UserSettings.set("RESIZE_SETTINGS", {
      origin: assertInitialized(this.anchorWidget.getOrigin(), "origin"),
      resizeContent: !!assertInitialized(
        this.resizeContentCheckbox,
        "resizeContentCheckbox"
      ).checked,
      maintainRatio: !!assertInitialized(
        this.maintainRatioCheckbox,
        "maintainRatioCheckbox"
      ).checked
    });
  }
}
