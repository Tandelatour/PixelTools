# Export

## Purpose

Get the sprite out of Piskel in formats other tools and game engines use.
For saving work to continue editing later, see
[save-and-storage.md](save-and-storage.md).

## Behavior

- `export.content` PNG and GIF exports include all layers composed
  (respecting layer opacity) and all frames, including frames hidden from
  the preview.
- `export.content-other-formats` So do ZIP (unless split by layers),
  PixiJS and C file exports.

### Scale and resolution

Shared by all tabs at the top of the Export drawer:

- `export.scale` The **scale** slider goes from 1x to 32x (1x by default);
  pixels are replicated, never smoothed.
- `export.resolution` The **resolution** width and height inputs are kept
  in sync with the scale and with each other (the aspect ratio is fixed).
- `export.free-scale` Typing a resolution allows any scale, including
  fractional ones and scales above 32x.
- `export.saved` The scale, the last tab used (GIF by default) and
  **Loop repeatedly** are remembered across sessions.

### GIF

- `export.gif` Downloads an animated GIF. Frames without an explicit
  duration use the sprite's FPS; explicit per-frame durations take priority.
- `export.gif-loop` **Loop repeatedly** checkbox (on by default); off plays
  once.
- `export.gif-transparency` If the sprite has fewer than 256 colors and no
  layer has an opacity below 1, an unused color is picked as the GIF's
  transparent color. Otherwise transparent pixels are rendered on white.
- `export.gif-warning` A warning is shown when the sprite has 256 colors or
  more.
- `export.gif-tag` When the sprite has tags, a select exports only the
  frames of one tag, in its direction. All frames by default.
- `export.share` Where the device can share files (mostly phones and
  tablets), **Share** buttons in the GIF and PNG tabs open the system share
  sheet with the exported file instead of downloading it. When the browser
  refuses to share the GIF once it is ready, the next tap shares it.

### PNG

- `export.png-spritesheet` **Spritesheet**: all frames in a grid. The
  number of columns can be set, from 1 to the frame count (the best fit by
  default), and the number of rows follows. The resulting dimensions are
  displayed. With a single frame, the layout options are hidden.
- `export.png-download` **Download** saves the spritesheet as a `.png`.
- `export.png-json` **Download PNG + JSON** saves a ZIP containing the
  spritesheet and TexturePacker-compatible JSON metadata. The metadata
  contains the rectangle and duration of every frame.
- `export.json-tags` The JSON metadata of **Download PNG + JSON** and
  **PixiJS movie** also lists the tags: as `frameTags` with their name,
  frames and direction (the Aseprite format), and as `animations`, mapping
  each tag name to its frame names in playback order.
- `export.png-data-uri` **Open** shows the spritesheet as a data URI in a
  new window.
- `export.pixi` **PixiJS movie**: a ZIP containing the spritesheet PNG and
  a JSON metadata file describing each frame. Option to inline the image as
  a data URI in the JSON.
- `export.png-selected-frame` **Selected frame**: downloads only the
  current frame as a `.png`.

### ZIP

- `export.zip` One PNG per frame, named with a configurable **prefix**
  (default `sprite_`) and the zero-padded frame number, starting at 0.
- `export.zip-split-layers` **Split by layers**: one PNG per layer per
  frame (`l<layer>_<prefix><frame>.png`), with layers numbered from 0
  (bottom layer) and frames from 1.
- `export.zip-layer-names` With **index by layer names** (only offered
  when splitting by layers), the layer name replaces the layer number.

### Others

- `export.c-file` **C file**: a `.c` source file with `#define`s for the
  frame count, width and height, and a `uint32_t` array of pixel data per
  frame. Always at 1x: the export scale is ignored.

## UI and shortcuts

Export drawer in the right toolbar, with GIF, PNG, Zip and Others tabs.
No shortcuts.
