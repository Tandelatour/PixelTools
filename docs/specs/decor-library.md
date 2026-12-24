# Decor library

## Purpose

Keep every decor CosyRPG uses (water, grounds, cliffs, trees, plants,
rocks, the camp, the objects of the world) in one place, so each one can be
redrawn on the game's new 32 px grid, over the image the game shows today.

## Behavior

### The decors

- `decor-library.defaults` The library holds the decors the game uses
  today, as the game draws them, sorted by category: water, grounds,
  cliffs, trees, plants, rocks, camp and objects of the world. A decor
  keeps all the images of its animation (the ripples of the water, the
  flames, the stages of a crop). Tile sheets (edges of the water, the
  grass, the path, the cliff, the bridge) are one decor each. The things
  of the bag, the tools and weapons, the creatures and the interface
  images are there too.
- `decor-library.maps` The first category holds the maps: the world
  (512×512 tiles, the outline of the island), the tutorial as it is in the game
  and four empty zones of 128×128 tiles. A tile is several pixels, to leave room
  for details: 2 for the world, 16 for the tutorial, 8 for the zones. Each
  color is a kind of ground or a place.
- `decor-library.size` Each decor is redrawn at the same size in tiles, at
  32 px a tile: a 16 px image doubles, an image already in 32 px keeps its
  size.

### Browsing

- `decor-library.open-dialog` "Decor library…" in the "New…" menu, and the
  "Maps and objects" tile of the home screen, open the library window. It lists the
  decors by category, each with a thumbnail, its name, its size once
  redrawn and its status: to redraw or redrawn. A redrawn decor shows its
  drawing as thumbnail. A line counts the decors redrawn.

### Redrawing a decor

- `decor-library.open` Opening a decor, after the same confirmation as a
  new sprite, replaces the sprite with one of the new size: a locked,
  faded "Modèle" layer showing the game image enlarged without smoothing,
  and a "Dessin" layer above it, selected, holding the drawing so far
  (empty the first time). The sprite has as many frames as the decor has
  images. The grid is turned on, at a tile for big decors and half a tile
  for small ones, and the CosyRPG V4 palette is selected.
- `decor-library.open-map` A map opens at its own size, its drawing
  starting as a copy of the model, with the map palette selected and a grid
  line per tile (every 8 tiles on the world). While a map is picked, the window shows what each
  color means. A map can be resized: it is saved, listed and opened again
  at its new size, without the model, which no longer fits. Maps are left
  out of the Procreate pack.
- `decor-library.save` While a decor is open, the window names it and
  "Save the drawing" keeps all the frames of the "Dessin" layer as its
  drawing; the decor is then redrawn. A sprite that is no longer that
  decor (another size, no "Dessin" layer) is refused with a message.
- `decor-library.kept` Drawings are kept in the browser between sessions.
- `decor-library.reset` "Back to the model" forgets the drawing of a
  redrawn decor, after confirmation: it is to redraw again.
- `decor-library.download` "Download the PNG" downloads the drawing of a
  redrawn decor as one PNG, its images side by side, named after its
  category and name.
