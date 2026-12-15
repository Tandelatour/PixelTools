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
import { RENAMED_BODIES } from "./CharacterLibraryDefaults";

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

/** Name of the layer an element is added on: "Cheveux – Courts". */
export const elementLayerName = function (element: LibraryElement): string {
  return element.category + " – " + element.name;
};

/** A layer name with a former body name ("Corps – Nain") brought up to date. */
const currentBodyName = (layerName: string): string => {
  const prefix = BODY_CATEGORY + " – ";
  if (layerName.startsWith(prefix)) {
    const name = layerName.slice(prefix.length);
    return prefix + (RENAMED_BODIES[name] ?? name);
  }
  return RENAMED_BODIES[layerName] ?? layerName;
};

/**
 * The body a sprite is built on: its topmost layer named after a body of the
 * library ("Corps – Nain masculin", or "Nain masculin" when the body was
 * opened), or after its former name.
 */
export const findBody = function (
  layerNames: string[],
  bodies: LibraryElement[]
): LibraryElement | undefined {
  for (let i = layerNames.length - 1; i >= 0; i--) {
    const names = [layerNames[i], currentBodyName(layerNames[i])];
    const body = bodies.find(
      (el) =>
        el.category === BODY_CATEGORY &&
        (names.includes(elementLayerName(el)) || names.includes(el.name))
    );
    if (body) {
      return body;
    }
  }
  return undefined;
};

/**
 * A layer holding an element, for a sprite of any size: centered, and moved
 * to follow the body's head or hips. Every frame shows the element's first
 * image, unless the sprite has as many frames as the element.
 */
export const createElementLayer = function (
  element: LibraryElement,
  name: string,
  width: number,
  height: number,
  frameCount: number,
  body?: LibraryElement
): Layer {
  const [ax, ay] = anchorShift(body, element);
  const dx = Math.floor((width - element.width) / 2) + ax;
  const dy = Math.floor((height - element.height) / 2) + ay;
  const sameCount = frameCount === element.frames.length;
  const layer = new Layer(name);
  for (let i = 0; i < frameCount; i++) {
    const frame = new Frame(width, height);
    CharacterLibrary.drawOnto(frame, element, sameCount ? i : 0, dx, dy);
    layer.addFrame(frame);
  }
  return layer;
};
