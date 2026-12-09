import { Events } from "@/Events";
import { app } from "@/app";
import { UserSettings } from "@/utils/UserSettings";

/** Select a palette, and its first color as primary color. */
export const selectPalette = function (paletteId: string): void {
  UserSettings.set(UserSettings.SELECTED_PALETTE, paletteId);
  const palette = app.paletteService?.getPaletteById(paletteId);
  const firstColor = palette?.getColors()[0];
  if (firstColor) {
    $.publish(Events.SELECT_PRIMARY_COLOR, [firstColor]);
  }
};
