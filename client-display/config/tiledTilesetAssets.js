/**
 * PNG servis sous /Kenney/ (voir server/index.js). Noms de tilesets = attribut name des .tsx Tiled.
 */
const K = '/Kenney';

/**
 * Phaser ne parse pas les tilesets externes (`"source":"fichier.tsx"`).
 * On injecte ces champs dans le JSON avant `make.tilemap` (équivalent « embed »).
 * Clé = nom de fichier .tsx (insensible à la casse côté utilisation).
 * `name` doit correspondre au tilesetName passé à addTilesetImage.
 */
export const TILED_EXTERNAL_TILESET_EMBED = {
  'dist2.tsx': {
    name: 'Dist2',
    tilewidth: 16,
    tileheight: 16,
    margin: 0,
    spacing: 0,
    image: 'towerDefense_tilesheet@2.png',
    imagewidth: 2944,
    imageheight: 1664,
  },
  'chadigo.tsx': {
    name: 'Chadigo',
    tilewidth: 16,
    tileheight: 16,
    margin: 0,
    spacing: 0,
    image: 'rollingBall_sheet@2.png',
    imagewidth: 881,
    imageheight: 894,
  },
  'maven.tsx': {
    name: 'haven',
    tilewidth: 16,
    tileheight: 16,
    margin: 0,
    spacing: 0,
    image: 'spritesheet_tiles.png',
    imagewidth: 1988,
    imageheight: 1470,
  },
  'ascension.tsx': {
    name: 'Ascent',
    tilewidth: 24,
    tileheight: 24,
    margin: 0,
    spacing: 0,
    image: 'tilesheet@2.png',
    imagewidth: 1792,
    imageheight: 1408,
  },
};

/** @type {Record<string, { tilesetName: string, textureKey: string, url: string, tileWidth: number, tileHeight: number, firstGid: number }[]>} */
export const TILED_MAP_TILESETS = {
  dist2: [
    {
      tilesetName: 'Dist2',
      textureKey: 'zs_tileset_dist2',
      url: `${K}/kenney_tower-defense-top-down/Tilesheet/towerDefense_tilesheet@2.png`,
      tileWidth: 16,
      tileHeight: 16,
      firstGid: 1,
    },
    {
      tilesetName: 'Chadigo',
      textureKey: 'zs_tileset_chadigo',
      url: `${K}/kenney_rolling-ball-assets/Spritesheet/rollingBall_sheet@2.png`,
      tileWidth: 16,
      tileHeight: 16,
      firstGid: 19137,
    },
  ],
};

/** Calques tuiles affichés (ordre d’empilement = ordre des layers dans le .tmj, filtré par ce set). */
export const TILED_DRAW_LAYER_NAMES = [
  'ground',
  'bombeA',
  'bombeB',
  'bombeC',
  'walls',
  'spawnAttaque',
  'spawnDefense',
  'decor',
];
