type Locale = "en" | "fr";

type I18nApi = {
  t: (text: string) => string;
  translateHtml: (html: string) => string;
  translateDocument: () => void;
  getLocale: () => Locale;
  setLocale: (locale: Locale) => void;
};

const STORAGE_KEY = "piskel.locale";

// English is the source language. Keeping strings as keys lets legacy HTML
// templates participate in localisation without changing their structure.
const french: Record<string, string> = {
  "Loading PixelTools ...": "Chargement de PixelTools…",
  "New sprite": "Nouveau sprite",
  "Layer 1": "Calque 1",
  "This will replace your current animation, are you sure you want to continue?":
    "Cette action remplacera votre animation actuelle. Voulez-vous continuer ?",
  "This will erase your current workspace. Continue ?":
    "Cette action effacera votre espace de travail actuel. Continuer ?",
  "Are you sure you want to delete this session?":
    "Voulez-vous vraiment supprimer cette session ?",
  "Your current sprite has unsaved changes. Are you sure you want to quit?":
    "Votre sprite actuel comporte des modifications non enregistrées. Voulez-vous vraiment quitter ?",
  "This will erase your current sprite. Continue ?":
    "Cette action effacera votre sprite actuel. Continuer ?",
  "This will permanently DELETE this sprite from your computer. Continue ?":
    "Cette action supprimera définitivement ce sprite de votre ordinateur. Continuer ?",
  "Keyboard shortcuts": "Raccourcis clavier",
  "Performance problem detected, learn more.":
    "Problème de performances détecté : en savoir plus.",
  "Performance problem detected:": "Problème de performances détecté :",
  "learn more": "en savoir plus",
  "The current sprite may exceed the recommendations for PixelTools.":
    "Le sprite actuel dépasse peut-être les recommandations de PixelTools.",
  "You can ignore this warning and continue working with your sprite but you might experience the following issues:":
    "Vous pouvez ignorer cet avertissement et continuer à travailler, mais vous risquez :",
  "saving failures": "des échecs d’enregistrement",
  slowdowns: "des ralentissements",
  crashes: "des plantages",
  "If you ignore this warning, please save often!":
    "Si vous ignorez cet avertissement, enregistrez souvent !",
  "Your sprite, compared with the recommended limits:":
    "Votre sprite, comparé aux limites recommandées :",
  "sprite resolution": "taille du sprite",
  "number of layers": "nombre de calques",
  "number of frames": "nombre d’images",
  "number of colors used": "nombre de couleurs utilisées",
  "Several of these values are close to their limit at the same time.":
    "Plusieurs de ces valeurs sont proches de leur limite en même temps.",
  "This icon will remain on the bottom-right of the application until the performance issue is fixed. You can click on it at anytime to display this information again.":
    "Cette icône reste en bas à droite de l’application tant que le problème n’est pas réglé. Cliquez dessus à tout moment pour revoir ces informations.",
  "Create a new sprite": "Créer un nouveau sprite",
  "Create a sprite from a preset size":
    "Créer un sprite à partir d'une taille préfaite",
  "New…": "Nouveau…",
  Presets: "Préfaits",
  "Small item": "Petit objet",
  Tile: "Tuile",
  "UI icon": "Icône UI",
  Character: "Personnage",
  "Tree / big prop": "Arbre / grand décor",
  Building: "Bâtiment",
  Cat: "Chat",
  Dog: "Chien",
  Horse: "Cheval",
  Goblin: "Gobelin",
  Dwarf: "Nain",
  Human: "Humain",
  Elf: "Elfe",
  Ogre: "Ogre",
  Item: "Objet",
  Outline: "Contour",
  Base: "Base",
  Details: "Détails",
  Icon: "Icône",
  Body: "Corps",
  Clothes: "Vêtements",
  Hair: "Cheveux",
  Shadow: "Ombre",
  Trunk: "Tronc",
  Foliage: "Feuillage",
  Walls: "Murs",
  Roof: "Toit",
  "Open as a new drawing": "ouvrir comme nouveau dessin",
  "add as layer": "ajouter comme calque",
  "Clean up AI pixel art": "Nettoyer du pixel art IA",
  "Pixel size": "Taille d'un pixel",
  "Remove background": "Retirer le fond",
  "Fit inside the guides": "Tenir dans les guides",
  "Result:": "Résultat :",
  "palette:": "palette :",
  "image colors": "couleurs de l'image",
  "No drawing found in the image.": "Aucun dessin trouvé dans l'image.",
  "Split into elements": "Découper par élément",
  "One frame per element": "Une image par élément",
  "One layer per element": "Un calque par élément",
  "elements found": "éléments trouvés",
  "element found": "élément trouvé",
  "on a grid": "sur une grille",
  "Pen size<br/>square: 1 to 4 pixels<br/>round: 3, 5, 8, 12 pixels":
    "Taille du pinceau<br/>carré : 1 à 4 pixels<br/>rond : 3, 5, 8, 12 pixels",
  "Primary - left mouse button": "Couleur principale — bouton gauche",
  "Secondary - right mouse button": "Couleur secondaire — bouton droit",
  "Swap colors (X)": "Permuter les couleurs (X)",
  Layers: "Calques",
  Opacity: "Opacité",
  "Add new frame": "Ajouter une image",
  "Move layer up": "Monter le calque",
  "Move layer down": "Descendre le calque",
  "Edit layer name": "Modifier le nom du calque",
  "Merge with layer below": "Fusionner avec le calque inférieur",
  "Delete selected layer": "Supprimer le calque sélectionné",
  "Lock selected layer": "Verrouiller/déverrouiller le calque sélectionné",
  "Locked layer": "Calque verrouillé",
  "Layer opacity ({{opacity}})": "Opacité du calque ({{opacity}})",
  "Create a new palette": "Créer une palette",
  "Manage this palette": "Gérer cette palette",
  "Shades per ramp": "Nuances par rampe",
  "No color in this palette…": "Cette palette ne contient aucune couleur…",
  Full: "Plein écran",
  "Toggle grid": "Afficher/masquer la grille",
  "Open preview in popup": "Ouvrir l’aperçu dans une fenêtre",
  PREFERENCES: "PRÉFÉRENCES",
  RESIZE: "REDIMENSIONNER",
  "Resize the drawing area": "Redimensionner la zone de dessin",
  SAVE: "ENREGISTRER",
  "Save locally or export as a file":
    "Enregistrer localement ou exporter dans un fichier",
  EXPORT: "EXPORTER",
  "Export as Image, as Spritesheet<br/>or as Animated GIF":
    "Exporter comme image, planche de sprites<br/>ou GIF animé",
  IMPORT: "IMPORTER",
  "Import an existing image,<br/>an animated GIF or a .piskel file":
    "Importer une image existante,<br/>un GIF animé ou un fichier .piskel",
  Transform: "Transformer",
  "View more tools": "Afficher plus d’outils",
  "Exported image as data-uri": "Image exportée en URI de données",
  "Data-uri for the exported framesheet":
    "URI de données de la planche de sprites exportée",
  "Browse backups": "Parcourir les sauvegardes",
  "No session found ...": "Aucune session trouvée…",
  "Could not load backup sessions, something went wrong.":
    "Impossible de charger les sessions sauvegardées.",
  "Session recorded {{date}}": "Session enregistrée {{date}}",
  Delete: "Supprimer",
  View: "Voir",
  back: "retour",
  "No snapshot found ...": "Aucun instantané trouvé…",
  "Could not load snapshots, something went wrong.":
    "Impossible de charger les instantanés.",
  "Snapshot recorded {{date}}": "Instantané enregistré {{date}}",
  Load: "Charger",
  "Browse Local Sprites": "Parcourir les sprites locaux",
  Name: "Nom",
  Date: "Date",
  Actions: "Actions",
  "Tool shortcuts": "Raccourcis des outils",
  "Misc shortcuts": "Raccourcis divers",
  "Selection shortcuts": "Raccourcis de sélection",
  "Color shortcuts": "Raccourcis de couleur",
  "Storage shortcuts": "Raccourcis de stockage",
  "Customize shortcuts ?": "Personnaliser les raccourcis ?",
  "Restore default shortcuts": "Rétablir les raccourcis par défaut",
  "Import and Merge": "Importer et fusionner",
  "Import as single image": "Importer comme image unique",
  "Resize to": "Redimensionner à",
  "Smooth resize": "Redimensionnement lissé",
  "Import as spritesheet": "Importer comme planche de sprites",
  "Frame size": "Taille de l’image",
  Offset: "Décalage",
  next: "suivant",
  "How do you want to import the new content?":
    "Comment souhaitez-vous importer le nouveau contenu ?",
  "Combine with your sprite": "Combiner avec votre sprite",
  Combine: "Combiner",
  "Replace your sprite": "Remplacer votre sprite",
  Replace: "Remplacer",
  Dimensions: "Dimensions",
  Frames: "Images",
  "The imported image is bigger than the current sprite.":
    "L’image importée est plus grande que le sprite actuel.",
  "Expand canvas to {{newSize}}": "Agrandir le canevas à {{newSize}}",
  "Keep canvas size at {{size}}": "Conserver la taille du canevas à {{size}}",
  "The image being imported is smaller ({{newSize}}) than the canvas size ({{size}}).":
    "L’image importée est plus petite ({{newSize}}) que le canevas ({{size}}).",
  "Select the insertion frame:": "Sélectionnez l’image d’insertion :",
  "Insert imported frames:": "Insérer les images importées :",
  "as new frames": "comme nouvelles images",
  "in existing frames": "dans les images existantes",
  import: "importer",
  "Create palette": "Créer une palette",
  "palette name ...": "nom de la palette…",
  "Import palette from an existing Image or from a palette file":
    "Importer une palette depuis une image ou un fichier de palette",
  "Import from file": "Importer depuis un fichier",
  "Download the palette as a GPL file": "Télécharger la palette au format GPL",
  "Download as file": "Télécharger dans un fichier",
  Cancel: "Annuler",
  Save: "Enregistrer",
  "Browser not supported": "Navigateur non pris en charge",
  "Your current browser (": "Votre navigateur actuel (",
  " is not supported.": ") n’est pas pris en charge.",
  "PixelTools is currently tested for:":
    "PixelTools est actuellement testé avec :",
  "Performance issues": "Problèmes de performances",
  Settings: "Paramètres",
  Misc: "Divers",
  Grid: "Grille",
  "Tile mode": "Mode mosaïque",
  Resize: "Redimensionner",
  Width: "Largeur",
  Height: "Hauteur",
  "Maintain aspect ratio": "Conserver les proportions",
  "Resize canvas content": "Redimensionner le contenu du canevas",
  Anchor: "Ancrage",
  "Default size": "Taille par défaut",
  "Set default": "Définir par défaut",
  "Sprite Information": "Informations sur le sprite",
  "Title :": "Titre :",
  "Description :": "Description :",
  "Save offline in Browser": "Enregistrer hors ligne dans le navigateur",
  "Save in Browser": "Enregistrer dans le navigateur",
  "Save as File": "Enregistrer dans un fichier",
  "Save as ...": "Enregistrer sous…",
  "Save offline as File": "Enregistrer hors ligne dans un fichier",
  "Save as .piskel": "Enregistrer en .piskel",
  "All tools": "Tous les outils",
  "Two fingers: zoom and move the drawing.":
    "Deux doigts : zoomer et déplacer le dessin.",
  "Tap with two fingers: undo. With three: redo.":
    "Toucher avec deux doigts : annuler. Avec trois : rétablir.",
  "Got it": "Compris",
  "Zoom in": "Zoomer",
  "Zoom out": "Dézoomer",
  "Move the drawing": "Déplacer le dessin",
  "Fit to screen": "Ajuster à l'écran",
  "Your sprite will be downloaded as a .piskel file.":
    "Votre sprite sera téléchargé en fichier .piskel.",
  "Your sprite will be saved as a .piskel file.":
    "Votre sprite sera enregistré en fichier .piskel.",
  "Your piskel will be saved locally and will only be accessible from this browser.":
    "Votre sprite sera enregistré sur cet appareil et ne sera accessible que depuis ce navigateur.",
  "Convert your sprite to an animated GIF.":
    "Convertir votre sprite en GIF animé.",
  "Too many colors: can not preserve original colors or transparency.":
    "Trop de couleurs : les couleurs d’origine ou la transparence ne peuvent pas être préservées.",
  "Loop repeatedly": "Lire en boucle",
  Download: "Télécharger",
  "Download as an animated GIF.": "Télécharger comme GIF animé.",
  "Enable grid": "Activer la grille",
  "Grid size": "Taille de la grille",
  "Grid spacing": "Espacement de la grille",
  "Grid color": "Couleur de la grille",
  Background: "Arrière-plan",
  "Layer opacity": "Opacité des calques",
  "Maximum FPS": "IPS maximum",
  "Color format": "Format de couleur",
  "Enable tile mode": "Activer le mode mosaïque",
  "Mask opacity": "Opacité du masque",
  "Load from Browser": "Charger depuis le navigateur",
  "Load .piskel file": "Charger un fichier .piskel",
  "Import From Picture": "Importer depuis une image",
  "Recover recent sessions": "Récupérer des sessions récentes",
  Undo: "Annuler",
  Redo: "Rétablir",
  Menu: "Menu",
  "Layers and palettes": "Calques et palettes",
  Install: "Installer",
  "Install PixelTools as an app": "Installer PixelTools comme une application",
  "You are offline. Your work stays saved on this device.":
    "Vous êtes hors ligne. Votre travail reste enregistré sur cet appareil.",
  "Back online.": "De nouveau en ligne.",
  "PixelTools works offline now.":
    "PixelTools fonctionne maintenant hors ligne.",
  "A new version of PixelTools is ready.":
    "Une nouvelle version de PixelTools est prête.",
  Reload: "Recharger",
  "Pen tool": "Crayon",
  "Eraser tool": "Gomme",
  "Paint bucket tool": "Pot de peinture",
  "Paint all pixels of the same color": "Remplacer une couleur",
  "Stroke tool": "Trait droit",
  "Rectangle tool": "Rectangle",
  "Circle tool": "Cercle",
  "Move tool": "Déplacer",
  "Rectangle selection": "Sélection rectangle",
  "Lasso selection": "Sélection lasso",
  "Shape selection": "Sélection par couleur",
  "Lighten / Darken": "Éclaircir / Assombrir",
  "Dithering tool": "Tramage",
  "Palette shade": "Nuance de palette",
  "Color picker": "Pipette",
  Guides: "Repères",
  "Duplicate this frame": "Dupliquer cette image",
  "Delete this frame": "Supprimer cette image",
  "Show other layers": "Voir les autres calques",
  "Preview opacity": "Opacité des autres calques",
  Scale: "Échelle",
  Resolution: "Résolution",
  Others: "Autres",
  "Open a file": "Ouvrir un fichier",
  "A drawing saved as .piskel.": "Un dessin enregistré en .piskel.",
  "Choose a .piskel file": "Choisir un fichier .piskel",
  "Import a picture": "Importer une image",
  "PNG, JPG, BMP or animated GIF.": "PNG, JPG, BMP ou GIF animé.",
  "Choose a picture": "Choisir une image",
  "Older saves": "Anciennes sauvegardes",
  "Saves of this browser": "Sauvegardes du navigateur",
  "Automatic backups": "Copies automatiques",
  Gallery: "Galerie",
  "Transform and animate": "Transformer et animer",
  Selection: "Sélection",
  "More tools": "Plus d’outils",
  Symmetry: "Symétrie",
  Theme: "Thème",
  "Light or dark theme": "Thème clair ou foncé",
  More: "Plus",
  "Your first pixel is waiting": "Ton premier pixel t’attend",
  "Draw, animate and export, even without a connection.":
    "Dessine, anime et exporte, même sans connexion.",
  New: "Nouveau",
  "Guides tool": "Outil repères",
  "Blur tool": "Outil flou",
  "Only use the colors of the palette":
    "N’utiliser que les couleurs de la palette",
  "Blur the edges of the sprite too": "Flouter aussi les bords du sprite",
  "Plant shapes": "Formes végétales",
  "Plant shapes tool": "Outil formes végétales",
  "Steps of 45°, or 1 to 1 ratio": "Par pas de 45°, ou proportions 1:1",
  "One shape": "1 forme",
  "Draw one shape by dragging": "Tirer une seule forme à la taille voulue",
  "Size of the shapes, in pixels": "Taille des formes, en pixels",
  Shades: "Nuances",
  Dense: "Dense",
  Sparse: "Espacé",
  "One foliage with a volume": "Un feuillage plein, avec du volume",
  "Separate shapes": "Des formes séparées",
  "2 colors": "2 couleurs",
  "Shades of the current color": "Nuances de la couleur actuelle",
  "Shades of the primary and secondary colors":
    "Nuances des couleurs principale et secondaire",
  "Draw branches, foliage, or a contour to fill":
    "Dessinez des branches, du feuillage, ou un contour à remplir",
  "A line becomes a trunk, a branch or a root":
    "Un trait devient un tronc, une branche ou une racine",
  "The brush lays leaves with light and shadow":
    "Le pinceau pose des feuilles avec leur ombre et leur lumière",
  Fill: "Remplir",
  "Draw a contour: it gets filled with foliage or wood":
    "Tracez un contour : il se remplit de feuillage ou de bois",
  "Crown of a tree, or bush": "Couronne d’arbre ou buisson",
  "Tuft of wide blades": "Touffe de larges brins",
  "Stone with flat facets": "Pierre à facettes",
  Leaves: "Feuilles",
  "Leaves one by one": "Des feuilles une à une",
  Wood: "Bois",
  "Bark, for a trunk or a stump": "De l’écorce, pour un tronc ou une souche",
  "Width of the branch, in pixels": "Largeur de la branche, en pixels",
  "Number of shades: more is softer":
    "Nombre de teintes : plus il y en a, plus c’est doux",
  "In front": "Devant",
  "Covers the drawing": "Recouvre le dessin",
  Behind: "Derrière",
  "Goes behind the drawing": "Passe derrière le dessin",
  Leaf: "Feuille",
  "Long leaf": "Feuille longue",
  Petal: "Pétale",
  Stem: "Tige",
  Branch: "Branche",
  Flower: "Fleur",
  Bush: "Buisson",
  "Fir tree": "Sapin",
  Rock: "Rocher",
  Shaded: "Ombré",
  Filled: "Plein",
  Contour: "Contour",
  "Drag across the sprite to add a guide":
    "Glissez sur le dessin pour ajouter un repère",
  "Drag a guide to move it": "Glissez un repère pour le déplacer",
  "Drag a guide out of the sprite to remove it":
    "Sortez un repère du dessin pour le supprimer",
  "Show/Hide guides": "Afficher/masquer les repères",
  "Show guides": "Afficher les repères",
  "Use the guides tool (K) to add guides: drag across the sprite.":
    "Utilisez l’outil repères (K) pour en ajouter : glissez sur le dessin.",
  "Add center guides": "Ajouter les repères du centre",
  "Remove all guides": "Supprimer tous les repères",
  "Guide color": "Couleur des repères",
  "Stylus detected: the stylus draws, one finger moves the drawing.":
    "Stylet détecté : le stylet dessine, un doigt déplace le dessin.",
  "Touch magnifier": "Loupe tactile",
  "Show a magnifier above the finger while drawing":
    "Afficher une loupe au-dessus du doigt pendant le dessin",
  Tags: "Tags",
  "+ Tag": "+ Tag",
  Tag: "Tag",
  Preview: "Aperçu",
  "All frames": "Toutes",
  "New tag on the selected frames (shift+click frames to select several)":
    "Nouveau tag sur les images sélectionnées (Maj+clic pour en sélectionner plusieurs)",
  "Name a range of frames (walk, jump…) to play it alone and export it.":
    "Nommez une suite d’images (marche, saut…) pour la jouer seule et l’exporter.",
  "Go to the first frame of this tag": "Aller à la première image de ce tag",
  "Tag name": "Nom du tag",
  "Play only this tag in the preview": "Jouer seulement ce tag dans l’aperçu",
  "Delete this tag": "Supprimer ce tag",
  From: "De",
  To: "À",
  Direction: "Sens",
  "→ Forward": "→ Avant",
  "← Reverse": "← Arrière",
  "↔ Ping-pong": "↔ Aller-retour",
  "Duplicate the selected frames": "Dupliquer les images sélectionnées",
  "Delete the selected frames": "Supprimer les images sélectionnées",
  "Create a tag from the selected frames":
    "Créer un tag avec les images sélectionnées",
  "Clear the frame selection": "Annuler la sélection d’images",
  Share: "Partager",
  "Share the GIF": "Partager le GIF",
  "Share the spritesheet": "Partager la planche de sprites",
  "Sharing failed.": "Le partage a échoué.",
  "Resume your last drawing?": "Reprendre votre dernier dessin ?",
  Resume: "Reprendre",
  "Not now": "Plus tard",
  "GIF ready: tap to share": "GIF prêt : touchez pour partager",
  "Character library…": "Bibliothèque de personnage…",
  "Character library": "Bibliothèque de personnage",
  "Decor library…": "Bibliothèque des décors…",
  "Decor library": "Bibliothèque des décors",
  "Maps and objects": "Cartes et objets",
  " tiles, pixels per tile: ": " cases, pixels par case : ",
  "The world, its zones, and every image of the game to redraw.":
    "Le monde, ses zones, et toutes les images du jeu à redessiner.",
  "Version before": "Version d'avant",
  "Bring the decor back as it was when you opened it":
    "Remettre le décor comme il était quand tu l’as ouvert",
  "Bring the element back as it was when you opened it":
    "Remettre l’élément comme il était quand tu l’as ouvert",
  "Version before put back. The retouch is in the gallery.":
    "Version d’avant remise. Ta retouche reste dans la galerie.",
  "Saved in the library by itself.":
    "S’enregistre tout seul dans la bibliothèque.",
  "In library": "Bibliothèque",
  "Not in the library": "Pas dans la bibliothèque",
  "Not saved in the library.": "Pas enregistré dans la bibliothèque.",
  "Its layer was renamed or deleted.": "Son calque a été renommé ou supprimé.",
  "The size of the drawing changed.": "La taille du dessin a changé.",
  "The library could not be saved.": "L’enregistrement a échoué.",
  "This decor is no longer in the library.":
    "Ce décor n’est plus dans la bibliothèque.",
  "Drive: not connected. Your drawings stay on this device.":
    "Drive : pas connecté. Tes dessins restent sur cet appareil.",
  "Drive: type the code of your authentication app.":
    "Drive : tape le code de ton application de sécurité.",
  "Drive: saving…": "Drive : enregistrement…",
  "Drive: everything is saved.": "Drive : tout est enregistré.",
  "Drive: not reachable. The drawings will leave later.":
    "Drive : pas joignable. Les dessins partiront plus tard.",
  "Drive: something could not be saved. Try again.":
    "Drive : un dessin n’a pas pu être enregistré. Réessaie.",
  "Connect to the drive": "Se connecter au drive",
  "Update now": "Mettre à jour",
  "Log out": "Se déconnecter",
  "Drive e-mail": "E-mail du drive",
  "Drive password": "Mot de passe du drive",
  "6-digit code": "Code à 6 chiffres",
  "Wrong e-mail or password.": "E-mail ou mot de passe incorrect.",
  "The drive can't be reached.": "Le drive ne répond pas.",
  "The folder CosyRPG/Graphismes is not on this drive.":
    "Le dossier CosyRPG/Graphismes n’est pas sur ce drive.",
  "Start from the image": "Partir de l’image",
  "Start from the image of the game instead of a blank page":
    "Commencer avec l’image du jeu au lieu d’une page vide",
  "Pick a decor": "Choisissez un décor",
  "Back to the model": "Revenir au modèle",
  "Download the PNG": "Télécharger le PNG",
  "To redraw": "À refaire",
  Redrawn: "Refait",
  "Redrawn: ": "Refaits : ",
  "In the editor: ": "Dans l'éditeur : ",
  "The decor library could not be opened.":
    "La bibliothèque des décors n'a pas pu s'ouvrir.",
  "Forget the drawing of this decor? It will be to redraw again.":
    "Oublier le dessin de ce décor ? Il sera de nouveau à refaire.",
  Library: "Bibliothèque",
  "Show or hide the library": "Afficher ou masquer la bibliothèque",
  "Added as a layer: ": "Ajouté en calque : ",
  "Click an element to add it as a layer.":
    "Cliquez un élément pour l'ajouter en calque.",
  "Pick the element to edit.": "Choisissez l'élément à modifier.",
  Use: "Utiliser",
  Edit: "Modifier",
  Editing: "En cours de modification",
  "Being edited": "En cours",
  "Pick an element to compare it with the one you are editing.":
    "Choisissez un élément pour le comparer à celui en cours.",
  Duplicate: "Dupliquer",
  Done: "Terminer",
  "Stop editing this element": "Arrêter de modifier cet élément",
  "Export the library": "Exporter la bibliothèque",
  "Duplicate and edit the copy": "Dupliquer et modifier la copie",
  "Export the whole library": "Exporter toute la bibliothèque",
  "Export library": "Exporter la bibliothèque",
  "Procreate pack": "Pack Procreate",
  "Download this palette for Procreate (.swatches)":
    "Télécharger cette palette pour Procreate (.swatches)",
  "Download every element and the palettes to retouch them in Procreate":
    "Télécharger tous les éléments et les palettes pour les retoucher dans Procreate",
  "Preparing the Procreate pack…": "Préparation du pack Procreate…",
  "Import library": "Importer une bibliothèque",
  "Pick an element": "Choisissez un élément",
  Open: "Ouvrir",
  "Reset to original": "Remettre l’original",
  original: "original",
  modified: "modifié",
  "new": "nouveau",
  "The character library could not be opened.":
    "La bibliothèque de personnage n’a pas pu être ouverte.",
  "Bring this element back to the original? Your changes will be lost.":
    "Remettre l’élément d’origine ? Vos retouches seront perdues.",
  "Delete this element from the library?":
    "Supprimer cet élément de la bibliothèque ?",
  "Elements imported: ": "Éléments importés : ",
  "This file is not a character library.":
    "Ce fichier n’est pas une bibliothèque de personnage.",
  "Add to the library": "Ajouter à la bibliothèque",
  "Add to the character library": "Ajouter à la bibliothèque de personnage",
  Category: "Catégorie",
  "New category": "Nouvelle catégorie",
  "New category…": "Nouvelle catégorie…",
  "Where the head and the hips sit, compared with the normal body (in pixels, down is positive).":
    "Position de la tête et des hanches par rapport au corps normal (en pixels, vers le bas = positif).",
  Head: "Tête",
  Hips: "Hanches",
  Add: "Ajouter",
  "The reference layer cannot be added: select the layer of the element.":
    "Le calque de référence ne peut pas être ajouté : sélectionnez le calque de l’élément.",
  "Give a category and a name.": "Indiquez une catégorie et un nom.",
  "Too many colors: an element has at most":
    "Trop de couleurs : un élément en a au plus",
  "The layer is empty.": "Le calque est vide.",
  "This element already exists. Replace it?":
    "Cet élément existe déjà. Le remplacer ?",
  "Added to the library: ": "Ajouté à la bibliothèque : ",
  "Character – roles": "Personnage – rôles",
  Reference: "Référence",
  // Studio
  Home: "Accueil",
  "← Home": "← Accueil",
  "The workshop of the game's images.": "L'atelier des images du jeu.",
  Draw: "Dessiner",
  "The editor: layers, frames and tools.":
    "L'éditeur : calques, images et outils.",
  "Create a character": "Créer un personnage",
  "Pick a body, a face and hair, then open it in the editor.":
    "Choisis un corps, un visage et des cheveux, puis ouvre-le dans l'éditeur.",
  "The pieces characters are made of, to retouch and grow.":
    "Les morceaux des personnages, à retoucher et à enrichir.",
  "Character creator": "Créateur de personnage",
  Random: "Au hasard",
  "Start again": "Revenir au départ",
  "Open in the editor": "Ouvrir dans l'éditeur",
  "Export as PNG": "Exporter en PNG",
  "Character exported: ": "Personnage exporté : ",
  "Animated preview of the character": "Aperçu animé du personnage",
  Pause: "Pause",
  Play: "Lecture",
  Grass: "Herbe",
  Checkerboard: "Damier",
  Night: "Nuit",
  "Colors used:": "Couleurs utilisées :",
  "Character choices": "Choix du personnage",
  Pose: "Pose",
  "The character is in the editor: one layer per piece.":
    "Le personnage est dans l'éditeur : un calque par morceau.",
  Race: "Race",
  Silhouette: "Silhouette",
  Masculine: "Masculine",
  Feminine: "Féminine",
  "Build (human)": "Corpulence (humain)",
  Normal: "Normal",
  Short: "Petit",
  Wide: "Gros",
  "Short and wide": "Trapu",
  Chest: "Poitrine",
  Skin: "Peau",
  Light: "Clair",
  Peach: "Pêche",
  Golden: "Doré",
  Brown: "Brun",
  Dark: "Foncé",
  "Light green": "Vert clair",
  Green: "Vert",
  "Dark green": "Vert foncé",
  Bald: "Chauve",
  "Hair and eyebrow color": "Couleur des cheveux et sourcils",
  Black: "Noir",
  Chestnut: "Châtain",
  Blond: "Blond",
  Red: "Roux",
  "Dark red": "Rouge sombre",
  Grey: "Gris",
  Pink: "Rose",
  Blue: "Bleu",
  Eyes: "Yeux",
  Eyebrows: "Sourcils",
  None: "Aucun",
  Mouth: "Bouche",
  Beard: "Barbe",
  Ears: "Oreilles",
  Nose: "Nez",
  Cheeks: "Joues",
  Glasses: "Lunettes",
  Underwear: "Sous-vêtements",
  Outfit: "Tenue",
  "Full outfit": "Tenue complète",
  Top: "Haut",
  Trousers: "Pantalon",
  Hood: "Capuche",
  Sage: "Sauge",
  Beige: "Beige",
  Purple: "Violet",
  Cyan: "Cyan",
  Turquoise: "Turquoise",
  Gold: "Or",
  Orange: "Orange",
  Leather: "Cuir",
  Crimson: "Rouge",
  "Original colors": "Couleurs d'origine",
  "Hood color": "Couleur de la capuche",
  "Trousers color": "Couleur du pantalon",
  "Top color": "Couleur du haut",
  "Outfit color": "Couleur de la tenue",
  White: "Blanc",
  Animation: "Animation",
  Face: "Visage",
  Extras: "Accessoires",
  Idle: "Attente",
  Walk: "Marche",
  Facing: "Direction",
  Front: "Face",
  Back: "Dos",
  Left: "Gauche",
  Right: "Droite",
  "To open or export": "À ouvrir ou exporter",
  "This direction": "Cette direction",
  "The 4 directions": "Les 4 directions",
  "Back view": "Vue de dos",
  "Side view": "Vue de côté",
  "Edit this element seen from the back": "Modifier cet élément vu de dos",
  "Edit this element seen from the side (facing right)":
    "Modifier cet élément vu de côté (tourné vers la droite)",
  "This element is not seen from there.":
    "Cet élément ne se voit pas de ce côté.",
  "Breathing (idle)": "Respiration (attente)",
  Soft: "Douce",
  Strong: "Marquée",
  "Brick red": "Rouge",
  "Convert to the palette": "Convertir à la palette",
  "This layer": "Ce calque",
  "Nearest palette color": "Chaque pixel prend la couleur la plus proche",
  "All layers and frames": "Tous les calques, toutes les images",
  "In the current frame": "Dans l’image actuelle",
  "This frame": "Cette image",
  "Every layer": "Tous les calques",
  "The whole drawing": "Tout le dessin",
  "Choose a palette with colors first.":
    "Choisissez d’abord une palette qui a des couleurs.",
  "The colors already come from the palette.":
    "Les couleurs viennent déjà de la palette.",
  "Colors converted to the palette (undo with Ctrl+Z).":
    "Couleurs converties à la palette (Ctrl+Z pour annuler).",
  Collection: "Collection",
  "The pixel workshop": "L’atelier du pixel",
  "Blank page": "Page blanche",
  "Start drawing": "Commencer à dessiner",
  "New drawing": "Nouveau dessin",
  Create: "Créer",
  "Open an image or a file": "Ouvrir une image ou un fichier",
  Workshops: "Ateliers",
  Characters: "Personnages",
  "Build one, piece by piece": "En composer un, pièce par pièce",
  Pieces: "Pièces",
  "Bodies, hair, faces to retouch": "Corps, cheveux, visages à retoucher",
  World: "Monde",
  "Maps and objects of the game": "Cartes et objets du jeu",
  "The collection": "La collection",
  "Every drawing is saved here by itself, on this device.":
    "Chaque dessin s’enregistre ici tout seul, sur cet appareil.",
  "Nothing yet. Your first drawing will show up here.":
    "Rien pour l’instant. Votre premier dessin apparaîtra ici.",
  "Ready to work without a connection": "Prêt à fonctionner sans connexion",
  "To install it on the iPad: Share button, then “Add to Home Screen”.":
    "Pour l’installer sur l’iPad : bouton Partager, puis « Sur l’écran d’accueil ».",
  "Install the app": "Installer l’appli",
  "Back up everything": "Tout sauvegarder",
  "Restore a backup": "Restaurer une sauvegarde",
  Rename: "Renommer",
  Copy: "Copier",
  "(copy)": "(copie)",
  "Delete this drawing for good?": "Supprimer définitivement ce dessin ?",
  frames: "images",
  "This drawing can't be opened.": "Ce dessin ne peut pas être ouvert.",
  "The backup failed.": "La sauvegarde a échoué.",
  "Backup restored. Drawings added or updated: ":
    "Sauvegarde restaurée. Dessins ajoutés ou mis à jour : ",
  "This file is not a PixelTools backup.":
    "Ce fichier n’est pas une sauvegarde PixelTools.",
  "This drawing can't be saved on this device. Export it as a .piskel file to keep it.":
    "Ce dessin ne peut pas être enregistré sur cet appareil. Exportez-le en fichier .piskel pour le garder.",
  "Saved in the collection.": "Enregistré dans la collection.",
  Saved: "Enregistré",
  "Saving…": "Enregistrement…",
  "Not saved": "Non enregistré",
  "Rename this drawing": "Renommer ce dessin",
  "Show or hide the panels": "Afficher ou masquer les panneaux",
  Colors: "Couleurs",
  Motion: "Animer",
  Size: "Taille",
  File: "Fichier",
  Import: "Importer",
  Export: "Exporter"
};

function getLocale(): Locale {
  return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "fr";
}

function translateText(text: string): string {
  if (getLocale() === "en") {
    return text;
  }
  return french[text] ?? text;
}

function translateNode(root: ParentNode): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    nodes.push(node as Text);
  }
  nodes.forEach((textNode) => {
    const original = textNode.nodeValue ?? "";
    const trimmed = original.trim();
    const translated = translateText(trimmed);
    if (translated !== trimmed) {
      textNode.nodeValue = original.replace(trimmed, translated);
    }
  });

  if (root instanceof Element || root instanceof DocumentFragment) {
    root
      .querySelectorAll<HTMLElement>(
        "[title], [placeholder], [alt], [value], [aria-label]"
      )
      .forEach((element) => {
        ["title", "placeholder", "alt", "value", "aria-label"].forEach(
          (attribute) => {
            const value = element.getAttribute(attribute);
            if (value !== null) {
              element.setAttribute(attribute, translateText(value));
            }
          }
        );
      });
  }
}

export const I18n: I18nApi = {
  t: translateText,

  translateHtml(html: string): string {
    const template = document.createElement("template");
    template.innerHTML = html;
    translateNode(template.content);
    return template.innerHTML;
  },

  translateDocument(): void {
    document.documentElement.lang = getLocale();
    translateNode(document.body);

    const toggle =
      document.querySelector<HTMLButtonElement>(".language-toggle");
    if (toggle) {
      const locale = getLocale();
      const nextLocale: Locale = locale === "fr" ? "en" : "fr";
      const label = toggle.querySelector<HTMLElement>(".language-toggle-label");

      if (label) {
        label.textContent = locale.toUpperCase();
      }
      toggle.setAttribute(
        "aria-label",
        `Switch language to ${nextLocale.toUpperCase()}`
      );
      toggle.title = `Switch language to ${nextLocale.toUpperCase()}`;
      toggle.addEventListener("click", () => I18n.setLocale(nextLocale));
    }
  },

  getLocale,

  setLocale(locale: Locale): void {
    localStorage.setItem(STORAGE_KEY, locale);
    window.location.reload();
  }
};
