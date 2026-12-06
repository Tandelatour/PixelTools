import { Events } from "@/Events";
import { app } from "@/app";
import { SpritePresets, SPRITE_PRESETS } from "@/model/piskel/SpritePresets";
import type { SavedStatusService } from "@/service/SavedStatusService";
import { I18n } from "@/i18n/I18n";
import { UserSettings } from "@/utils/UserSettings";
import type { PublicPiskelController } from "./piskel/PublicPiskelController";

/**
 * When embedded in piskelapp.com, the page adds a header containing the name of the currently edited sprite
 * This controller will keep the displayed name in sync with the actual piskel name
 */
export class HeaderController {
  piskelController: PublicPiskelController;
  savedStatusService: SavedStatusService;
  piskelName_: HTMLElement | null | undefined;

  constructor(
    piskelController: PublicPiskelController,
    savedStatusService: SavedStatusService
  ) {
    this.piskelController = piskelController;
    this.savedStatusService = savedStatusService;
  }

  init(): void {
    this.piskelName_ = document.querySelector<HTMLElement>(".piskel-name");
    this.initPresetMenu_();

    $.subscribe(
      Events.BEFORE_SAVING_PISKEL,
      this.onBeforeSavingPiskelEvent_.bind(this)
    );
    $.subscribe(
      Events.AFTER_SAVING_PISKEL,
      this.onAfterSavingPiskelEvent_.bind(this)
    );

    $.subscribe(
      Events.PISKEL_DESCRIPTOR_UPDATED,
      this.updateHeader_.bind(this)
    );
    $.subscribe(Events.PISKEL_RESET, this.updateHeader_.bind(this));
    $.subscribe(
      Events.PISKEL_SAVED_STATUS_UPDATE,
      this.updateHeader_.bind(this)
    );

    this.updateHeader_();
  }

  /** Fill the "New…" menu of the header with the sprite presets. */
  initPresetMenu_(): void {
    const menu =
      document.querySelector<HTMLSelectElement>(".new-sprite-preset");
    if (!menu) {
      return;
    }

    SPRITE_PRESETS.forEach((preset) => {
      const option = document.createElement("option");
      option.value = preset.id;
      option.textContent = SpritePresets.getDisplayLabel(preset);
      menu.appendChild(option);
    });

    menu.addEventListener("change", () => {
      const presetId = menu.value;
      // Go back to "New…" so the same preset can be picked again.
      menu.value = "";
      this.createFromPreset_(presetId);
    });
  }

  createFromPreset_(presetId: string): void {
    const preset = SpritePresets.get(presetId);
    if (
      !preset ||
      !window.confirm(
        I18n.t(
          "This will replace your current animation, are you sure you want to continue?"
        )
      )
    ) {
      return;
    }

    this.piskelController.setPiskel(SpritePresets.createPiskel(preset));
    SpritePresets.applyGrid(preset);
    if (preset.palette) {
      UserSettings.set(UserSettings.SELECTED_PALETTE, preset.palette);
      const palette = app.paletteService?.getPaletteById(preset.palette);
      const firstColor = palette?.getColors()[0];
      if (firstColor) {
        $.publish(Events.SELECT_PRIMARY_COLOR, [firstColor]);
      }
    }
  }

  updateHeader_(): void {
    try {
      let name = this.piskelController.getPiskel().getDescriptor().name;
      if (this.savedStatusService.isDirty()) {
        name = name + " *";
      }

      if (this.piskelName_) {
        this.piskelName_.textContent = name;
      }
    } catch (e) {
      console.warn(
        "Could not update header : " +
          (e instanceof Error ? e.message : String(e))
      );
    }
  }

  onBeforeSavingPiskelEvent_(): void {
    if (!this.piskelName_) {
      return;
    }
    this.piskelName_.classList.add("piskel-name-saving");
  }

  onAfterSavingPiskelEvent_(): void {
    if (!this.piskelName_) {
      return;
    }
    this.piskelName_.classList.remove("piskel-name-saving");
  }
}
