/**
 * Grilles ASCII des cartes (topologie exacte type CS)
 * Taille 32x18 → 1920×1080 (cellule 60×60 px)
 * Légende : X = mur, . = vide, A = site bombe A, B = site bombe B, C = spawn CT, T = spawn T
 *
 * Les définitions ci-dessous servent de seed initial pour MongoDB.
 * En production, les grilles sont chargées depuis la base via Mongoose.
 */
import { mongoose } from '../database/mongo.js';

/** MAP 1 : DUST STRIKE (Dust 2) — Site B tunnel haut-gauche, Site A haut-droite, Mid central, T en bas, CT en haut */
export const dustStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  'XXXXXXXXX........C......XXXXXXXX',
  'XXX.B...X...............X....A.X',
  'XXX.....X.......XXXX....X......X',
  'XXXXX.XXX.......XXXX...........X',
  'XXXXX.X......X..XXXX...X.......X',
  'XX....X......X..XXXX...X.......X',
  'XX.XXXX......X..XXXX...X.......X',
  'XX.XXXX..XXXXX.........X.......X',
  'XX.......X.............XXXX.XXXX',
  'XX.......X......XXXXXXXXXXX.XXXX',
  'XXXX.XXXXXXX................XXXX',
  'XXXX.XXXXXXX......XXXXXXXX..XXXX',
  'XXXX.......X......X.........XXXX',
  'XXXXXXXX...X......X.........XXXX',
  'XXXXXXXX...XXXXXXXX...T...XXXXXX',
  'XXXXXXXX..............T...XXXXXX',
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX'
];

/** MAP 2 : ASCENSION (Ascent) — Grand Mid, B haut-gauche, A haut-droite, CT haut centre, T bas centre */
export const ascensionGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXX..C..XXXXXXXXXXXX',
  'XX...B....XXXXX.....XXXXX....AXX',
  'XX........XXXXX.....XXXXX.....XX',
  'XXXXXXXX..XXXXX..X..XXXXXX..XXXX',
  'XXXXX.........X..X..X.......XXXX',
  'XXXXX...XXX...X.....X...XXX.XXXX',
  'XXXXX...XXX.............XXX.XXXX',
  'XXXXX...XXX....XXXXX....XXX.XXXX',
  'XXXXX...XXX....XXXXX....XXX.XXXX',
  'XXXXX..........XXXXX........XXXX',
  'XXXXXXXX..XXXXXXXXXXXXX..XXXXXXX',
  'XXXXXXXX..........X......XXXXXXX',
  'XXXXXXXXX.........X.....XXXXXXXX',
  'XXXXXXXXXXXXX.....T.XXXXXXXXXXXX',
  'XXXXXXXXXXXXX.....T.XXXXXXXXXXXX',
  'XXXXXXXXXXXXX.......XXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX'
];

/** MAP 3 : URBAN STRIKE — Ville compacte, mid étroit, A en haut droite, B en bas gauche */
export const urbanStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  'XXXXXXX........C.........XXXXXXX',
  'XXX.B..X..................X..AXX',
  'XXX...XX......XXXXXX......X..XXX',
  'XX....XX......XX..XX......X..XXX',
  'XX.XXXX......XXX..XXX.....X..XXX',
  'XX.XXXX......XX....XX.........XX',
  'XX.........................XXXXX',
  'XX.XXXX.....XXXX..XXXX.....XXXXX',
  'XX.XXXX.....XX......XX.....XXXXX',
  'XX....X.....XX......XX.........X',
  'XX....X.....XXXX..XXXX....XXXXXX',
  'XXX...X....................XXXXX',
  'XXX...X......XXXXXX......XXXXXXX',
  'XXX.B.X......XX..XX......XXXXXXX',
  'XXXXXXX...XXXXXXXX..T...XXXXXXX',
  'XXXXXXX..............T..XXXXXXX',
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX'
];

/** MAP 4 : HARBOR STRIKE — Port asymétrique, grandes zones ouvertes, A en haut, B en bas */
export const harborStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  'XXXXC.....XXXX.............XXXXX',
  'XXX......XXXXX.......A......XXXX',
  'XXX......XXXXX..............XXXX',
  'XXX..XXXXXXXXX..............XXXX',
  'XXX..X.......X..............XXXX',
  'XXX..X.......XXXXXXX..XXXX..XXX',
  'XXX..X..............X..X....XXX',
  'XXX..XXXXXXX........X..X....XXX',
  'XXX........X........X..XXXXX.XX',
  'XXX........XXXXXXXXXX.......BXX',
  'XXXX.........................XXX',
  'XXXX.....XXXXXXXXXXXXXX......XXX',
  'XXXX.....X............X......XXX',
  'XXXX.....X............X......XXX',
  'XXXX.....XXXX....T....XXXX..XXXX',
  'XXXX.............T........XXXXX',
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX'
];

/** MAP 5 : FROST STRIKE — Neige, mid très ouvert, A en haut centre, B en bas droite */
export const frostStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  'XXXXXXX....C.........XXXXXX.XXXX',
  'XXX.....XXXXXXXXXX........A.XXXX',
  'XXX.....X........X..........XXXX',
  'XXX.....X....XX..X..XXXX....XXXX',
  'XXX.....X....XX..X..XXXX....XXXX',
  'XXX.........XXXX....XXXX....XXXX',
  'XXXXX.XXXX.................XXXXX',
  'XXXXX.XXXX.................XXXXX',
  'XXX.........XXXX....XXXX....XXXX',
  'XXX.....X....XX..X..XXXX....XXXX',
  'XXX.....X....XX..X..XXXX....XXXX',
  'XXX.....X........X..........XXXX',
  'XXX.....XXXXXXXXXX.........BXXXX',
  'XXXXXX..............XXXXXXXXXXXX',
  'XXXXXX...T......T........XXXXXXX',
  'XXXXXX.................XXXXXXXXX',
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX'
];

/** MAP 6 : TEMPLE STRIKE — Temple symétrique, nombreux couloirs, A et B en latéral */
export const templeStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  'XXXXXXX....C.....XXXX.....XXXXX',
  'XXX..A....XXXX...XXXX....B.XXX',
  'XXX.......X..X...X..X......XXX',
  'XXX.......X..X...X..X......XXX',
  'XXX..XXXXXX..XXXXX..XXXXXX.XXX',
  'XXX..X..................X..XXX',
  'XXX..X..................X..XXX',
  'XXX..XXXXXX..XXXXX..XXXXXX.XXX',
  'XXX.......X..X...X..X......XXX',
  'XXX.......X..X...X..X......XXX',
  'XXX..A....XXXX...XXXX....B.XXX',
  'XXXXXXX..........XXXX.....XXXXX',
  'XXXXXXX....XXXXXXXXXXXX..TXXXX',
  'XXXXXXX............T.......XXX',
  'XXXXXXXXXX................XXXX',
  'XXXXXXXXXX................XXXX',
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX'
];

const GRID_COLS = 32;
const GRID_ROWS = 18;
const CELL_W = 1920 / GRID_COLS; // 60
const CELL_H = 1080 / GRID_ROWS; // 60
const BOMB_SITE_RADIUS = 45;

/** Distance max (en cellules) autour du spawn pour inclure une cellule libre comme point de spawn */
const SPAWN_ZONE_RADIUS = 5;

const mapSchema = new mongoose.Schema({
  mapId: { type: String, unique: true, required: true },
  name: { type: String, required: true },
  grid: { type: [String], required: true }
});

export const MapModel = mongoose.models.Map || mongoose.model('Map', mapSchema);

/**
 * Parse une grille ASCII en données de carte (murs, sites bombe, spawns)
 * @param {string[]} grid - tableau de lignes (GRID_ROWS), chaque ligne GRID_COLS caractères
 * @returns {{ width: number, height: number, walls: Array, bombSites: Array, spawnCT: {x,y}, spawnT: {x,y}, spawnCTPoints: Array<{x,y}>, spawnTPoints: Array<{x,y}>, freeCells: Array<{x,y}> }}
 */
export function parseGrid(grid) {
  const walls = [];
  const bombSites = [];
  const freeCells = []; // { x, y, col, row } pour chaque cellule vide
  let spawnCT = null;
  let spawnT = null;
  let spawnCTCol = 0;
  let spawnCTRow = 0;
  let spawnTCol = 0;
  let spawnTRow = 0;

  for (let row = 0; row < GRID_ROWS && row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < GRID_COLS && col < line.length; col++) {
      const cell = line[col];
      const x = col * CELL_W;
      const y = row * CELL_H;
      const cx = x + CELL_W / 2;
      const cy = y + CELL_H / 2;

      switch (cell) {
        case 'X': {
          // Détermination du type de mur pour le rendu (bordure vs plein)
          const up = row > 0 ? grid[row - 1][col] : '.';
          const down = row < GRID_ROWS - 1 ? grid[row + 1][col] : '.';
          const left = col > 0 ? grid[row][col - 1] : '.';
          const right = col < GRID_COLS - 1 ? grid[row][col + 1] : '.';
          const isBorder = [up, down, left, right].some((c) => c !== 'X');
          const kind = isBorder ? 'bordure' : 'mur_plein';
          const rotations = [0, 90, 180, 270];
          const rotation = rotations[Math.floor(Math.random() * rotations.length)];
          walls.push({
            x,
            y,
            width: CELL_W,
            height: CELL_H,
            kind,
            rotation
          });
          break;
        }
        case 'A':
          bombSites.push({ id: 'A', x: cx, y: cy, radius: BOMB_SITE_RADIUS });
          break;
        case 'B':
          bombSites.push({ id: 'B', x: cx, y: cy, radius: BOMB_SITE_RADIUS });
          break;
        case 'C':
          if (!spawnCT) {
            spawnCT = { x: cx, y: cy };
            spawnCTCol = col;
            spawnCTRow = row;
          }
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        case 'T':
          if (!spawnT) {
            spawnT = { x: cx, y: cy };
            spawnTCol = col;
            spawnTRow = row;
          }
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        case '.':
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        default:
          break;
      }
    }
  }

  const colC = spawnCT ? spawnCTCol : 16;
  const rowC = spawnCT ? spawnCTRow : 1;
  const colT = spawnT ? spawnTCol : 16;
  const rowT = spawnT ? spawnTRow : 16;

  const spawnCTPoints = freeCells.filter(
    (c) => Math.abs(c.col - colC) <= SPAWN_ZONE_RADIUS && Math.abs(c.row - rowC) <= SPAWN_ZONE_RADIUS
  ).map((c) => ({ x: c.x, y: c.y }));
  const spawnTPoints = freeCells.filter(
    (c) => Math.abs(c.col - colT) <= SPAWN_ZONE_RADIUS && Math.abs(c.row - rowT) <= SPAWN_ZONE_RADIUS
  ).map((c) => ({ x: c.x, y: c.y }));

  return {
    width: 1920,
    height: 1080,
    walls,
    bombSites,
    spawnCT: spawnCT || { x: 960, y: 120 },
    spawnT: spawnT || { x: 960, y: 960 },
    spawnCTPoints: spawnCTPoints.length ? spawnCTPoints : [spawnCT || { x: 960, y: 120 }],
    spawnTPoints: spawnTPoints.length ? spawnTPoints : [spawnT || { x: 960, y: 960 }],
    freeCells: freeCells.map((c) => ({ x: c.x, y: c.y }))
  };
}

export const MAP_LIST = [
  { id: 'dust_strike', name: 'Dust Strike', grid: dustStrikeGrid },
  { id: 'ascension', name: 'Ascension', grid: ascensionGrid },
  { id: 'urban_strike', name: 'Urban Strike', grid: urbanStrikeGrid },
  { id: 'harbor_strike', name: 'Harbor Strike', grid: harborStrikeGrid },
  { id: 'frost_strike', name: 'Frost Strike', grid: frostStrikeGrid },
  { id: 'temple_strike', name: 'Temple Strike', grid: templeStrikeGrid }
];

/**
 * Seed initial : insère les maps par défaut si elles n'existent pas encore en base.
 */
export async function ensureDefaultMaps() {
  const defaults = [
    { mapId: 'dust_strike', name: 'Dust Strike', grid: dustStrikeGrid },
    { mapId: 'ascension', name: 'Ascension', grid: ascensionGrid },
    { mapId: 'urban_strike', name: 'Urban Strike', grid: urbanStrikeGrid },
    { mapId: 'harbor_strike', name: 'Harbor Strike', grid: harborStrikeGrid },
    { mapId: 'frost_strike', name: 'Frost Strike', grid: frostStrikeGrid },
    { mapId: 'temple_strike', name: 'Temple Strike', grid: templeStrikeGrid }
  ];
  for (const def of defaults) {
    await MapModel.updateOne(
      { mapId: def.mapId },
      { $setOnInsert: { name: def.name, grid: def.grid } },
      { upsert: true }
    );
  }
}

/**
 * Retourne les données de carte pour un id donné (depuis MongoDB si possible).
 */
export async function getMapData(mapId) {
  const doc = await MapModel.findOne({ mapId }).lean();
  if (doc && Array.isArray(doc.grid) && doc.grid.length) {
    return parseGrid(doc.grid);
  }
  // Fallback : maps définies en dur (utile en dev ou si la collection est vide)
  const entry = MAP_LIST.find((m) => m.id === mapId) || MAP_LIST[0];
  return parseGrid(entry.grid);
}

