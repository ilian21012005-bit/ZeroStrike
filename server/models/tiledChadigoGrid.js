/**
 * Grille Chadigo 80×45 depuis la carte Tiled (TMJ JSON ou TMX CSV).
 *
 * Fichiers cherchés dans l’ordre :
 * 1. `public/maps/tiled/vertigotmx.tmj`
 * 2. `public/maps/tiled/tilesets/vertigotmx.tmj`
 * 3. `public/maps/tiled/vertigotmx.tmx`
 *
 * Calques tuiles (noms exacts) : ground, walls, logic, bombeA, bombeB, SpawnDefense, SpawnAttaque.
 * Les calques `imagelayer` (ex. vertigo) sont ignorés côté serveur.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PUBLIC_TILED = path.join(__dirname, '../../public/maps/tiled');

/** Ordre de priorité : TMJ à la racine tiled, puis celui dans tilesets/, puis TMX. */
export const CHADIGO_MAP_PATH_CANDIDATES = [
  path.join(PUBLIC_TILED, 'vertigotmx.tmj'),
  path.join(PUBLIC_TILED, 'tilesets', 'vertigotmx.tmj'),
  path.join(PUBLIC_TILED, 'vertigotmx.tmx')
];

/** Masque des 3 bits de retournement Tiled sur le GID (29 bits bas = id tuile). */
export function stripTiledGidFlags(gid) {
  const n = Number(gid);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return (Math.floor(n) >>> 0) & 0x1fffffff;
}

const WALL_LAYER_OBSTACLE_LOCAL_IDS = new Set([656]);
const BOMB_TILE_LOCAL_IDS = new Set([284, 285]);
const SPAWN_CT_LOCAL_IDS = new Set([31, 32]);
const SPAWN_T_LOCAL_IDS = new Set([113, 114]);

const EXPECT_COLS = 80;
const EXPECT_ROWS = 45;

/**
 * @param {number[]} data
 * @param {number} width
 * @param {number} height
 * @returns {number[][]}
 */
export function flatTileDataToRows(data, width, height) {
  if (!Array.isArray(data) || data.length !== width * height) {
    throw new Error(
      `[tiledChadigo] Tableau data : attendu ${width * height} entrées, reçu ${data?.length ?? 0}`
    );
  }
  const rows = [];
  for (let r = 0; r < height; r++) {
    const row = [];
    for (let c = 0; c < width; c++) {
      const v = data[r * width + c];
      row.push(Number.isFinite(Number(v)) ? Number(v) : 0);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * @param {object} json — carte Tiled JSON (.tmj)
 * @param {string} layerName
 * @returns {number[][] | null}
 */
export function parseTmjTileLayer(json, layerName) {
  const w = json.width;
  const h = json.height;
  if (w !== EXPECT_COLS || h !== EXPECT_ROWS) {
    throw new Error(`[tiledChadigo] Carte JSON : attendu ${EXPECT_COLS}×${EXPECT_ROWS}, reçu ${w}×${h}`);
  }
  const layers = json.layers;
  if (!Array.isArray(layers)) return null;
  const layer = layers.find((l) => l.type === 'tilelayer' && l.name === layerName);
  if (!layer || !Array.isArray(layer.data)) return null;
  return flatTileDataToRows(layer.data, w, h);
}

/**
 * @param {string} tmx
 * @param {string} layerName
 * @returns {number[][] | null}
 */
export function parseTmxCsvLayer(tmx, layerName) {
  const esc = layerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `<layer\\b[^>]*\\bname="${esc}"[^>]*>[\\s\\S]*?<data\\s+encoding="csv">([\\s\\S]*?)</data>`,
    'i'
  );
  const m = tmx.match(re);
  if (!m) return null;
  const body = m[1].trim();
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = [];
  for (const line of lines) {
    let parts = line.split(',').map((s) => s.trim());
    while (parts.length && parts[parts.length - 1] === '') parts.pop();
    const cells = parts.map((s) => {
      const v = parseInt(s, 10);
      return Number.isFinite(v) ? v : 0;
    });
    rows.push(cells);
  }
  if (rows.length !== EXPECT_ROWS || rows.some((r) => r.length !== EXPECT_COLS)) {
    throw new Error(
      `[tiledChadigo] Calque "${layerName}" (TMX) : attendu ${EXPECT_ROWS}×${EXPECT_COLS}, reçu ${rows.length}×${rows[0]?.length ?? 0}`
    );
  }
  return rows;
}

function centroidOfPositions(positions) {
  if (!positions.length) return null;
  let sr = 0;
  let sc = 0;
  for (const { row, col } of positions) {
    sr += row;
    sc += col;
  }
  const n = positions.length;
  return { row: Math.round(sr / n), col: Math.round(sc / n) };
}

function nearestFreeChar(grid, row, col) {
  if (grid[row][col] === '.') return { row, col };
  for (let d = 1; d < 24; d++) {
    for (let dr = -d; dr <= d; dr++) {
      for (let dc = -d; dc <= d; dc++) {
        if (Math.abs(dr) !== d && Math.abs(dc) !== d) continue;
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r >= EXPECT_ROWS || c < 0 || c >= EXPECT_COLS) continue;
        if (grid[r][c] === '.') return { row: r, col: c };
      }
    }
  }
  return { row, col };
}

/**
 * @param {{
 *   ground: number[][],
 *   wallsLayer: number[][],
 *   logicLayer: number[][],
 *   bombeA: number[][],
 *   bombeB: number[][],
 *   spawnDef: number[][],
 *   spawnAtt: number[][]
 * }} layers
 * @returns {string[]}
 */
export function buildAsciiGridFromTileLayers(layers) {
  const { ground, wallsLayer, logicLayer, bombeA, bombeB, spawnDef, spawnAtt } = layers;

  if (!ground || !wallsLayer || !logicLayer || !bombeA || !bombeB || !spawnDef || !spawnAtt) {
    throw new Error('[tiledChadigo] Calque Tiled manquant (nom exact attendu).');
  }

  /** @type {string[][]} */
  const g = Array.from({ length: EXPECT_ROWS }, () => Array(EXPECT_COLS).fill('.'));

  for (let row = 0; row < EXPECT_ROWS; row++) {
    for (let col = 0; col < EXPECT_COLS; col++) {
      const wgid = stripTiledGidFlags(wallsLayer[row][col]);
      if (wgid === 0) continue;
      const ch = WALL_LAYER_OBSTACLE_LOCAL_IDS.has(wgid) ? 'O' : 'X';
      g[row][col] = ch;
    }
  }

  for (let row = 0; row < EXPECT_ROWS; row++) {
    for (let col = 0; col < EXPECT_COLS; col++) {
      if (g[row][col] !== '.') continue;
      const lid = stripTiledGidFlags(logicLayer[row][col]);
      if (lid !== 0) g[row][col] = 'X';
    }
  }

  const openBombCells = (layer) => {
    for (let row = 0; row < EXPECT_ROWS; row++) {
      for (let col = 0; col < EXPECT_COLS; col++) {
        const id = stripTiledGidFlags(layer[row][col]);
        if (!BOMB_TILE_LOCAL_IDS.has(id)) continue;
        if (g[row][col] === 'X' || g[row][col] === 'O') g[row][col] = '.';
      }
    }
  };
  openBombCells(bombeA);
  openBombCells(bombeB);

  const collectBomb = (layer) => {
    const out = [];
    for (let row = 0; row < EXPECT_ROWS; row++) {
      for (let col = 0; col < EXPECT_COLS; col++) {
        const id = stripTiledGidFlags(layer[row][col]);
        if (BOMB_TILE_LOCAL_IDS.has(id)) out.push({ row, col });
      }
    }
    return out;
  };

  const cellsA = collectBomb(bombeA);
  const cellsB = collectBomb(bombeB);
  const cA = centroidOfPositions(cellsA);
  const cB = centroidOfPositions(cellsB);
  if (!cA || !cB) {
    throw new Error('[tiledChadigo] bombeA et bombeB doivent contenir au moins une tuile 284/285.');
  }
  const pA = nearestFreeChar(g, cA.row, cA.col);
  const pB = nearestFreeChar(g, cB.row, cB.col);
  g[pA.row][pA.col] = 'A';
  g[pB.row][pB.col] = 'B';

  for (let row = 0; row < EXPECT_ROWS; row++) {
    for (let col = 0; col < EXPECT_COLS; col++) {
      const id = stripTiledGidFlags(spawnDef[row][col]);
      if (SPAWN_CT_LOCAL_IDS.has(id)) g[row][col] = 'C';
    }
  }
  for (let row = 0; row < EXPECT_ROWS; row++) {
    for (let col = 0; col < EXPECT_COLS; col++) {
      const id = stripTiledGidFlags(spawnAtt[row][col]);
      if (SPAWN_T_LOCAL_IDS.has(id)) g[row][col] = 'T';
    }
  }

  void ground;

  return g.map((line) => line.join(''));
}

function loadLayersFromTmjPath(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const json = JSON.parse(raw);
  return {
    ground: parseTmjTileLayer(json, 'ground'),
    wallsLayer: parseTmjTileLayer(json, 'walls'),
    logicLayer: parseTmjTileLayer(json, 'logic'),
    bombeA: parseTmjTileLayer(json, 'bombeA'),
    bombeB: parseTmjTileLayer(json, 'bombeB'),
    spawnDef: parseTmjTileLayer(json, 'SpawnDefense'),
    spawnAtt: parseTmjTileLayer(json, 'SpawnAttaque')
  };
}

function loadLayersFromTmxPath(filePath) {
  const tmx = fs.readFileSync(filePath, 'utf8');
  return {
    ground: parseTmxCsvLayer(tmx, 'ground'),
    wallsLayer: parseTmxCsvLayer(tmx, 'walls'),
    logicLayer: parseTmxCsvLayer(tmx, 'logic'),
    bombeA: parseTmxCsvLayer(tmx, 'bombeA'),
    bombeB: parseTmxCsvLayer(tmx, 'bombeB'),
    spawnDef: parseTmxCsvLayer(tmx, 'SpawnDefense'),
    spawnAtt: parseTmxCsvLayer(tmx, 'SpawnAttaque')
  };
}

export function resolveChadigoMapPath() {
  for (const p of CHADIGO_MAP_PATH_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * @param {string} [mapPath] — .tmj, .json ou .tmx
 * @returns {string[]}
 */
export function buildChadigoGridFromMapFile(mapPath) {
  const resolved = mapPath || resolveChadigoMapPath();
  if (!resolved) {
    throw new Error(
      `[tiledChadigo] Aucune carte trouvée. Cherché : ${CHADIGO_MAP_PATH_CANDIDATES.join(', ')}`
    );
  }
  const ext = path.extname(resolved).toLowerCase();
  const layers =
    ext === '.tmj' || ext === '.json' ? loadLayersFromTmjPath(resolved) : loadLayersFromTmxPath(resolved);
  return buildAsciiGridFromTileLayers(layers);
}

/** @deprecated Utiliser `buildChadigoGridFromMapFile`. */
export function buildChadigoGridFromTmx(tmxPath) {
  return buildChadigoGridFromMapFile(tmxPath);
}

let _cachedGrid = null;

/**
 * Grille Chadigo (cache module).
 * @returns {string[]}
 */
export function getChadigoTiledGrid() {
  if (_cachedGrid) return _cachedGrid;
  _cachedGrid = buildChadigoGridFromMapFile();
  return _cachedGrid;
}
