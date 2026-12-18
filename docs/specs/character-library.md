# Character library

## Purpose

Keep the pieces characters are made of (bodies, ears, hair, eyes,
mouths, ...) as a library the user can retouch and grow, then export it in
one file. A character editor can later build characters from it.

## Behavior

### Browsing

- `character-library.open-dialog` "Character library…" at the end of the
  "New…" menu opens the library window. It lists the elements by category,
  each with a thumbnail, its name and its status: original, modified or
  new.
- `character-library.defaults` The library comes with the pieces of the
  CosyRPG character creator, every one on a 32×48 canvas so that it lands
  in place on the body: 10 bodies (man, woman, short, wide, dwarf,
  goblin), goblin ears, hair, beards, eyes (with a closed image for the
  blink), eyebrows, mouths, noses, cheeks, glasses and underwear. They are
  drawn with the "Character – roles" palette, which the palettes list
  offers.
- `character-library.drawn` The pieces drawn or retouched by hand in
  PixelTools for CosyRPG are part of the provided library (hair, beards,
  ears, eyes, mouths, underwear). The copy of such a piece still kept in
  the browser is dropped when it is the same drawing, so it is not listed
  twice, also when it went down a row or got the outline since. Mouths
  and beards sit a row lower than at first, so the goblin's nose does not
  touch the mouth; the short noses then came down a row too, to just above
  the mouth. Hair and beards, drawn or not, get the outline on their outer
  edge. In the Studio creator, a beard follows the chest under the chin and
  passes in front of the body. A longer beard loses rows in its middle, so
  that only the end of its tip comes over the waistband, on every body.

### Retouching an element

- `character-library.open-element` Opening an element, after the same
  confirmation as a new sprite, replaces the sprite with a 32×48 one: a
  locked, faded "Reference" layer showing a plain character under the
  element, and a layer named after the element, selected. The sprite has
  as many frames as the element has images. The character grid and
  guides are turned on, and the "Character – roles" palette is selected.
- `character-library.add-layer` The library button of the layers panel
  opens "Add to the library": a category (or a new one), a name, filled in
  from the layer, and for a body where its head and hips sit compared with
  the normal body. Adding saves all the frames of the selected layer. The
  "Reference" layer, an empty layer, or a layer of more than 12 colors is
  refused with a message.
- `character-library.replace` Adding an element under the category and
  name of an existing one asks for confirmation, then replaces it. A
  provided element replaced this way is "modified".
- `character-library.reset` A modified element can be brought back to the
  original, after confirmation.
- `character-library.delete` An added element can be deleted, after
  confirmation. Original elements cannot be deleted.
- `character-library.kept` Added and retouched elements are kept in the
  browser between sessions.
- `character-library.backup` Where the browser can write files (Chrome or
  Edge on a computer), "Automatic backup…" of the panel asks once for a
  file, by default `bibliotheque-personnage-sauvegarde.json`, and writes the
  added and retouched elements in it, in the export format, a second after
  each change. When the browser asks again for the right to write (a new
  visit), the panel shows "Automatic backup paused" with "Resume the
  backup". "Stop" forgets the file and leaves it as it is. Elsewhere, the
  panel shows the date of the last export with "Export now". The backup
  line shows in "Edit" mode, and in "Use" mode too, in orange, when the
  backup is paused or the library changed and was not saved for 7 days.

### Sharing

- `character-library.export` "Export library" downloads
  `bibliotheque-personnage.json`, holding every element with its status.
  Pixels are written as rows of letters with a color legend, so the file
  stays readable.
- `character-library.import` "Import library" reads such a file: its
  modified and new elements replace the ones with the same category and
  name. A file that is not a library, or holds an invalid element, is
  refused with a message and changes nothing.

### Library panel

- `character-library.panel` A "Library" panel of the right column shows the
  elements of one category as thumbnails; it can be folded by clicking its
  title, and remembers the category, whether it is folded and its mode. A
  "Use / Edit" switch picks what a click on a thumbnail does; a line of help
  under the category says it.
- `character-library.panel-add` In "Use" mode, clicking a thumbnail adds the element as a
  new layer, named "Category – Name", above the current layer of the open
  sprite, and selects it. The element is centered on the sprite and follows
  the head or hips of a body already added (layer named after a body).
  Every frame shows its first image, unless the sprite has as many frames
  as the element. Undo removes the layer.
- `character-library.panel-duplicate` In "Edit" mode, clicking a thumbnail
  selects it and shows its name with two buttons: "Edit", which opens the
  element like the library window, and "Duplicate", which saves a copy named
  "<name> copie" as a new element and opens it. While another element is
  being edited, the picked one is also shown beside it ("Being edited" /
  its name), at the same zoom and crop, over a faded body, and the edited
  side follows the drawing.
- `character-library.panel-save` While an opened element's layer is in the
  sprite, a banner on top of the panel names it ("Category – Name") with
  "Save", which saves it back to the library keeping its category, name and
  anchors, and "Done", which ends the edit and hides the banner. In "Edit"
  mode, the "Export the library" button downloads
  `bibliotheque-personnage.zip`: the importable `bibliotheque-personnage.json`,
  a sheet `bibliotheque-personnage-planche.png` (a row per category, a 32×48
  cell per image of each element) and its index
  `bibliotheque-personnage-planche.json` (where each element's images sit,
  with category, name, status and anchors).

## UI and shortcuts

"New…" menu of the header, last option. Library button (📚) of the layers
panel. "Library" panel at the bottom of the right column, under "Palettes"; the
right column scrolls when the window is too short for all its panels. Double-clicking an element opens it.
