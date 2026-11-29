# Veille concurrentielle — Piskel

_Mise à jour : 26 novembre 2026. Périmètre : éditeurs de sprites et de pixel art._

Piskel conserve un avantage clair : un éditeur web léger, gratuit et immédiatement
accessible pour créer un sprite ou une animation simple. En revanche, il est en
retrait dès qu'un projet demande un pipeline de jeu, une animation structurée,
du mobile ou une communauté.

## Ce que les concurrents font mieux

| Produit | Positionnement | Avantage concurrentiel vérifié | Opportunité concrète pour Piskel |
| --- | --- | --- | --- |
| **Aseprite** (payant, bureau) | Référence de production pour sprites de jeux | Tilemaps/tilesets natifs, tags d'animation (avant/arrière/ping-pong), slices et métadonnées ; CLI, scripts Lua et extensions pour industrialiser les exports. | Priorité haute : tags d'animation et export de sprite sheet avec JSON. Puis un export automatisable/API. |
| **Pixelorama** (libre, bureau + web) | Suite pixel art complète | Timeline par cellules (calque × frame), calques liés et masques ; tilemaps, audio synchronisé, export vidéo et effets de calques non destructifs. | Priorité haute : vraie timeline avec cels liés et tags. Priorité moyenne : calques groupés/masques ; audio seulement après validation d'usage. |
| **LibreSprite** (libre, bureau) | Alternative gratuite à Aseprite | Durée réglable **par frame**, timeline avec tags et onion skin ; import/export PNG, GIF et sprite sheets avec JSON. | Priorité haute : durée par frame et tags. Cela améliore les cycles irréguliers sans alourdir l'éditeur. |
| **Pixilart** (web + mobile) | Création et publication communautaire | Application mobile, synchronisation cloud, profils/galerie/défis ; plus de 10 modes de fusion, masques d'écrêtage et animation GIF avec onion skin avant/arrière. | Différenciation produit : responsive/tactile et sauvegarde/synchronisation de compte. Les fonctions sociales sont à traiter séparément, car elles changent fortement la portée du produit. |

## Lecture par écart

| Besoin utilisateur | Piskel aujourd'hui | Niveau chez les concurrents | Décision suggérée |
| --- | --- | --- | --- |
| Animer rapidement un petit sprite | Solide : frames, calques, aperçu et export GIF/PNG. | Comparable. | Ne pas complexifier ce parcours. |
| Organiser plusieurs animations d'un même personnage | Pas de tags trouvés dans `src/` ni `docs/`. | Aseprite, Pixelorama et LibreSprite proposent des tags. | Ajouter des plages nommées avec lecture boucle/aller-retour. |
| Livrer des assets à un moteur de jeu | Export PNG/GIF/ZIP ; pas de tilemap, slice ou export JSON de métadonnées trouvé. | Aseprite/Pixelorama sont mieux adaptés. | Exporter sprite sheet + JSON (cadres, durée, tags, pivot), puis tilemap. |
| Animer avec précision | FPS global ; pas de durée par frame trouvée. | LibreSprite offre une durée par frame ; Pixelorama apporte aussi l'audio. | Ajouter d'abord la durée par frame. |
| Créer des décors réutilisables | Pas de tilemap trouvé. | Aseprite et Pixelorama ont un calque de tilemap. | Ajouter un mode tileset/tilemap seulement si le produit cible les jeux. |
| Dessiner sur téléphone/tablette | Le README indique explicitement qu'il n'y a pas de support mobile. | Pixilart offre une application mobile. | Rendre le canvas et les contrôles tactiles utilisables avant de viser une application native. |
| Automatiser ou personnaliser | Aucun système de scripts/extensions trouvé. | Aseprite fournit Lua, extensions et CLI. | Prévoir des exports déterministes et une API interne avant un système de plugins. |

## Feuille de route recommandée

1. **Pipeline jeu léger** — tags, durée par frame, sprite sheet + JSON. C'est le meilleur rapport valeur/complexité et rapproche Piskel des flux Aseprite/LibreSprite sans changer son identité web.
2. **Timeline plus productive** — cels liés, duplication et réorganisation de blocs, groupes de calques. Cette étape répond aux projets d'animation plus grands.
3. **Responsive et tactile** — navigation, raccourcis alternatifs, gestes et interface compacte. Le README confirme que c'est un déficit actuel net.
4. **Tilemaps** — uniquement si la cible première est le développement de jeux 2D ; sinon, le coût d'UX est élevé pour une fonction secondaire.
5. **Cloud/social/plugins** — à traiter comme des initiatives produit distinctes (identité, modération, stockage, sécurité), pas comme de simples fonctionnalités d'éditeur.

## Sources primaires

- [Aseprite — tilemaps](https://aseprite.org/docs/tilemap/), [tags](https://aseprite.org/docs/tags/), [CLI](https://aseprite.org/docs/cli/), [scripts](https://aseprite.org/docs/scripting/) et [extensions](https://aseprite.org/docs/extensions/)
- [Pixelorama — timeline](https://pixelorama.org/user_manual/user_interface/timeline/), [calques](https://pixelorama.org/concepts/layer/) et [présentation Godot](https://godotengine.org/showcase/pixelorama/)
- [LibreSprite — animation](https://libresprite.dev/docs/animation/) et [documentation](https://libresprite.dev/docs/)
- [Pixilart — application mobile](https://www.pixilart.com/mobile)
- Référence Piskel : [README local](README.md) et recherche de capacités dans `src/` et `docs/`.

## Notes méthodologiques

- « Pas de … trouvé » décrit l'état du dépôt inspecté, pas une preuve absolue d'inexistence dans une version hébergée ou un fork.
- Les caractéristiques des concurrents sont limitées à celles documentées par leurs éditeurs/projets officiels au 26 novembre 2026.
