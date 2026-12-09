import { Constants } from "@/Constants";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { Descriptor } from "@/model/piskel/Descriptor";
import {
  anchorShift,
  BODY_CATEGORY,
  CharacterLibrary,
  type LibraryElement,
  REFERENCE_LAYER_NAME
} from "./CharacterLibrary";

/** Opacity of the reference layer, so the element stands out on it. */
export const REFERENCE_OPACITY = 0.35;

/**
 * A sprite to retouch an element: a locked, faded "Reference" layer showing
 * the rest of a character, and the element's own layer above it.
 * `references` are drawn in order; the ones of the element's category are
 * skipped. When the element is a body, the others follow its anchors.
 */
export const createElementPiskel = function (
  element: LibraryElement,
  references: LibraryElement[]
): Piskel {
  const { width, height } = element;
  const piskel = new Piskel(
    width,
    height,
    Constants.DEFAULT.FPS,
    new Descriptor(element.name, element.category)
  );

  const others = references.filter((ref) => ref.category !== element.category);
  const body =
    element.category === BODY_CATEGORY
      ? element
      : others.find((ref) => ref.category === BODY_CATEGORY);

  const reference = new Layer(REFERENCE_LAYER_NAME);
  const own = new Layer(element.name);
  element.frames.forEach((_rows, index) => {
    const frame = new Frame(width, height);
    others.forEach((ref) => {
      const [dx, dy] = anchorShift(body, ref);
      CharacterLibrary.drawOnto(frame, ref, index, dx, dy);
    });
    reference.addFrame(frame);
    own.addFrame(CharacterLibrary.toFrame(element, index));
  });
  reference.setOpacity(REFERENCE_OPACITY);
  reference.setLocked(true);

  piskel.addLayer(reference);
  piskel.addLayer(own);
  return piskel;
};
