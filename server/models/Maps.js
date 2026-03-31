/**
 * Grilles ASCII des cartes (topologie CS/Valorant, 32×18 cellules, 60×60 px/cellule)
 * ─────────────────────────────────────────────────────────────────────────────
 * Légende  :  X = mur   .= sol libre   A = site bombe A   B = site bombe B
 *             C = spawn CT (défenseurs)   T = spawn T (attaquants)
 *
 * Équilibrage :
 *   · CT spawne en haut-centre, entre les deux sites (rotation rapide vers A ou B)
 *   · A site : haut-droite (proche CT)
 *   · B site : haut-gauche (proche CT)
 *   · T spawne en bas-centre, doit pousser vers le haut via 3 routes
 *
 * Structure des couloirs (commune à toutes les maps) :
 *   Cols  0– 1 : bordure gauche (XX)
 *   Cols  2– 7 : couloir B (6 large)
 *   Cols  8–12 : mur gauche (5)
 *   Cols 13–18 : couloir central / mid (6 large)
 *   Cols 19–23 : mur droit (5)
 *   Cols 24–29 : couloir A (6 large)
 *   Cols 30–31 : bordure droite (XX)
 *   Total = 2+6+5+6+5+6+2 = 32 ✓
 */

// ─── LIGNES COMMUNES (toutes 32 chars, vérifiées) ───────────────────────────
// corridor  : 'XX......XXXXX......XXXXX......XX'  2+6+5+6+5+6+2=32
// pinch     : 'XXXXXXX..XXXXX......XXXXX..XXXXX'  7+2+5+6+5+2+5=32
// openzone  : 'XX............................XX'  2+28+2=32
// t_spawn   : 'XXXXXXXXXX....TT....XXXXXXXXXXXX'  10+4+2+4+12=32
// t_base    : 'XXXXXXXXXX............XXXXXXXXXX'  10+12+10=32
// midcover  : 'XX......XXXXX..XX..XXXXX......XX'  2+6+5+2+2+2+5+6+2=32

/** MAP 1 : DUST STRIKE — inspiré Dust 2 (3 voies : B | mid | A)
 *  B col ~3  ·  CT ~15-16  ·  A ~28  ·  T bas (r15-16)
 *  Gauche : tunnels B / short · Centre : mid + porte · Droite : long A + caisses
 */
export const dustStrikeGrid = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r0  bordure
  'XX.B....XXXXX..CC..XXXXX....A.XX', // r1  sites bombe + CT
  'XX............................XX', // r2  rotation CT
  'XX.XXXX..XXXX......XXXX..XXXX.XX', // r3  tunnels B / short A (murs)
  'XX.X....XXXXX......XXXXX....X.XX', // r4
  'XX.X....XXXXX......XXXXX....X.XX', // r5
  'XX.XXXX..XXXX..XX..XXXX..XXXX.XX', // r6  mid + cover central
  'XX......XXXXX......XXXXX......XX', // r7
  'XX......XXXXX......XXXXX......XX', // r8
  'XX.XXXX..XXXX......XXXX..XXXX.XX', // r9  cat / caisses
  'XX.X....XXXXX......XXXXX....X.XX', // r10
  'XX.X....XXXXX......XXXXX....X.XX', // r11
  'XX.XXXX..XXXX......XXXX..XXXX.XX', // r12
  'XX............................XX', // r13  approche T
  'XX............................XX', // r14
  'XXXXXXXXXX....TT....XXXXXXXXXXXX', // r15 spawn T
  'XXXXXXXXXX............XXXXXXXXXX', // r16
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX', // r17 bordure
];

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
const GRID_COLS = 32;
const GRID_ROWS = 18;
const CELL_W = 1920 / GRID_COLS; // 60
const CELL_H = 1080 / GRID_ROWS; // 60
const BOMB_SITE_RADIUS = 55; // légèrement élargi pour le confort de pose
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
 */
export function parseGrid(grid) {
  const walls      = [];
  const bombSites  = [];
  const freeCells  = [];
  let spawnCT = null, spawnT = null;
  let spawnCTCol = 0, spawnCTRow = 0;
  let spawnTCol  = 0, spawnTRow  = 0;

  for (let row = 0; row < GRID_ROWS && row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < GRID_COLS && col < line.length; col++) {
      const cell = line[col];
      const x  = col * CELL_W;
      const y  = row * CELL_H;
      const cx = x + CELL_W / 2;
      const cy = y + CELL_H / 2;

      switch (cell) {
        case 'X': {
          const up    = row > 0            ? grid[row - 1][col] : 'X';
          const down  = row < GRID_ROWS-1  ? grid[row + 1][col] : 'X';
          const left  = col > 0            ? grid[row][col - 1] : 'X';
          const right = col < GRID_COLS-1  ? grid[row][col + 1] : 'X';
          const isBorder = [up, down, left, right].some(c => c !== 'X');
          const rotations = [0, 90, 180, 270];
          walls.push({
            x, y, width: CELL_W, height: CELL_H,
            kind: isBorder ? 'bordure' : 'mur_plein',
            rotation: rotations[Math.floor(Math.random() * rotations.length)]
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
