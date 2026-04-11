/**
 * Grilles des cartes — monde logique toujours 1920×1080 px.
 * ─────────────────────────────────────────────────────────────────────────────
 * Légende  :  X = mur   .= sol libre   A / B = sites bombe (une lettre = un site)
 *             C = spawn CT (DEF)   T = spawn T (ATT)   O = obstacle (caisse, collision)
 *
 * Toutes les cartes S&D listées ici sont en 80×45 (cellules 24×24 px), générées en JS.
 */
import { buildAscensionGrid } from './ascensionGridBuilder.js';
import { buildDustStrikeGrid } from './dustStrikeGridBuilder.js';
import { getChadigoTiledGrid } from './tiledChadigoGrid.js';
import { buildUrbanStrikeGrid } from './urbanStrikeGridBuilder.js';

/** MAP 1 : DUST STRIKE (Dist2) */
export const dustStrikeGrid = buildDustStrikeGrid();

/** MAP 2 : ASCENSION — mid îlot + sites en profondeur défensive */
export const ascensionGrid = buildAscensionGrid();

/** MAP 3 : MAVEN (Urban) — couloirs resserrés, cover dense */
export const urbanStrikeGrid = buildUrbanStrikeGrid();

/** MAP 4 : CHADIGO — grille lue depuis `public/maps/tiled/vertigotmx.tmx` (calques Tiled). */
export const chadigoTiledGrid = getChadigoTiledGrid();

// ─── CONSTANTES DE PARSING ───────────────────────────────────────────────────
const BOMB_SITE_RADIUS = 55;
/** Rayon (en cases) autour de la première case C/T pour les points de spawn — élargi pour le 20v20. */
const SPAWN_ZONE_RADIUS = 6;

// ─── LISTE MAÎTRE ────────────────────────────────────────────────────────────
export const MAP_LIST = [
  { id: 'dist2',     name: 'Dist2',     grid: dustStrikeGrid   },
  { id: 'ascension', name: 'Ascension', grid: ascensionGrid    },
  { id: 'maven',     name: 'Maven',     grid: urbanStrikeGrid  },
  { id: 'chadigo',   name: 'Chadigo',   grid: chadigoTiledGrid },
];

/**
 * Parse une grille ASCII → données de carte (murs, sites, spawns, cases libres).
 * Dimensions déduites de la grille (ex. 80×45) ; monde 1920×1080.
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

  const allCTCols = new Set();
  const allCTRows = new Set();
  const allTCols  = new Set();
  const allTRows  = new Set();
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (grid[row][col] === 'C') { allCTCols.add(col); allCTRows.add(row); }
      if (grid[row][col] === 'T') { allTCols.add(col);  allTRows.add(row);  }
    }
  }

  const inSpawnZone = (c, cols, rows) => {
    for (const sc of cols) {
      for (const sr of rows) {
        if (Math.abs(c.col - sc) <= SPAWN_ZONE_RADIUS && Math.abs(c.row - sr) <= SPAWN_ZONE_RADIUS) return true;
      }
    }
    return false;
  };

  const spawnCTPoints = freeCells
    .filter(c => inSpawnZone(c, allCTCols, allCTRows))
    .map(c => ({ x: c.x, y: c.y }));

  const spawnTPoints = freeCells
    .filter(c => inSpawnZone(c, allTCols, allTRows))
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
