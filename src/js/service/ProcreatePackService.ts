import type { LibraryElement } from "@/model/library/CharacterLibrary";
import { CHARACTER_ROLE_COLORS } from "@/model/library/CharacterLibraryDefaults";
import {
  type DecorInput,
  type DecorSheet,
  layoutDecorSheets,
  type PackImage,
  type PackSheet,
  PROCREATE_PALETTE_SIZE,
  layoutProcreateSheets,
  procreateSheetIndex,
  procreateSwatches
} from "@/model/library/ProcreatePack";
import { COSYRPG_V4_COLORS } from "@/service/palette/CosyRpgPaletteV4";
import { DecorLibrary, type DecorEntry } from "@/model/library/DecorLibrary";
import type { Frame } from "@/model/Frame";
import { loadFrames } from "@/service/DecorLibraryService";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { FrameUtils } from "@/utils/FrameUtils";
import { Dom } from "@/utils/Dom";
import { FileUtils } from "@/utils/FileUtils";

export const PROCREATE_PACK_NAME = "pack-procreate-bibliotheque.zip";

const README = `Pack Procreate de la bibliothèque du créateur PixelTools

psd/   Un fichier par catégorie. Chaque élément dans chaque vue est un calque
       (« Courts – Côté »…). Calques d'aide : Grille, Repère corps, Étiquettes.
png/   Les mêmes planches à plat, éléments seuls sur fond transparent.
palettes/
       PixelTools – Bibliothèque : les 12 couleurs que le créateur recolore
       (peau, cheveux, vêtements). Retouchez avec celles-là.
       CosyRPG V4 1 à 5 : toute la palette du jeu, 30 couleurs par palette.
decors/
       Un fichier par catégorie de décors, à 32 px la case. Le calque
       « Modèle du jeu » montre l'image actuelle du jeu en transparence ;
       chaque image de chaque décor a son calque « (dessin) », avec ton
       dessin s'il est déjà fait, vide sinon.
planche-index.json
       La place de chaque case, pour remettre les retouches dans le créateur.

Dans Procreate : Galerie > Importer > le .psd. Palettes : touchez le fichier
.swatches dans Fichiers. Une case = 32×48 pixels : ne redimensionnez pas la
toile, utilisez un pinceau dur de 1 px et l'interpolation « Au plus proche ».
Pour renvoyer : masquez Grille, Repère corps et Étiquettes, puis Partager > PNG.
`;

const ROLE_ORDER = ["a", "w", "u", "j", "k", "r", "p", "H", "h", "o", "s", "z"];

const toCanvas = function (image: PackImage): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = Dom.getContext2d(canvas);
  const data = context.createImageData(image.width, image.height);
  data.data.set(image.data);
  context.putImageData(data, 0, 0);
  return canvas;
};

const toBase64 = function (bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
};

const swatchesFile = function (name: string, colors: string[]): string {
  const zip = new window.JSZip();
  zip.file("Swatches.json", procreateSwatches(name, colors));
  return zip.generate({ type: "base64" });
};

const imageData = (image: PackImage) => ({
  width: image.width,
  height: image.height,
  data: image.data
});

const frameImage = function (frame: Frame): PackImage {
  const canvas = FrameUtils.toImage(frame);
  const data = Dom.getContext2d(canvas).getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  );
  return { width: data.width, height: data.height, data: data.data };
};

/** The decors with their game images enlarged and their drawings, as pixels. */
const decorInputs = (entries: DecorEntry[]): Promise<DecorInput[]> =>
  Promise.all(
    // Maps are drawn in PixelTools.
    entries
      .filter((entry) => !entry.map)
      .map(async (entry) => {
        const { width, height } = DecorLibrary.targetSize(entry);
        const models = (await loadFrames(entry.frames)).map((frame) =>
          frameImage(DecorLibrary.enlarge(frame, width, height))
        );
        const drawings = entry.drawing
          ? (await loadFrames(entry.drawing.frames)).map(frameImage)
          : null;
        return {
          id: entry.id,
          category: entry.category,
          name: entry.name,
          width,
          height,
          models,
          drawings
        };
      })
  );

type Psd = {
  width: number;
  height: number;
  /** Bottom to top. */
  children: {
    name: string;
    top: number;
    left: number;
    opacity?: number;
    imageData: { width: number; height: number; data: Uint8ClampedArray };
  }[];
  imageData: { width: number; height: number; data: Uint8ClampedArray };
};

const writePsd = async function (psd: Psd): Promise<Uint8Array> {
  const { writePsdUint8Array } = await import("ag-psd");
  return writePsdUint8Array(psd, { generateThumbnail: false });
};

const decorPsdOf = function (sheet: DecorSheet): Promise<Uint8Array> {
  const full = (name: string, image: PackImage, opacity = 1) => ({
    name,
    top: 0,
    left: 0,
    opacity,
    imageData: imageData(image)
  });
  const composite = new Uint8ClampedArray(sheet.models.data);
  return writePsd({
    width: sheet.width,
    height: sheet.height,
    children: [
      full("Grille (à masquer avant export)", sheet.grid),
      full("Modèle du jeu (à masquer)", sheet.models, 0.35),
      ...sheet.layers.map((layer) => ({
        name: layer.name,
        top: layer.y,
        left: layer.x,
        imageData: imageData(layer.image)
      })),
      full("Étiquettes (à masquer)", sheet.labels)
    ],
    imageData: { width: sheet.width, height: sheet.height, data: composite }
  });
};

const psdOf = async function (sheet: PackSheet): Promise<Uint8Array> {
  const full = (name: string, image: PackImage, opacity = 1) => ({
    name,
    top: 0,
    left: 0,
    opacity,
    imageData: imageData(image)
  });
  const children = [
    full("Grille (à masquer avant export)", sheet.grid),
    ...(sheet.reference
      ? [full("Repère corps (à masquer)", sheet.reference, 0.3)]
      : []),
    ...sheet.layers.map((layer) => ({
      name: layer.name,
      top: layer.y,
      left: layer.x,
      imageData: imageData(layer.image)
    })),
    full("Étiquettes (à masquer)", sheet.labels)
  ];
  const composite = {
    width: sheet.width,
    height: sheet.height,
    data: new Uint8ClampedArray(sheet.width * sheet.height * 4)
  };
  composite.data.set(sheet.elements.data);
  return writePsd({
    width: sheet.width,
    height: sheet.height,
    children,
    imageData: composite
  });
};

const fileName = (name: string): string =>
  name.replace(/[\\/:*?"<>|]/g, "-").trim() || "Palette";

/**
 * Download a palette for Procreate: one .swatches file, or a zip of several
 * when it has more colors than a Procreate palette holds.
 */
export const downloadProcreatePalette = function (
  name: string,
  colors: string[]
): void {
  const base = fileName(name);
  const parts = Math.ceil(colors.length / PROCREATE_PALETTE_SIZE);
  if (parts <= 1) {
    const zip = new window.JSZip();
    zip.file("Swatches.json", procreateSwatches(name, colors));
    FileUtils.downloadAsFile(
      zip.generate({ type: "blob" }),
      base + ".swatches"
    );
    return;
  }
  const zip = new window.JSZip();
  for (let i = 0; i < parts; i++) {
    const part = `${name} - ${i + 1} sur ${parts}`;
    zip.file(
      fileName(part) + ".swatches",
      swatchesFile(
        part,
        colors.slice(
          i * PROCREATE_PALETTE_SIZE,
          (i + 1) * PROCREATE_PALETTE_SIZE
        )
      ),
      { base64: true }
    );
  }
  FileUtils.downloadAsFile(
    zip.generate({ type: "blob" }),
    base + " - Procreate.zip"
  );
};

/** A zip to retouch the library in Procreate: PSD and PNG per category, palettes. */
export const buildProcreatePack = async function (
  elements: LibraryElement[],
  decors: DecorEntry[] = []
): Promise<Blob> {
  const sheets = layoutProcreateSheets(elements);
  const decorSheets = layoutDecorSheets(await decorInputs(decors));
  const zip = new window.JSZip();
  zip.file("LISEZMOI.txt", README);
  zip.file(
    "planche-index.json",
    JSON.stringify(
      {
        ...procreateSheetIndex(sheets),
        decors: decorSheets.map((sheet) => ({
          file: sheet.file + ".psd",
          category: sheet.category,
          width: sheet.width,
          height: sheet.height,
          cells: sheet.cells
        }))
      },
      null,
      1
    )
  );
  const decorFolder = zip.folder("decors");
  for (const sheet of decorSheets) {
    decorFolder.file(sheet.file + ".psd", toBase64(await decorPsdOf(sheet)), {
      base64: true
    });
  }
  const psd = zip.folder("psd");
  const png = zip.folder("png");
  for (const sheet of sheets) {
    psd.file(sheet.file + ".psd", toBase64(await psdOf(sheet)), {
      base64: true
    });
    png.file(
      sheet.file + ".png",
      CanvasUtils.getBase64FromCanvas(toCanvas(sheet.elements)),
      { base64: true }
    );
  }
  const palettes = zip.folder("palettes");
  palettes.file(
    "PixelTools - Bibliotheque.swatches",
    swatchesFile(
      "PixelTools – Bibliothèque",
      ROLE_ORDER.map((role) => CHARACTER_ROLE_COLORS[role])
    ),
    { base64: true }
  );
  const parts = Math.ceil(COSYRPG_V4_COLORS.length / PROCREATE_PALETTE_SIZE);
  for (let i = 0; i < parts; i++) {
    const name = `CosyRPG V4 - ${i + 1} sur ${parts}`;
    palettes.file(
      name + ".swatches",
      swatchesFile(
        name,
        COSYRPG_V4_COLORS.slice(
          i * PROCREATE_PALETTE_SIZE,
          (i + 1) * PROCREATE_PALETTE_SIZE
        )
      ),
      { base64: true }
    );
  }
  return zip.generate({ type: "blob" });
};
