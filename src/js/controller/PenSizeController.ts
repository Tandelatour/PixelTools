import { Events } from "@/Events";
import { app } from "@/app";
import type { PenShape } from "@/service/pensize/PenSizeService";
import { Dom } from "@/utils/Dom";
import { assertInitialized } from "@/utils/core";
import { SizePicker } from "@/widgets/SizePicker";

/** One row of sizes per pen shape: a click picks the size and the shape. */
export class PenSizeController {
  squarePicker: SizePicker;
  roundPicker: SizePicker;

  constructor() {
    this.squarePicker = new SizePicker((size) =>
      this.onSizePickerChanged_(size, "square")
    );
    this.roundPicker = new SizePicker((size) =>
      this.onSizePickerChanged_(size, "round")
    );
  }

  init(): void {
    this.squarePicker.init(Dom.getElement<HTMLElement>(".pen-size-square"));
    this.roundPicker.init(Dom.getElement<HTMLElement>(".pen-size-round"));

    $.subscribe(Events.PEN_SIZE_CHANGED, this.onPenSizeChanged_.bind(this));
    this.updateSelectedOption_();
  }

  onSizePickerChanged_(size: number, shape: PenShape): void {
    const penSizeService = assertInitialized(
      app.penSizeService,
      "penSizeService"
    );
    penSizeService.setPenShape(shape);
    penSizeService.setPenSize(size);
  }

  onPenSizeChanged_(): void {
    this.updateSelectedOption_();
  }

  updateSelectedOption_(): void {
    const penSizeService = assertInitialized(
      app.penSizeService,
      "penSizeService"
    );
    const isRound = penSizeService.getPenShape() === "round";
    const selected = isRound ? this.roundPicker : this.squarePicker;
    const other = isRound ? this.squarePicker : this.roundPicker;
    other.clear();
    selected.setSize(penSizeService.getPenSize());
  }
}
