# Drawing tools

## Purpose

Tools that change pixels on the current frame of the current layer. They
are the core of the editor.

## Behavior

Common to all drawing tools:

- `drawing-tools.mouse-buttons` The **left button** uses the primary
  color, the **right button** uses the secondary color.
- `drawing-tools.highlight` Hovering the canvas highlights the target pixel
  with an overlay: dark over light pixels (lightness above 50%), and light over
  any other pixel, including transparent ones.
- `drawing-tools.highlight-size` The highlight covers the pen size on tools that
  use it, and one pixel on the others.
- `drawing-tools.highlight-outside` Moving the mouse off the sprite removes the
  highlight.
- `drawing-tools.undo` Each completed stroke or shape is a single undo
  step.
- `drawing-tools.tooltips` Each tool's tooltip shows its name, its
  current key and its modifier keys.
- `drawing-tools.clipping` Pixels outside the canvas bounds are ignored,
  so shapes and strokes that extend past the edge are clipped.
- `drawing-tools.transparent-color` Drawing with a transparent color is
  allowed and behaves like erasing.

- `drawing-tools.top-bar` On a computer and a tablet, the pen, the eraser, the
  paint bucket, the selection and the move tool have a button in the top bar.
  The selection button takes the last selection tool used. A second tap on
  the current tool opens the list of all tools, with their names.

`alt`+click and middle-click pick a color whatever the tool, see
[canvas.md](canvas.md).

| Claim | Tool | Key | Behavior | Modifiers |
| --- | --- | --- | --- | --- |
| `drawing-tools.pen` | Pen | `P` | Draws pixels along the mouse path, with no gaps when the mouse moves fast. |  |
| `drawing-tools.mirror-mode` | Vertical symmetry mode | `V` | Toggles left/right symmetry for drawing tools. It keeps the current tool active and mirrors every changed pixel across the vertical center axis. |  |
| `drawing-tools.paint-bucket` | Paint bucket | `B` | Flood-fills the contiguous area of the same color (4-connected). |  |
| `drawing-tools.magic-bucket` | Magic bucket | `A` | Replaces every pixel of the clicked color in the frame. | `ctrl`: all layers. `shift`: all frames. |
| `drawing-tools.eraser` | Eraser | `E` | Pen that draws transparent pixels. |  |
| `drawing-tools.stroke` | Stroke | `L` | Straight line from press to release, previewed while dragging. | `shift`: draw a "uniform" line, with the same number of pixels on each step (horizontal, vertical, 45°, 2:1, 3:1, ...). |
| `drawing-tools.rectangle` | Rectangle | `R` | Hollow rectangle from press to release. | `shift`: square. |
| `drawing-tools.circle` | Circle | `C` | Hollow ellipse inscribed in the dragged box. | `shift`: circle. |
| `drawing-tools.plant-shape` | Plant shapes | `W` | Helps to draw plants, in four modes: Branch, Leaves, Fill and One shape. As a single shape, leaf, long leaf, petal, stem and branch go from their base to their tip; grass, flower, foliage, bush, fir tree and rock fill the dragged box. | `shift`: with One shape, a multiple of 45°, or a square box. |
| `drawing-tools.move` | Move | `M` | Drags the frame content; pixels pushed outside are lost. | `alt`: wrap around the borders. `ctrl`: all layers. `shift`: all frames. |
| `drawing-tools.lighten` | Lighten | `U` | Lightens pixels under the pen once per stroke; a new stroke adds another lightening layer. | `ctrl`: darken. |
| `drawing-tools.palette-shade` | Palette shade | `G` | Moves palette pixels one shade within their 4-color row. Palette rows go from dark on the left to light on the right. Click the selected tool again to switch to darkening. | `ctrl`: darken. |
| `drawing-tools.dithering` | Dithering | `T` | Draws a checkerboard alternating primary and secondary colors. |  |
| `drawing-tools.blur` | Blur | `F` | Mixes the pixels under the pen with their neighbors, once per stroke; a new stroke blurs more. Transparent pixels are left alone, so the outline stays sharp. | `ctrl`: only use the colors of the selected palette. `shift`: blur the transparency too, so the edges fade. |
| `drawing-tools.color-picker` | Color picker | `O` | Click picks the color under the cursor as primary (right-click: secondary). |  |

- `drawing-tools.lighten-once` Lighten applies only once per pixel per stroke.
  With `shift`, it uses a stronger step.
- `drawing-tools.dithering-right-button` Dithering with the right button
  swaps the primary and secondary colors in the checkerboard.

### Plant shapes

- `drawing-tools.plant-shape-picker` While the tool is active, a panel on the
  left of the drawing area (above the palette on a phone) offers the shapes and
  the styles. Both are persisted as user settings.
- `drawing-tools.plant-branch` In Branch mode, the default, a line drawn by hand
  becomes a trunk, a branch or a root: smoothed, 3, 6, 9 or 14 pixels wide,
  thinner toward its end, light on its left, with a dark outline. An upright
  trunk of 9 pixels or more gets short roots at its lower end. Started on wood
  of the same color, the line joins it without an outline in between, and
  without roots.
- `drawing-tools.plant-fill` In Fill mode, the traced contour is evened out,
  closed on release and filled: foliage in calm masses, leaves one by one, a
  tuft of grass, wood, or rock. Light comes from the top left. Foliage leaves a
  shadow around the trunk and branches in front of it. Green foliage gets a
  yellow-green light when the palette has one.
- `drawing-tools.plant-pattern` In Leaves mode, the brush paints a foliage made
  of the picked shape, at 4, 6, 9 or 14 pixels. The stroke is lit as one volume
  from the top left: shapes on that side are light and in front, the others dark
  and behind. Leaves, petals, stems and branches point outward in various
  directions; the other shapes stay upright. A stroke is one undo step.
- `drawing-tools.plant-shade-count` Filled foliage has 3, 4, 5 (the default) or
  6 shades. They follow each other in the palette row, around the chosen color.
- `drawing-tools.plant-depth` Foliage, leaves and grass go behind the drawing
  (the default) or in front of it. Behind, they still cover pixels of their own
  colors. Branches, wood and rock always go in front.
- `drawing-tools.plant-colors` Wood, foliage and rock each remember their color:
  changing between them brings it back as the primary color. The default black
  is replaced when the tool is picked.
- `drawing-tools.plant-pattern-density` Dense fills the painted area, with a dark
  inside. Sparse leaves separate shapes.
- `drawing-tools.plant-pattern-colors` Shades uses the palette row of the current
  color. 2 colors adds patches of the secondary color.
- `drawing-tools.plant-shape-styles` For a single shape: Shaded, the default, colors the shape with
  the neighbors of the current color in its palette row, or computed shades for
  a color outside the selected palette. Filled uses the current color alone,
  Contour draws only the border.
- `drawing-tools.plant-shape-second-color` The heart of a flower and the trunk
  of a fir use the color of the other mouse button, unless it is transparent.
- `drawing-tools.plant-shape-variants` Grass, foliage, bushes and rocks change a
  little after each one drawn.
- `drawing-tools.plant-shape-thickness` The pen size is the thickness of stems
  and branches. The other shapes ignore it.

### Pen size

- `drawing-tools.pen-size-tools` Pen size applies to the pen,
  eraser, lighten, palette shade, dithering, blur, stroke, rectangle and circle tools. The paint
  bucket, magic bucket, move, color picker and selection tools ignore it.
- `drawing-tools.pen-size-shape` At a pen size of N, each pixel a tool draws
  becomes an N×N square: centered on the pixel for an odd size, and with the
  pixel at the bottom right of the center for an even size. Rectangles and
  circles keep the dragged bounds and get thicker inward.
- `drawing-tools.pen-round` With a round pen, each pixel a tool draws becomes
  a disc of diameter N instead of a square (a plus at size 3), and the cursor
  shows it. Rectangles and circles ignore the pen shape.
- `drawing-tools.pen-size-picker` The picker in the tool section offers a row
  of square pens, sizes 1 to 4, and a row of round pens, sizes 3, 5, 8 and 12.
  A click picks both the size and the shape. The default is square, size 1.
- `drawing-tools.pen-size-shortcuts` `[` and `]` decrease/increase the
  size between 1 and 32 and keep the pen shape. For a size missing from the
  row of the current shape, the last option of that row is selected, and shows
  the actual size as a number inside the option.
- `drawing-tools.pen-size-saved` The size and the shape are persisted as user
  settings.

## UI and shortcuts

Tool buttons in the top bar and in the list of all tools, with the
vertical-symmetry toggle. The pen sizes are in the bar at the left of the
drawing. On a phone, all are in the bottom bar. Tool keys are listed in the table above and can be remapped (see
[keyboard-shortcuts.md](keyboard-shortcuts.md)).
