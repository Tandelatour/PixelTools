# Studio

## Purpose

Make PixelTools the workshop of the CosyRPG images: a home screen leading
to the tools, and a character creator that builds characters from the
character library.

## Behavior

### Home screen

- `studio.home-at-start` The home screen opens over the editor at start
  (not in integration tests). It offers tiles: "Draw", "Create a
  character", "Create a plant", "Library" and "Maps and objects".
- `studio.draw` "Draw" closes the home screen and shows the editor, with
  the sprite as it was.
- `studio.library` "Library" closes the home screen and opens the
  character library window.
- `studio.home-button` The "Home" button, in the header and in the phone
  toolbar, opens the home screen again.
- `studio.escape` Escape goes from a creator back to the home screen,
  and from the home screen to the editor.
- `studio.home-preview` The creator tile shows the last character made.

### Character creator

- `studio.creator-pieces` The choices come from the character library, as
  it is when the creator opens, retouched and added elements included. A
  category the user added becomes one more choice, with "None".
- `studio.creator-choices` The creator picks the race, silhouette
  (masculine, or feminine: narrow shoulders, a marked waist, wider hips and
  a smaller head, with long hair behind the arms and a chest that shows under the tops), build (human: normal, short, wide, or short and wide), chest
  (none, 1, 2 or 3), skin, hair and its color, eyes, eyebrows, mouth,
  beard, ears, nose, cheeks, glasses and underwear color. Every choice is
  open to every body: no piece depends on the silhouette, and the clothes take its
  shape. Choosing the feminine silhouette also gives long
  lashes, thin eyebrows and a smile in place of the ones a masculine
  character starts with; going back takes them away. Both start the same way:
  bare-chested, in briefs, without hair (chest "none"). A feminine jaw narrows to a small chin, from the front and
  the side; hair falls behind it, and keeps the same shape on every
  human head. Choosing the
  goblin race gives a green skin, goblin ears and nose; leaving it takes
  them back.
  The outfit is an option, "None" at first: "Aventurier" (scarf, cape,
  belted coat, trousers and boots), "Mage" (purple robe with cyan runes)
  or "Ermite" (brown robe with a rope belt), and four gowns of another time:
  "Robe de bal" (bare shoulders, lace), "Robe à pèlerine" (short cape, gold
  braid), "Robe de village" (blouse, laced bodice, apron) and "Robe elfique"
  (long sleeves, gold belt). Every top and outfit takes the shape of the
  chest, from the front and the side. It has its own tab and layer,
  fits every body, is drawn for the front, back and side, and follows the
  walk and the breathing: hands stay out, the boots move with the feet. The
  same tab has tops (shirt, vest, mail, armor, robe, doublet, tank tops) and trousers
  with their shoes, to combine; choosing one takes the full outfit off, and
  the other way round. Hoods go over anything and end in a cowl on the
  shoulders: the hair is hidden, and a shadow goes from black at the top of
  the face to nothing under the nose. The "Assortie" hood takes the colors
  of the clothes; choosing a robe puts it on, and it can be taken off.
  The opening is an arch, as dark as the outlines over the brow and on
  both sides of the face, softer (75%) on the line that touches it. A full
  beard fills its width, straight on the sides with a dark moustache, then
  comes out over the cowl with a dark contour.
  A garment that is worn shows a row of colors under it: its original ones,
  or 16 CosyRPG V4 colors for its cloth, with their shade and light.
  Leather, metal, runes and trims keep their color. A matching hood
  follows the color of the clothes.
- `studio.creator-tabs` The choices are sorted in tabs: Body, Face, Hair,
  Outfit, Extras (glasses and the categories the user added) and Animation. Only
  the choices of one tab show; they scroll beside the preview. On a phone
  the preview sits small at the top, without the frames.
- `studio.creator-animation` The character is shown on 8 frames of 32×48:
  idle (breathing, and a blink on frames 6 and 7) or a walk. From the
  front or the back, the foot on the ground goes back under the body while
  the other comes forward, the far leg in the shade; from the side, the
  legs lean forward and back from the hip. The body goes up a pixel at the
  top of each step, and the feet stay on the ground.
- `studio.creator-directions` The Animation tab turns the character to the
  front, the back, the left or the right. Pieces drawn for the back or the
  side ("Courts (dos)", "Courts (côté)") are used there; the others are
  made from the front piece: hair covers the back of the head, face pieces
  are not seen from the back, and from the side the face shows its right
  half, the nose sticks out and the ears go behind the head. Every body
  has a side view in the library. The left side is the mirror of the
  right one. The piece thumbnails always show the front.
- `studio.creator-preview` The animated preview plays at 6 frames per
  second, 13 for the walk. Clicking a frame of the strip stops on it. The
  background can be grass, a checkerboard or night.
- `studio.creator-colors` The number of colors used is shown, in red above
  12.
- `studio.creator-random` "Random" makes a random character, with skins
  and pieces that suit its race. "Start again" brings back the default one.
- `studio.creator-kept` The character is kept between visits. A piece
  missing from the library goes back to the default choice.
  A character kept with the former man or woman body gets the masculine
  or feminine silhouette, and its chest if it was a woman.
- `studio.creator-open` "Open in the editor", after the same confirmation
  as a new sprite, replaces the sprite with the character: 8 frames of
  32×48 in the chosen direction, or 32 with "The 4 directions" (front,
  left, right, back: the rows of a game's sprite sheet), one layer per
  piece, named like "Corps – Normal masculin" or "Yeux – Ronds", bottom
  first. A piece hidden by another keeps all its
  pixels on its own layer. Empty pieces get no layer. The character grid
  is turned on.
- `studio.creator-export` "Export as PNG" downloads the character as a
  transparent sprite sheet at its real size, all pieces merged: a row of 8
  frames of 32×48 in the chosen direction, or 4 rows with "The 4
  directions". The file is named after the animation and the direction. The
  sprite in the editor does not change.

### Plant creator

- `studio.plant-models` The plant creator offers models: oak, apple tree, cherry
  blossom, birch, willow, fir tree, poplar, autumn tree, bush, flowering bush
  and hedge. Picking one also brings its usual colors, fruits and flowers.
- `studio.plant-choices` The colors of the foliage, trunk, fruits or flowers, the
  amount of fruits or flowers, the size and the shadow on the ground can be
  changed. Bushes and hedges have no trunk. Trees are 32×48, 64×64 or 96×96,
  bushes 32×32, 48×48 or 64×64, hedges 48×32, 64×32 or 96×48.
- `studio.plant-variants` Six plants with the same settings show under the
  preview; a click picks one. "Other variants" makes six more, "Random" changes
  the model and the colors too.
- `studio.plant-kept` The plant is kept between visits.
- `studio.plant-open` "Open in the editor", after the same confirmation as a new
  sprite, replaces the sprite with the plant: one image, with a layer for the
  shadow, the foliage, the trunk and the fruits or flowers. The foliage goes on
  behind the branches and the fruits.
- `studio.plant-export` "Export as PNG" downloads the plant at its real size on a
  transparent background.
