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
  grass, the path, the cliff, the bridge) are one decor each. Every decor
  comes with a drawing at 32 px in the CosyRPG V2 palette (the plain
  water, the ripples and the grass redrawn by hand, the others converted
  from the game image: edges smoothed, outlined in #030408, no ground
  shadow): they count as redrawn until the user saves
  their own, and "Back to the
  model" then brings the provided drawing back.
- `decor-library.size` Each decor is redrawn at the same size in tiles, at
  32 px a tile: a 16 px image doubles, an image already in 32 px keeps its
  size.

### Browsing

- `decor-library.open-dialog` "Decor library…" in the "New…" menu, and the
  "Decors" tile of the home screen, open the library window. It lists the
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
  for small ones, and the CosyRPG V2 palette is selected.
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
