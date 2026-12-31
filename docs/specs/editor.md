# Editor

## Purpose

What every session has in common, whatever the feature: how the editor
starts, and how it talks to the user through dialogs, notifications and
progress bars.

## Behavior

### Startup

- `editor.loading` A "Loading PixelTools ..." screen is shown until the editor
  is ready.
- `editor.new-sprite` The editor starts on a new sprite named "New
  Piskel", at the default size (32×32 out of the box, see
  [settings.md](settings.md)), with one layer "Layer 1", one frame and 12
  FPS (or the maximum FPS preference, if lower). The pen tool is selected,
  and the colors are black and transparent.
- `editor.unsupported-browser` In browsers other than Chrome, Firefox and
  Edge, a dialog at startup warns that the browser is not supported and
  names it (Safari or Opera), or shows its full identity for any other
  browser. Browsers based on Chrome count as Chrome, except Opera.

### Layouts

- `editor.workspace` On a computer and a tablet, the drawing takes the whole
  window under one top bar. On its left: Gallery, actions (export, import,
  size, file, settings), transformations and tags, selection, move, and the
  timeline. In the middle, the name, which a tap renames. On its right: pen,
  eraser, paint bucket, all tools, layers, and the current color.
- `editor.side-bar` A small bar at the left of the drawing has the pen sizes,
  the color picker, undo and redo.
- `editor.popovers` Actions, transformations, tools, layers and colors open
  in a panel under their button, one at a time. A second tap on the button
  closes it. A touch on the drawing closes it without drawing, except for the
  layers and the colors from 1000px wide, which stay open while drawing.
- `editor.timeline` The timeline (preview, speed, onion skin and frames) shows
  under the drawing when there is more than one frame. Its button shows or
  hides it for the current drawing.
- `editor.fitted` A drawing seen whole stays so when its area changes size:
  rotation, timeline. Once zoomed, it keeps its zoom, in proportion.
- `editor.phone` Up to 700px wide, and on short touch screens, the phone
  layout applies: tools at the bottom, frames, panels and settings in
  drawers.
- `editor.no-hover` No tooltip shows on screens without hover.

### Sprite presets

Ready-made sizes for a game built on 32px tiles:

| Preset | Size | Grid spacing | Layers, bottom first |
|---|---|---|---|
| Small item | 16×16 | 8 | Item, Outline |
| Tile | 32×32 | 16 | Base, Details |
| UI icon | 32×32 | 8 | Icon, Outline |
| Character | 32×48 | 16 | Body, Clothes, Hair, Details, Outline |
| Tree / big prop | 64×96 | 32 | Shadow, Trunk, Foliage, Outline |
| Building | 96×96 | 32 | Walls, Roof, Details |

Creature presets also frame the visible size of the creature with guides:

| Preset | Size | Visible size | Grid spacing | Layers, bottom first |
|---|---|---|---|---|
| Cat | 32×32 | 24×20 | 16 | Body, Details, Outline |
| Dog | 32×32 | 30×26 | 16 | Body, Details, Outline |
| Horse | 64×64 | 60×56 | 32 | Body, Details, Outline |
| Goblin | 32×32 | 24×30 | 16 | Body, Clothes, Hair, Details, Outline |
| Dwarf | 32×48 | 30×36 | 16 | Body, Clothes, Hair, Details, Outline |
| Human | 32×48 | 28×44 | 16 | Body, Clothes, Hair, Details, Outline |
| Elf | 32×48 | 26×48 | 16 | Body, Clothes, Hair, Details, Outline |
| Ogre | 64×64 | 56×60 | 32 | Body, Clothes, Hair, Details, Outline |

- `editor.preset-new` The "New" list of the gallery has the presets with their size.
  Picking one starts a new drawing named after the preset, at its size, with
  its layers and one empty frame.
- `editor.preset-grid` A sprite created or resized from a preset turns the
  grid on with the preset's spacing. If the grid color is still the
  transparent default, it becomes light gray; a color picked by the user is
  kept.
- `editor.preset-character` The Character preset and the humanoid
  creature presets (Goblin, Dwarf, Human, Elf, Ogre) also select the
  CosyRPG V4 palette, and its first color, the outline ink, as primary color.
- `editor.preset-creature` A sprite created or resized from a creature
  preset gets guides around the visible size, replacing its guides: centered
  horizontally, standing on the bottom of the canvas with the same margin as
  on the sides, or less when the height is short. Guides that would fall on
  an edge of the canvas are left out. Guides are shown if they were hidden.

### Dialogs

- `editor.dialogs` Only one dialog is open at a time. A dialog closes with
  its close button, `Escape`, or a click outside it.

### Feedback

- `editor.notifications` Messages (save results, import errors, warnings)
  appear one at a time in a notification with a close button; all hide
  themselves after a few seconds.
- `editor.progress-bar` Long tasks, such as building a GIF or reading an
  image palette, show a progress bar with a percentage, only when they
  take more than 300 ms.

## UI and shortcuts

`Escape` closes the open dialog.
