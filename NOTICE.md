# Third-Party Notices

Le code source original de **ZeroStrike** est distribué sous licence **MIT** (voir [`LICENSE`](LICENSE)).

Les ressources tierces et contenus inspirés d’œuvres existantes listés ci-dessous **ne sont pas couverts par la licence MIT** et restent soumis à leurs licences ou droits d’origine.

## Assets graphiques `vendor/kenney/` (CC0)

Les packs graphiques présents sous `vendor/kenney/` proviennent de [Kenney.nl](https://kenney.nl/) et sont distribués sous licence **Creative Commons Zero (CC0 1.0 Universal)** :

- `vendor/kenney/kenney_scribble-dungeons/` — voir `vendor/kenney/kenney_scribble-dungeons/License.txt` (utilisé en jeu via `/tiles/*`)
- `vendor/kenney/kenney_top-down-shooter/` — voir `vendor/kenney/kenney_top-down-shooter/License.txt` (référencé par `maps/tiled/tilesets/maven.tsx` ; sprites personnages découpés dans `public/characters/`)
- `vendor/kenney/kenney_tower-defense-top-down/` — voir `vendor/kenney/kenney_tower-defense-top-down/License.txt` (référencé par `maps/tiled/tilesets/dist2.tsx`)
- `vendor/kenney/kenney_rolling-ball-assets/` — voir `vendor/kenney/kenney_rolling-ball-assets/License.txt` (référencé par `maps/tiled/tilesets/chadigo.tsx`)

Des copies des feuilles de tuiles associées existent également dans `maps/tiled/images/` et relèvent de la même licence CC0 de Kenney.

## Sprites, noms de personnages et autres médias tiers

- **Sprites tiers et éléments inspirés de personnages** : tout sprite, nom, visuel ou élément inspiré de personnages ou franchises existants (ex. références anime/pop culture dans `server/models/Heroes.js` ou éventuels sprites dérivés) **n’est pas couvert par la licence MIT** de ce dépôt. Les droits correspondants appartiennent à leurs titulaires respectifs.
- **Effets audio (`public/sfx/multikill/`)**, **références radar (`assets/references/radars/`)** et autres médias non créés par les contributeurs du projet ne sont pas couverts par la licence MIT ; vérifiez leurs droits avant toute redistribution commerciale ou publique.
- Les dépendances npm (Phaser, Express, Socket.io, sql.js, etc.) restent soumises à leurs propres licences open source dans `node_modules/`.
