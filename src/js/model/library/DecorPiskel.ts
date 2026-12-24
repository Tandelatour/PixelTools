import { Constants } from "@/Constants";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { Descriptor } from "@/model/piskel/Descriptor";
import {
  DRAWING_LAYER_NAME,
  DecorLibrary,
  type DecorSource,
  MODEL_LAYER_NAME,
  MODEL_OPACITY
} from "./DecorLibrary";

/**
 * A sprite to redraw a decor at 32 px a tile: a locked, faded "Modèle" layer
 * showing the game image enlarged to the new size, and a "Dessin" layer
 * above it, holding the drawing so far (empty the first time; a map starts
 * as a copy of its model, to retouch). There are as
 * many frames as images in the model, or in the drawing if it has more.
 */
export const createDecorPiskel = function (
  source: DecorSource,
  model: Frame[],
  drawing: Frame[] | null
): Piskel {
  const target = DecorLibrary.targetSize(source);
  // A map can have been made smaller or bigger: its model no longer fits.
  const resized =
    source.map !== undefined &&
    !!drawing?.length &&
    (drawing[0].getWidth() !== target.width ||
      drawing[0].getHeight() !== target.height);
  const width = resized ? drawing[0].getWidth() : target.width;
  const height = resized ? drawing[0].getHeight() : target.height;
  const piskel = new Piskel(
    width,
    height,
    Constants.DEFAULT.FPS,
    new Descriptor(source.name, source.category)
  );
  const count = Math.max(model.length, drawing?.length ?? 0);
  const modelLayer = new Layer(MODEL_LAYER_NAME);
  const drawingLayer = new Layer(DRAWING_LAYER_NAME);
  for (let i = 0; i < count; i++) {
    const image = model[Math.min(i, model.length - 1)];
    const big = resized
      ? new Frame(width, height)
      : DecorLibrary.enlarge(image, width, height);
    modelLayer.addFrame(big);
    const drawn = drawing?.[i] ?? (source.map ? big : undefined);
    drawingLayer.addFrame(
      drawn && drawn.getWidth() === width && drawn.getHeight() === height
        ? drawn.clone()
        : new Frame(width, height)
    );
  }
  modelLayer.setOpacity(MODEL_OPACITY);
  modelLayer.setLocked(true);
  piskel.addLayer(modelLayer);
  piskel.addLayer(drawingLayer);
  return piskel;
};
