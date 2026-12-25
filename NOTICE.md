# Third-Party Notices

Le code source original de **ZeroStrike** est distribué sous licence **MIT** (voir [`LICENSE`](LICENSE)).

Les ressources tierces et contenus inspirés d’œuvres existantes listés ci-dessous **ne sont pas couverts par la licence MIT** et restent soumis à leurs licences ou droits d’origine.

## Assets graphiques Kenney (CC0)

Les ressources graphiques ci-dessous proviennent de [Kenney.nl](https://kenney.nl/) et sont distribuées sous licence **Creative Commons Zero (CC0 1.0 Universal)** :

- `vendor/kenney/kenney_scribble-dungeons/` — voir `vendor/kenney/kenney_scribble-dungeons/License.txt` (utilisé en jeu via `/tiles/*` et par `maps/tiled/tilesets/ascension.tsx`)
- `maps/tiled/images/spritesheet_tiles.png` — issu du pack Kenney *Top-Down Shooter* (CC0 ; référencé par `maps/tiled/tilesets/maven.tsx`, sprites personnages découpés dans `public/characters/`)
- `maps/tiled/images/towerDefense_tilesheet@2.png` — issu du pack Kenney *Tower Defense (Top-Down)* (CC0 ; référencé par `maps/tiled/tilesets/dist2.tsx`)
- `maps/tiled/images/rollingBall_sheet@2.png` — issu du pack Kenney *Rolling Ball Assets* (CC0 ; référencé par `maps/tiled/tilesets/chadigo.tsx`)
- `maps/tiled/images/tilesheet@2.png` — copie de la feuille de tuiles *Scribble Dungeons* (CC0)

## Sprites, noms de personnages et autres médias tiers

- **Sprites tiers et éléments inspirés de personnages** : tout sprite, nom, visuel ou élément inspiré de personnages ou franchises existants (ex. références anime/pop culture dans `server/models/Heroes.js` ou éventuels sprites dérivés) **n’est pas couvert par la licence MIT** de ce dépôt. Les droits correspondants appartiennent à leurs titulaires respectifs.
- **Effets audio (`public/sfx/multikill/`)**, **références radar (`assets/references/radars/`)** et autres médias non créés par les contributeurs du projet ne sont pas couverts par la licence MIT ; vérifiez leurs droits avant toute redistribution commerciale ou publique.
- Les dépendances npm (Phaser, Express, Socket.io, sql.js, etc.) restent soumises à leurs propres licences open source dans `node_modules/`.
