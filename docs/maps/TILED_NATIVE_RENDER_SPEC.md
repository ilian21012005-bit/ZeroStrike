# Spécification — rendu natif Tiled (ZeroStrike)

## Calques attendus (carte pilote `dist2.tmj`)

Les noms sont comparés **sans tenir compte de la casse**.

| Calque (nom Tiled) | Type | Rôle rendu | Rôle physique |
|--------------------|------|--------------|----------------|
| `ground` | tuiles | Sol, dessiné en premier (bas) | Cases non mur : libres si pas de tuile mur |
| `walls` | tuiles | Murs visibles | `gid != 0` → rectangle collision `mur_plein` / `bordure` |
| `decor` | tuiles | Décoration au-dessus | Aucune collision (purement visuel) |
| `bombeA` | tuiles | Repère site A (optionnel visuel) | Centre des tuiles non nulles → site bombe **A** |
| `bombeB` | tuiles | Repère site B | Idem → **B** |
| `spawnDefense` | tuiles | Repère spawn CT | Centres → `spawnCTPoints` |
| `spawnAttaque` | tuiles | Repère spawn T | Centres → `spawnTPoints` |

Cartes **non infinies** ; grille **80×45** ; monde **1920×1080** px (cellule = `1920/80` × `1080/45`).

## Collision

**Règle unique (phase 1)** : toute tuile non vide sur le calque `walls` est un obstacle plein (même hitbox que les murs ASCII).

Les calques `bombe*`, `spawn*` ne créent pas de collision ; seulement des métadonnées gameplay.

## Tilesets côté client (navigateur)

Les `.tsx` du dépôt pointent vers `vendor/` (chemins fichiers locaux pour Tiled). **Le client Phaser** charge les PNG via URLs HTTP `/Kenney/...` déclarées dans [`client-display/config/tiledTilesetAssets.js`](../../client-display/config/tiledTilesetAssets.js) (clé = nom du tileset dans le `.tsx`, ex. `Dist2`, `Chadigo`).

## Données réseau

`mapData` inclut `tiledNativeRender: true` et `tiledMapPath` (chemin URL du `.tmj`) pour que le display charge la même carte que le serveur.

## Rendu Phaser (display)

Les **TilemapLayer** ne doivent **pas** être ajoutés au `Container` `rootScale` : avec le pipeline WebGL de Phaser 3, ils restent souvent invisibles. Ils sont créés sur la **scène**, avec `setDepth` entre le fond (`mapBgRect`, -13) et le `rootScale` (≈0), et le même facteur d’échelle viewport que `GameScene` (`syncTiledMapLayersScale`).

## Extensions futures

- Propriétés `collides` par tuile dans le tileset.
- Calque `Objects` Tiled (comme `scripts/tiled-to-ascii.mjs`).
- Cartes infinies / chunks.
