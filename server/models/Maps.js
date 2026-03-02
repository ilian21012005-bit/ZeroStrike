/**
 * Grilles ASCII des cartes (topologie exacte type CS)
 * Taille 32x18 → 1920×1080 (cellule 60×60 px)
 * Légende : X = mur, . = vide, A = site bombe A, B = site bombe B, C = spawn CT, T = spawn T
 */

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

const GRID_COLS = 32;
const GRID_ROWS = 18;
const CELL_W = 1920 / GRID_COLS; // 60
const CELL_H = 1080 / GRID_ROWS; // 60
const BOMB_SITE_RADIUS = 45;

/** Distance max (en cellules) autour du spawn pour inclure une cellule libre comme point de spawn */
const SPAWN_ZONE_RADIUS = 5;

/**
 * Parse une grille ASCII en données de carte (murs, sites bombe, spawns)
 * @param {string[]} grid - tableau de lignes (GRID_ROWS), chaque ligne GRID_COLS caractères
 * @returns {{ width: number, height: number, walls: Array, bombSites: Array, spawnCT: {x,y}, spawnT: {x,y}, spawnCTPoints: Array<{x,y}>, spawnTPoints: Array<{x,y}> }}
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
        case 'X':
          walls.push({ x, y, width: CELL_W, height: CELL_H });
          break;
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
    spawnTPoints: spawnTPoints.length ? spawnTPoints : [spawnT || { x: 960, y: 960 }]
  };
}

export const MAP_LIST = [
  { id: 'dust_strike', name: 'Dust Strike', grid: dustStrikeGrid },
  { id: 'ascension', name: 'Ascension', grid: ascensionGrid }
];

/**
 * Retourne les données de carte pour un id donné
 */
export function getMapData(mapId) {
  const entry = MAP_LIST.find(m => m.id === mapId) || MAP_LIST[0];
  return parseGrid(entry.grid);
}
