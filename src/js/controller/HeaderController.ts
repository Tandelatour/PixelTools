import { Events } from "@/Events";
import type { SavedStatusService } from "@/service/SavedStatusService";
import type { PublicPiskelController } from "./piskel/PublicPiskelController";

/** Keeps the name in the top bar in sync with the sprite. */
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

  updateHeader_(): void {
    try {
      const name = this.piskelController.getPiskel().getDescriptor().name;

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
