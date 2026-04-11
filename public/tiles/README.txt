Ce dossier est servi automatiquement comme http://localhost:3000/tiles/ (express.static sur public/).

Regénération depuis les ZIP Kenney sous Kenney/ :
  npm run sync:kenney
(aligne racine = Scribble Double 128px, dist2 = Tower Defense Retina, maven = Top-Down Shooter Tiles, chadigo = Rolling Ball Retina.)

Structure attendue par BootScene.js + shared/mapVisualTheme.js :

1) Racine /tiles/*.png (pack « Ascension » / scribble-dungeons, préfixe dg_) :
   wall.png, wall_corner.png, wall_damaged.png, wall_demolished.png,
   wall_diagonal.png, wall_edge.png, wall_half.png,
   tile.png, tiles.png, tiles_cracked.png, tiles_decorative.png, tiles_center.png,
   planks.png, inner_round.png

2) Décor racine /tiles/decor_*.png :
   decor_barrel.png, decor_barrels.png, decor_chest.png, decor_crate.png,
   decor_campfire.png, decor_coffin.png, decor_table.png

3) Un sous-dossier par carte (mêmes noms de fichiers, chemins /tiles/{id}/) :
   dist2/, maven/, chadigo/
   → pour chaque dossier : les 14 tuiles de (1) + les 7 decor_*.png de (2)
   (noms : decor_barrel.png, … pas le préfixe dg_ dans le nom de fichier)

Le dépôt Kenney local (Kenney/kenney_scribble-dungeons) peut ne contenir que des SVG ;
il faut les tuiles PNG du pack Kenney « Scribble Dungeons » (ou équivalent) exportées
avec ces noms, ou copier les mêmes PNG dans dist2, maven et chadigo si tu veux un seul style.
