# Studio

## Purpose

Make PixelTools the workshop of the CosyRPG images: a home screen leading
to the tools, and a character creator that builds characters from the
character library.

## Behavior

### Home screen

- `studio.home-at-start` The home screen opens over the editor at start
  (not in integration tests). It offers three tiles: "Draw", "Create a
  character" and "Library".
- `studio.draw` "Draw" closes the home screen and shows the editor, with
  the sprite as it was.
- `studio.library` "Library" closes the home screen and opens the
  character library window.
- `studio.home-button` The "Home" button, in the header and in the phone
  toolbar, opens the home screen again.
- `studio.escape` Escape goes from the creator back to the home screen,
  and from the home screen to the editor.
- `studio.home-preview` The creator tile shows the last character made.

### Character creator

- `studio.creator-pieces` The choices come from the character library, as
  it is when the creator opens, retouched and added elements included. A
  category the user added becomes one more choice, with "None".
- `studio.creator-choices` The creator picks the race, shoulders (broad
  or narrow), build (human: normal, short, wide, or short and wide), chest
  (none, 1, 2 or 3), skin, hair and its color, eyes, eyebrows, mouth,
  beard, ears, nose, cheeks, glasses and underwear color. Every choice is
  open to every body: no piece depends on the shoulders. Choosing the
  goblin race gives a green skin, goblin ears and nose; leaving it takes
  them back.
- `studio.creator-tabs` The choices are sorted in tabs: Body, Face, Hair,
  Extras (glasses and the categories the user added) and Animation. Only
  the choices of one tab show; they scroll beside the preview. On a phone
  the preview sits small at the top, without the frames.
- `studio.creator-animation` The character is shown on 8 frames of 32×48:
  idle (breathing, and a blink on frames 6 and 7) or a walk seen from the
  front, where each foot lifts a pixel, shows its sole at the top of the
  step, and the body goes up a pixel.
- `studio.creator-preview` The animated preview plays at 6 frames per
  second, 10 for the walk. Clicking a frame of the strip stops on it. The
  background can be grass, a checkerboard or night.
- `studio.creator-colors` The number of colors used is shown, in red above
  12.
- `studio.creator-random` "Random" makes a random character, with skins
  and pieces that suit its race. "Start again" brings back the default one.
- `studio.creator-kept` The character is kept between visits. A piece
  missing from the library goes back to the default choice.
  A character kept with the former man or woman body gets the broad or
  narrow shoulders, and its chest if it was a woman.
- `studio.creator-open` "Open in the editor", after the same confirmation
  as a new sprite, replaces the sprite with the character: 8 frames of
  32×48, one layer per piece, named like "Corps – Normal masculin" or
  "Yeux – Ronds", bottom first. A piece hidden by another keeps all its
  pixels on its own layer. Empty pieces get no layer. The character grid
  is turned on.
