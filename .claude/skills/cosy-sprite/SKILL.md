---
name: cosy-sprite
description: Dessine, convertit ou retouche des sprites pixel art pour le RPG cosy (vue de dessus, cases de 32 px, palette CosyRPG) et les livre en .piskel + PNG prêts à ouvrir dans Piskel. À utiliser dès que l'utilisateur joint une image, une esquisse ou un sprite à convertir pour son jeu, ou demande un nouveau sprite (objet, personnage, créature, arbre, décor), même s'il dit juste « fais-moi un chat » ou « convertis ça ».
---

# Sprites CosyRPG

Tout passe par `scripts/cosy-sprite.js`. Tu ne fabriques jamais un PNG ou un `.piskel` à la main : tu écris une **spec JSON** (le dessin en caractères) et le script la vérifie puis génère les fichiers. Le script refuse toute couleur hors palette, toute ligne de la mauvaise longueur et tout caractère absent de la légende, et il relit ses fichiers pour vérifier qu'aucun pixel n'est semi-transparent.

```sh
node scripts/cosy-sprite.js palette                      # les 64 couleurs par rampe
node scripts/cosy-sprite.js build sprites/<nom>.json --preview <scratchpad>/<nom>-preview.png
node scripts/cosy-sprite.js import <fichier.png|.piskel> --out sprites/<nom>.json [--preset <id>]
node scripts/cosy-sprite.js gpl --out misc/palettes/CosyRPG-64.gpl   # la palette pour le jeu
```

Les fichiers vont dans `sprites/` à la racine du repo, sauf si l'utilisateur donne un autre dossier.

## Déroulé

1. **Choisir le preset** (tableau ci-dessous) et donc le canevas, les calques et les guides. En cas de doute sur l'échelle, l'usage ou l'ancrage qui changerait vraiment le résultat, demande avant de dessiner.
2. **Écrire la spec.**
   - **Image générée par IA** (pixel art « en gros blocs ») : ne la redessine pas de mémoire. Un redessin à main levée perd la pose et le caractère du modèle, et l'utilisateur a jugé ce résultat nettement moins bon que le sien. Dans Piskel, l'import d'image propose **Nettoyer du pixel art IA**, qui retrouve la vraie grille, retire le fond et ramène les couleurs à la palette : propose-le en premier. Si tu dois le faire toi-même, reproduis l'image bloc par bloc à sa résolution native : un bloc devient un pixel, sans réduire pour tenir dans les guides.
   - **Esquisse ou photo** : redessine-la sur la grille finale, en gardant sa silhouette, ses proportions, son orientation et ses détails distinctifs.
   - **Sprite déjà en pixel art exact** (PNG à la bonne taille ou `.piskel`) : utilise `import`, qui ramène chaque pixel à la palette et donne une spec à retoucher.
3. **Construire** avec `--preview` (aperçu ×12 sur damier, grille tous les 8 px, ancrage en rouge), puis **regarder l'aperçu** avec Read. Corrige la spec et reconstruis jusqu'à ce que l'objet se lise clairement. Arrête-toi dès qu'il est lisible.
4. **Livrer** : donne les chemins du `.piskel` et du `.png`, la taille visible et l'ancrage indiqués par le script, les choix de couleurs faits faute d'équivalent dans la palette, et ce qui reste à décider. L'aperçu sert à ta vérification : ne le livre que si on te le demande.

## Format de la spec

```json
{
  "name": "Chat",
  "preset": "cat",
  "anchor": [16, 27],
  "fps": 8,
  "legend": { "o": "#030408", "g": "#6C757E", "c": "#E5DAAC" },
  "layers": [
    { "name": "Body", "rows": ["................", "..."] },
    { "name": "Outline", "frames": [["...", "..."], ["...", "..."]] }
  ]
}
```

- `preset` fixe la taille du canevas et les guides. Sans preset, donne `width` et `height`.
- Chaque ligne fait exactement la largeur du canevas, et il y a exactement autant de lignes que sa hauteur. `.` (ou une espace) est transparent.
- Les valeurs de la légende sont des couleurs CosyRPG exactes. Choisis des lettres mnémotechniques (`o` contour, `g` gris…).
- Les calques vont du bas vers le haut : le dernier recouvre les autres. Prends les noms de calques du preset.
- `rows` donne un calque d'une seule image. Pour une animation, utilise `frames` avec le même nombre d'images dans chaque calque.
- `anchor` est le pixel qui sert à placer le sprite dans le jeu, en général le bas-centre des pieds ou de la base du tronc.

## Tailles (cases de 32 px)

Les presets sont lus dans `src/js/model/piskel/SpritePresets.ts` : c'est la référence si ce tableau prend du retard.

| Preset | Canevas | Calques | Zone visible et placement |
| --- | --- | --- | --- |
| `item` objet ramassable | 16×16 | Item, Outline | ~10×10 pour un fruit ou une pierre, ~8×12 pour une potion |
| `icon` icône d'interface | 32×32 | Icon, Outline | Toute la case, avec 1–2 px de marge |
| `tile` tuile de sol | 32×32 | Base, Details | Toute la case, raccordable sur les bords |
| `character` personnage | 32×48 | Body, Clothes, Hair, Details, Outline | Pieds sur la même ligne dans toutes les images au sol |
| `tree` arbre ou grand décor | 64×96 | Shadow, Trunk, Foliage, Outline | Base près du bord bas, ancrage à la base du tronc |
| `building` bâtiment | 96×96 | Walls, Roof, Details | Base sur le bord bas |
| `cat` / `dog` / `horse` | 32×32 / 32×32 / 64×64 | Body, Details, Outline | Dans les guides : 24×20 / 30×26 / 60×56 |
| `goblin` / `dwarf` / `human` / `elf` / `ogre` | 32×32 / 32×48 ×3 / 64×64 | Body, Clothes, Hair, Details, Outline | Dans les guides : 24×30 / 30×36 / 28×44 / 26×48 / 56×60 |

Pour une créature, le script place les guides du preset. Le bas du dessin repose sur le guide horizontal du bas. Les guides sont un repère, pas une limite : un modèle plus grand garde sa taille native tant qu'il tient dans le canevas (le chat validé fait environ 30×22 dans 32×32). Compare toujours la taille d'un nouvel élément avec celle des sprites déjà validés.

Pour convertir un sprite venu d'une grille de 16 px, double le canevas (16×16 devient 32×32) et redessine les détails plutôt que de grossir les pixels.

## Dessin

- Garde la silhouette, les proportions, l'orientation, l'angle de vue et le cadrage du modèle. Simplifie les tremblements du trait et les détails trop fins pour la taille finale. Sur une photo d'esquisse, ignore le papier, les ombres de la photo et les marques parasites.
- Contour en `#030408`, sans anticrénelage. Retire les pixels isolés qui gênent la lecture, mais garde les irrégularités qui donnent du caractère.
- Regroupe ombres et reflets en zones cohérentes. Renforce le contraste seulement là où deux formes se confondent.
- Unity gère l'éclairage, les lueurs et les ombres portées : ne dessine ni halo ni ombre au sol, et laisse le fond transparent. Garde les indices de lumière du modèle. Si le volume se lit mal, ajoute un ombrage discret dans les creux et aux jonctions, sans direction de lumière.

## Palette

64 couleurs en 16 rampes de quatre, du foncé au clair (`node scripts/cosy-sprite.js palette`). Dessine dans une ou deux rampes par matière, et prends l'ombre et le reflet dans la même rampe que la couleur de base.

Les deux premières rampes forment une seule échelle de 8 gris légèrement froids, à pas réguliers : `#030408` (encre), `#22272E`, `#444A54`, `#6C757E`, `#959CA5`, `#BEC3C9`, `#E3E6E9`, `#FFFFFF`. Pour un objet gris, prends trois ou quatre gris voisins de cette échelle.

La palette n'a pas toutes les teintes du réel. Quand le modèle tombe entre deux rampes, garde la hiérarchie des valeurs (contour < ombre < base < reflet) plutôt que la teinte la plus proche, et signale ton choix. Choix de l'utilisateur, à reprendre pour rester cohérent :

- Animal gris (le chat validé) : corps anthracite `#22272E`, tête, pattes et intérieur des oreilles `#6C757E`, reflets et bout des pattes `#E3E6E9`, truffe `#FF8C6A`, contour `#030408`.
- Crème (museau, ventre) : `#E5DAAC`.
