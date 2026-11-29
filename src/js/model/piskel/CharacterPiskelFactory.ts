import { Constants } from "@/Constants";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { Descriptor } from "./Descriptor";

/** Default document for a small, front-facing game character. */
export class CharacterPiskelFactory {
  static readonly WIDTH = 16;
  static readonly HEIGHT = 24;
  static readonly LAYER_NAMES: string[] = [
    "Corps",
    "Vêtements",
    "Cheveux",
    "Détails",
    "Contour"
  ];

  static create(name: string): Piskel {
    const piskel = new Piskel(
      CharacterPiskelFactory.WIDTH,
      CharacterPiskelFactory.HEIGHT,
      Constants.DEFAULT.FPS,
      new Descriptor(
        name,
        "Sprite de personnage 2D prêt à exporter vers Unity."
      )
    );

    CharacterPiskelFactory.LAYER_NAMES.forEach((layerName) => {
      const layer = new Layer(layerName);
      layer.addFrame(
        new Frame(CharacterPiskelFactory.WIDTH, CharacterPiskelFactory.HEIGHT)
      );
      piskel.addLayer(layer);
    });

    return piskel;
  }
}
