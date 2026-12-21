import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { Descriptor } from "@/model/piskel/Descriptor";
import {
  buildFrames,
  DIRECTIONS,
  CREATOR_HEIGHT,
  CREATOR_WIDTH,
  type CreatorLibrary,
  type CreatorState,
  creatorLayers,
  creatorPalette,
  type LayeredGrid,
  layerColors,
  layerName
} from "./CharacterCreator";

/** Frames per second: the game's walk runs at 10, the idle pose at 6. */
const WALK_FPS = 10;
const IDLE_FPS = 6;

/**
 * The frames of the character, 8 by direction: the chosen direction, or
 * the 4 in the order of a game's sprite sheet.
 */
export const characterFrames = function (
  state: CreatorState,
  library: CreatorLibrary
): LayeredGrid[] {
  return state.envoi === "toutes"
    ? DIRECTIONS.flatMap((direction) =>
        buildFrames({ ...state, direction }, library)
      )
    : buildFrames(state, library);
};

/**
 * The character as a sprite of 8 frames of 32×48, with one layer per piece
 * (body, underwear, hair, eyes...), bottom first. Empty pieces get no layer.
 * With "the 4 directions", 32 frames: front, left, right, then back, the
 * order of a game's sprite sheet (down, left, right, up), 8 by 8.
 */
export const createCharacterPiskel = function (
  state: CreatorState,
  library: CreatorLibrary,
  name: string
): Piskel {
  const frames = characterFrames(state, library);
  const palette = creatorPalette(state);
  const piskel = new Piskel(
    CREATOR_WIDTH,
    CREATOR_HEIGHT,
    state.anim === "marche" ? WALK_FPS : IDLE_FPS,
    new Descriptor(name, "")
  );
  for (const layer of creatorLayers(library)) {
    const images = frames.map((g) => layerColors(g, layer, palette));
    if (images.every((rows) => rows.every((row) => row.every((c) => !c)))) {
      continue;
    }
    const own = new Layer(layerName(layer, state, library));
    for (const rows of images) {
      const frame = new Frame(CREATOR_WIDTH, CREATOR_HEIGHT);
      rows.forEach((row, y) =>
        row.forEach((color, x) => {
          if (color) {
            frame.setPixel(x, y, color);
          }
        })
      );
      own.addFrame(frame);
    }
    piskel.addLayer(own);
  }
  return piskel;
};
