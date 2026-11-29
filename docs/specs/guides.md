# Guides

## Purpose

Mark positions on the sprite, such as the ground line, the center or the
eyes of a character, to keep shapes aligned across frames. Guides are
lines drawn over the canvas; they are never part of the pixels.

## Behavior

### Guide tool

- `guides.create` With the guide tool, dragging on the sprite adds a
  guide on the pixel edge closest to the pointer: a mostly horizontal drag
  adds a vertical guide, a mostly vertical drag a horizontal one. The guide
  follows the pointer until the button is released.
- `guides.move` Dragging an existing guide moves it. A guide dropped on
  another one merges with it.
- `guides.remove` Dragging a guide out of the sprite removes it. While it
  is outside, it is drawn as about to be removed.
- `guides.tap` A click or tap without dragging neither adds, moves nor
  removes a guide, so a finger can't delete one by accident.
- `guides.no-drawing` The guide tool never changes pixels.
- `guides.touch-grab` A guide is grabbed within a few screen pixels of it,
  more with a finger than with a mouse, at any zoom.
- `guides.hover` With the guide tool, the guide under the pointer is
  highlighted and labeled with its position.
- `guides.show-on-edit` Dragging with the guide tool while guides are
  hidden shows them again.

### Display

- `guides.render` Guides are drawn across the whole sprite, over the
  pixels and the grid, in the guide color with a dark outline so they show
  on any color. They keep their place in the sprite when zooming and
  panning.
- `guides.toggle` `shift+G` and the **Show guides** preference hide and
  show the guides. Both change the same preference.

### Document

- `guides.per-sprite` Guides belong to the sprite, not to a frame or a
  layer: every frame and layer shows the same guides.
- `guides.undo` Adding, moving and removing guides are undo steps.
- `guides.saved` Guides are saved in `.piskel` files and in browser saves
  and backups.
- `guides.resize` Guides outside the sprite after a resize or a crop are
  dropped when the sprite is next loaded.

### Preferences (Grid tab)

- `guides.center` **Add center guides** adds a vertical and a horizontal
  guide through the middle of the sprite, between two pixels or through
  the middle of one for odd sizes.
- `guides.clear` **Remove all guides** removes them, as one undo step.
- `guides.color` **Guide color** picks the color of the guides, cyan by
  default.

## UI and shortcuts

Guide tool in the tools column, `K`. `shift+G` shows or hides the guides.
Guide preferences in the Grid tab of the preferences drawer.
