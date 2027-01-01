# Le Studio : plan de la refonte

PixelTools devient le **Studio** du RPG cosy : l'endroit unique où vivent
toutes les images du jeu. Choix faits le 2026-12-15 :

- **Contenu :** toutes les images (persos, objets, tuiles, icônes).
- **Stockage :** en local d'abord. Le serveur sur le VPS viendra plus tard,
  seulement si quelqu'un d'autre doit dessiner aussi.
- **Refonte :** on garde le moteur de dessin (calques, images, outils), et on
  refait tout ce qu'il y a autour.

## Les étapes

Chaque étape donne un Studio utilisable. On en finit une avant de commencer
la suivante.

### 1. L'accueil et le créateur de personnage — fait (2026-12-15)

Le détail est dans [specs/studio.md](specs/studio.md).

- Un écran d'accueil : la galerie des dessins, avec les liens
  « Personnages », « Pièces » et « Monde ».
- Le créateur de personnage (aujourd'hui `cosyrpg/Tools/CreateurPersonnage.html`)
  entre dans le Studio. Il lit directement la bibliothèque : plus d'export
  en .zip à recharger.
- « Ouvrir dans l'éditeur » envoie le perso dans l'éditeur, chaque choix
  (corps, cheveux, yeux…) sur son propre calque, avec ses 8 poses.
- Une fois que ça marche, le fichier de `cosyrpg/Tools` est retiré, pour ne
  garder qu'une seule version.

### 2. La bibliothèque du jeu

- Toutes les images rangées par catégorie : Personnages, Objets, Tuiles,
  Icônes (et celles qu'on ajoute).
- Chaque image a un nom, une taille, ses images d'animation, et sa source
  qu'on peut rouvrir et retoucher.
- Recherche et vignettes animées.

### 3. Le lien avec le jeu

- On choisit une fois le dossier du jeu `cosyrpg`. Le Studio y range chaque
  image (en PNG, prête pour Unity) et sa source, dans `Assets/Art/<catégorie>/`.
- Le dossier du jeu devient le vrai rangement : Git garde l'historique, et
  rien ne se perd si le navigateur est vidé.
- Cela marche dans Chrome et Edge (ils peuvent écrire dans un dossier choisi),
  et dans la version bureau de PixelTools.

### 4. L'habillage — fait (2026-12-31)

- Menus en français, style de tanlatour.fr sur tous les écrans (couleurs et
  polices dans `src/css/polish.css` et `src/css/fonts.css`), utilisable sur
  iPad au stylet, sur téléphone et sans connexion.
- Une collection de dessins enregistrée toute seule sur l'appareil.

### 5. Le lien avec le drive — prêt (2027-01-01)

- Les décors redessinés se rangent tout seuls dans `CosyRPG/Graphismes`, sur
  le drive (Seafile). Le détail est dans
  [specs/decor-library.md](specs/decor-library.md).
- Le drive refuse les demandes d'un autre site : `src/server/drive.php` fait
  le relais. Il faut donc que l'hébergement du site exécute le PHP (8.1 ou plus).
- `cosyrpg/Tools/Dessins32/recevoir.js` met les dessins reçus dans le jeu.

### Plus tard : le serveur

- Un serveur sur le VPS, avec des comptes, pour partager la même
  bibliothèque à plusieurs. Le Studio est pensé pour que ce soit un ajout,
  pas une réécriture.
