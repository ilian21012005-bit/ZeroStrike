/**

 * Spécifications des cartes S&D lues depuis Tiled (.tmj) sous `public/maps/tiled/`.

 *

 * Chaque entrée décrit le fichier, les alias possibles de noms de calques, et comment

 * interpréter les GID (tuiles) : listes vides = « toute tuile non nulle » sur le calque.

 *

 * Partagé serveur + client-display (chemins TMJ pour le rendu Phaser).

 */



/**

 * @typedef {object} TiledMapSpec

 * @property {string} file — chemin relatif depuis `public/maps/tiled/`

 * @property {string[]} [fallbackPaths] — autres chemins relatifs si `file` absent

 * @property {string[]} ground

 * @property {string[]} walls

 * @property {string[]} [logic] — absent ou [] : pas de calque logic (grille de zéros)

 * @property {string[]} bombeA

 * @property {string[]} bombeB

 * @property {string[]} [bombeC] — ex. Haven/Maven : 3e site (calque `bombeC`) ; absent sur les autres cartes

 * @property {string[]} spawnDef

 * @property {string[]} spawnAtt

 * @property {number[]} [wallObstacleGids] — tuiles « caisse » (O) ; si absent/vide : tout gid≠0 sur walls → X

 * @property {number[]} [bombGids] — si absent/vide : toute tuile≠0 sur bombeA/B compte pour le site

 * @property {number[]} [spawnMarkerGids] — si absent/vide : toute tuile≠0 sur les calques spawn

 * @property {boolean} [respectChadigoSpawnSwapEnv] — si true : `CHADIGO_SWAP_SPAWN_LAYERS` inverse DEF/ATT

 */



export const TILED_MAP_SPECS = /** @type {Record<string, TiledMapSpec>} */ ({

  chadigo: {

    file: 'tilesets/chadigo.tmj',

    fallbackPaths: ['tilesets/vertigotmx.tmj', 'vertigotmx.tmj', 'vertigotmx.tmx'],

    ground: ['ground'],

    walls: ['walls', 'wall'],

    logic: ['logic'],

    bombeA: ['bombeA'],

    bombeB: ['bombeB'],

    spawnDef: ['spawnDefense', 'SpawnDefense'],

    spawnAtt: ['spawnAttaque', 'spawnAttaquant', 'SpawnAttaque'],

    wallObstacleGids: [656],

    bombGids: [],

    spawnMarkerGids: [],

    respectChadigoSpawnSwapEnv: true

  },

  dist2: {

    file: 'tilesets/dist2.tmj',

    ground: ['ground'],

    walls: ['walls', 'wall'],

    logic: [],

    bombeA: ['bombeA'],

    bombeB: ['bombeB'],

    spawnDef: ['spawnDefense', 'SpawnDefense'],

    spawnAtt: ['spawnAttaque', 'spawnAttaquant', 'SpawnAttaque'],

    wallObstacleGids: [],

    bombGids: [],

    spawnMarkerGids: []

  },

  ascension: {

    file: 'tilesets/ascension.tmj',

    fallbackPaths: ['tilesets/asension.tmj'],

    ground: ['ground'],

    walls: ['walls', 'wall'],

    logic: [],

    bombeA: ['bombeA'],

    bombeB: ['bombeB'],

    spawnDef: ['spawnDefense', 'SpawnDefense'],

    spawnAtt: ['spawnAttaque', 'spawnAttaquant', 'SpawnAttaque'],

    wallObstacleGids: [],

    bombGids: [],

    spawnMarkerGids: []

  },

  maven: {

    file: 'tilesets/maven.tmj',

    ground: ['ground'],

    walls: ['walls', 'wall'],

    logic: [],

    bombeA: ['bombeA'],

    bombeB: ['bombeB'],

    bombeC: ['bombeC'],

    spawnDef: ['spawnDefense', 'SpawnDefense'],

    spawnAtt: ['spawnAttaque', 'spawnAttaquant', 'SpawnAttaque'],

    wallObstacleGids: [],

    bombGids: [],

    spawnMarkerGids: []

  }

});



export const TILED_MAP_IDS = Object.freeze(Object.keys(TILED_MAP_SPECS));

