import { Palette } from "@/model/Palette";
import { CHARACTER_ROLE_COLORS } from "@/model/library/CharacterLibraryDefaults";

/**
 * The colors the character library is drawn with: outline, skin (3 tones),
 * cheeks, mouth, white, cloth (2 tones), hair (3 tones). A character editor
 * swaps these for the chosen skin, hair and cloth colors, so pieces drawn
 * with them can be recolored.
 */
export const CHARACTER_ROLES_PALETTE_ID = "__character-roles";

export const createCharacterRolesPalette = function (): Palette {
  return new Palette(
    CHARACTER_ROLES_PALETTE_ID,
    "Character – roles",
    Object.values(CHARACTER_ROLE_COLORS)
  );
};
