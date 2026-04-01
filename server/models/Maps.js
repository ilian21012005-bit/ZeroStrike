/**
 * Grilles ASCII des cartes — monde logique toujours 1920×1080 px.
 * ─────────────────────────────────────────────────────────────────────────────
 * Légende  :  X = mur   .= sol libre   A / B = sites bombe (une lettre = un site)
 *             C = spawn CT   T = spawn T   O = obstacle (caisse, collision)
 *
 * · Cartes 32×18 → cellules 60×60 (Ascension, Urban, …)
 * · Dust Strike → 80×45 généré (24×24 px/cell), topologie type Dust II, sans Tiled.
 */
import { buildDustStrikeGrid } from './dustStrikeGridBuilder.js';

/** MAP 1 : DUST STRIKE — Dust II (inspiré 1:1 jouable, grille dense 80×45). */
export const dustStrikeGrid = buildDustStrikeGrid();

/** MAP 2 : ASCENSION — Ascent (mid central avec bâtiment)
 *  Mid élargi au centre (zone ouverte + bâtiment 4 cases).
 *  B@c3  CT@c15-16  A@c28
 */
export const ascensionGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r0
  'XX.B....XXXXX..CC..XXXXX....A.XX', // r1
  'XX............................XX', // r2
  'XX............................XX', // r3
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r4  pinch
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r5
  'XX......XXXXX......XXXXX......XX', // r6
  'XX......XXXXX.XXXX.XXXXX......XX', // r7  bâtiment central (4 cases)
  'XX......XXXXX.X..X.XXXXX......XX', // r8  intérieur bâtiment (2 ouvertures)
  'XX......XXXXX.XXXX.XXXXX......XX', // r9  bâtiment
  'XX......XXXXX......XXXXX......XX', // r10
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r11
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r12
  'XX............................XX', // r13
  'XX............................XX', // r14
  'XXXXXXXXXX....TT....XXXXXXXXXXXX', // r15
  'XXXXXXXXXX............XXXXXXXXXX', // r16
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r17
];

/** MAP 3 : URBAN STRIKE — Zone urbaine (couloirs étroits, virages serrés)
 *  Couloirs plus étroits, obstacles en milieu de route.
 *  B@c3  CT@c15-16  A@c28
 */
export const urbanStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r0
  'XX.B....XXXXX..CC..XXXXX....A.XX', // r1
  'XX............................XX', // r2
  'XX............................XX', // r3
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r4  pinch (2 cases, col 7-8 / 25-26)
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r5
  'XX......XXXXX......XXXXX......XX', // r6
  'XX.XXXX.XXXXX......XXXXX.XXXX.XX', // r7  obstacles dans les couloirs B/A
  'XX.X....XXXXX......XXXXX....X.XX', // r8
  'XX.XXXX.XXXXX......XXXXX.XXXX.XX', // r9
  'XX......XXXXX......XXXXX......XX', // r10
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r11
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r12
  'XX............................XX', // r13
  'XX............................XX', // r14
  'XXXXXXXXXX....TT....XXXXXXXXXXXX', // r15
  'XXXXXXXXXX............XXXXXXXXXX', // r16
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r17
];

/** MAP 4 : HARBOR STRIKE — Port (asymétrique : B côté bateau, A côté quai)
 *  Le mid a un détour via un container central.
 *  B@c3  CT@c15-16  A@c28
 */
export const harborStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r0
  'XX.B....XXXXX..CC..XXXXX....A.XX', // r1
  'XX............................XX', // r2
  'XX............................XX', // r3
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r4  pinch
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r5
  'XX......XXXXX......XXXXX......XX', // r6
  'XX......XXXXX.XXXXXXXXX.XXX...XX', // r7  container droit (B side plus libre)
  'XX......XXXXX.X.......X.......XX', // r8
  'XX......XXXXX.X.......X.......XX', // r9
  'XX......XXXXX.XXXXXXXXX.......XX', // r10
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r11
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r12
  'XX............................XX', // r13
  'XX............................XX', // r14
  'XXXXXXXXXX....TT....XXXXXXXXXXXX', // r15
  'XXXXXXXXXX............XXXXXXXXXX', // r16
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r17
];

/** MAP 5 : FROST STRIKE — Plaines glacées (grands couloirs, ligne de mire longue)
 *  Couloirs larges, peu d'obstacles → sniper/rifle avantagés.
 *  B@c3  CT@c15-16  A@c28
 */
export const frostStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r0
  'XX.B....XXXXX..CC..XXXXX....A.XX', // r1
  'XX............................XX', // r2
  'XX............................XX', // r3
  'XXXXXX...XXXX.......XXXX...XXXXX', // r4  pinch léger (3 cases)
  'XXXXXX...XXXX.......XXXX...XXXXX', // r5
  'XX......XXXXX......XXXXX......XX', // r6
  'XX......XXXXX......XXXXX......XX', // r7  pas de cover (visibilité totale)
  'XX......XXXXX......XXXXX......XX', // r8
  'XX......XXXXX......XXXXX......XX', // r9
  'XX......XXXXX......XXXXX......XX', // r10
  'XXXXXX...XXXX.......XXXX...XXXXX', // r11
  'XXXXXX...XXXX.......XXXX...XXXXX', // r12
  'XX............................XX', // r13
  'XX............................XX', // r14
  'XXXXXXXXXX....TT....XXXXXXXXXXXX', // r15
  'XXXXXXXXXX............XXXXXXXXXX', // r16
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r17
];

/** MAP 6 : TEMPLE STRIKE — Temple (symétrique gauche/droite, multi-routes)
 *  Un pilier central crée 4 passages distincts dans le mid.
 *  B@c3  CT@c15-16  A@c28
 */
export const templeStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r0
  'XX.B....XXXXX..CC..XXXXX....A.XX', // r1
  'XX............................XX', // r2
  'XX............................XX', // r3
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r4  pinch
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r5
  'XX......XXXXX......XXXXX......XX', // r6
  'XX......XXXXX.X..X.XXXXX......XX', // r7  pilier central (2 couloirs de 2)
  'XX......XXXXX......XXXXX......XX', // r8
  'XX......XXXXX.X..X.XXXXX......XX', // r9  pilier
  'XX......XXXXX......XXXXX......XX', // r10
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r11
  'XXXXXXX..XXXXX......XXXXX..XXXXX', // r12
  'XX............................XX', // r13
  'XX............................XX', // r14
  'XXXXXXXXXX....TT....XXXXXXXXXXXX', // r15
  'XXXXXXXXXX............XXXXXXXXXX', // r16
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r17
];

// ─── CONSTANTES DE PARSING ───────────────────────────────────────────────────
const BOMB_SITE_RADIUS = 55;
const SPAWN_ZONE_RADIUS = 5;

// ─── LISTE MAÎTRE ────────────────────────────────────────────────────────────
export const MAP_LIST = [
  { id: 'dust_strike',   name: 'Dust Strike',   grid: dustStrikeGrid   },
  { id: 'ascension',     name: 'Ascension',     grid: ascensionGrid    },
  { id: 'urban_strike',  name: 'Urban Strike',  grid: urbanStrikeGrid  },
  { id: 'harbor_strike', name: 'Harbor Strike', grid: harborStrikeGrid },
  { id: 'frost_strike',  name: 'Frost Strike',  grid: frostStrikeGrid  },
  { id: 'temple_strike', name: 'Temple Strike', grid: templeStrikeGrid },
];

/**
 * Parse une grille ASCII → données de carte (murs, sites, spawns, cases libres).
 * Dimensions déduites de la grille (ex. 32×18, 64×36, 80×45) ; monde 1920×1080.
 */
export function parseGrid(grid) {
  const walls      = [];
  const bombSites  = [];
  const freeCells  = [];
  let spawnCT = null, spawnT = null;
  let spawnCTCol = 0, spawnCTRow = 0;
  let spawnTCol  = 0, spawnTRow  = 0;

  const GRID_ROWS = grid.length;
  if (GRID_ROWS === 0) {
    return {
      width: 1920,
      height: 1080,
      walls: [],
      bombSites: [],
      spawnCT: { x: 960, y: 120 },
      spawnT: { x: 960, y: 960 },
      spawnCTPoints: [{ x: 960, y: 120 }],
      spawnTPoints: [{ x: 960, y: 960 }],
      freeCells: []
    };
  }
  const GRID_COLS = grid[0].length;
  for (let r = 1; r < GRID_ROWS; r++) {
    if (grid[r].length !== GRID_COLS) {
      throw new Error(`[Maps] Grille incohérente ligne ${r} : ${grid[r].length} cols ≠ ${GRID_COLS}`);
    }
  }
  const CELL_W = 1920 / GRID_COLS;
  const CELL_H = 1080 / GRID_ROWS;

  const cellAt = (rr, cc) => {
    if (rr < 0 || rr >= GRID_ROWS || cc < 0 || cc >= GRID_COLS) return 'X';
    return grid[rr][cc];
  };

  /** Voisin « mur » uniquement dans la grille (hors carte ≠ mur) — pour orientation visuelle des tuiles. */
  const neighborIsWall = (rr, cc) =>
    rr >= 0 && rr < GRID_ROWS && cc >= 0 && cc < GRID_COLS && grid[rr][cc] === 'X';

  /** Longueur de la ligne de X continue depuis (row,col) dans une direction. */
  function wallRun(row, col, dRow, dCol) {
    let len = 0;
    let r = row + dRow;
    let c = col + dCol;
    while (neighborIsWall(r, c)) {
      len++;
      r += dRow;
      c += dCol;
    }
    return len;
  }

  /**
   * 0 = barre Kenney « horizontale », 90 = tourner pour aligner un mur vertical.
   * Les murs épais (2+ cases) avaient autant de voisins H que V → toujours 0° : on compare
   * la portée verticale vs horizontale du segment de mur qui passe par cette case.
   */
  function wallSpriteRotationDeg(row, col) {
    const vSpan = 1 + wallRun(row, col, -1, 0) + wallRun(row, col, 1, 0);
    const hSpan = 1 + wallRun(row, col, 0, -1) + wallRun(row, col, 0, 1);
    if (vSpan > hSpan) return 90;
    if (hSpan > vSpan) return 0;
    return 0;
  }

  for (let row = 0; row < GRID_ROWS; row++) {
    const line = grid[row];
    for (let col = 0; col < GRID_COLS; col++) {
      const cell = line[col];
      const x  = col * CELL_W;
      const y  = row * CELL_H;
      const cx = x + CELL_W / 2;
      const cy = y + CELL_H / 2;

      switch (cell) {
        case 'X': {
          const up    = cellAt(row - 1, col);
          const down  = cellAt(row + 1, col);
          const left  = cellAt(row, col - 1);
          const right = cellAt(row, col + 1);
          const isBorder = [up, down, left, right].some(c => c !== 'X');
          walls.push({
            x, y, width: CELL_W, height: CELL_H,
            kind: isBorder ? 'bordure' : 'mur_plein',
            rotation: wallSpriteRotationDeg(row, col)
          });
          break;
        }
        case 'A':
          bombSites.push({ id: 'A', x: cx, y: cy, radius: BOMB_SITE_RADIUS });
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        case 'B':
          bombSites.push({ id: 'B', x: cx, y: cy, radius: BOMB_SITE_RADIUS });
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        case 'C':
          if (!spawnCT) { spawnCT = { x: cx, y: cy }; spawnCTCol = col; spawnCTRow = row; }
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        case 'T':
          if (!spawnT)  { spawnT  = { x: cx, y: cy }; spawnTCol  = col; spawnTRow  = row; }
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        case 'O':
          walls.push({
            x, y, width: CELL_W, height: CELL_H,
            kind: 'obstacle',
            rotation: 0
          });
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        case '.':
          freeCells.push({ x: cx, y: cy, col, row });
          break;
        default: break;
      }
    }
  }

  const colC = spawnCT ? spawnCTCol : 16;
  const rowC = spawnCT ? spawnCTRow : 1;
  const colT = spawnT  ? spawnTCol  : 16;
  const rowT = spawnT  ? spawnTRow  : 16;

  const spawnCTPoints = freeCells
    .filter(c => Math.abs(c.col - colC) <= SPAWN_ZONE_RADIUS && Math.abs(c.row - rowC) <= SPAWN_ZONE_RADIUS)
    .map(c => ({ x: c.x, y: c.y }));

  const spawnTPoints = freeCells
    .filter(c => Math.abs(c.col - colT) <= SPAWN_ZONE_RADIUS && Math.abs(c.row - rowT) <= SPAWN_ZONE_RADIUS)
    .map(c => ({ x: c.x, y: c.y }));

  return {
    width: 1920,
    height: 1080,
    walls,
    bombSites,
    spawnCT:  spawnCT  || { x: 960, y: 120 },
    spawnT:   spawnT   || { x: 960, y: 960 },
    spawnCTPoints: spawnCTPoints.length ? spawnCTPoints : [spawnCT || { x: 960, y: 120 }],
    spawnTPoints:  spawnTPoints.length  ? spawnTPoints  : [spawnT  || { x: 960, y: 960  }],
    freeCells: freeCells.map(c => ({ x: c.x, y: c.y }))
  };
}

/**
 * Retourne les données parsées d'une map depuis la liste locale.
 */
export function getMapData(mapId) {
  const entry = MAP_LIST.find(m => m.id === mapId) || MAP_LIST[0];
  return parseGrid(entry.grid);
}
