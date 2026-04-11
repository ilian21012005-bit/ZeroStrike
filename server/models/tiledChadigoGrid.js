/**
 * Grilles 80×45 depuis cartes Tiled (.tmj / .tmx) — multi-cartes (Chadigo, Dist2, Ascension, Maven).
 *
 * Convention : calques tuiles `ground`, murs (`walls` ou `wall`), optionnellement `logic`,
 * `bombeA` / `bombeB`, spawns défense / attaque (noms variant selon la carte — voir `tiledMapSpec.js`).
 * Les `imagelayer` sont ignorés côté serveur.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TILED_MAP_SPECS } from '../../shared/tiledMapSpec.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PUBLIC_TILED = path.join(__dirname, '../../public/maps/tiled');

/** @deprecated Utiliser `TILED_MAP_SPECS.chadigo` et `resolveTiledMapPath`. */
export const CHADIGO_MAP_PATH_CANDIDATES = [
  path.join(PUBLIC_TILED, 'tilesets', 'vertigotmx.tmj'),
  path.join(PUBLIC_TILED, 'vertigotmx.tmj'),
  path.join(PUBLIC_TILED, 'vertigotmx.tmx')
];

/** Masque des 3 bits de retournement Tiled sur le GID (29 bits bas = id tuile). */
export function stripTiledGidFlags(gid) {
  const n = Number(gid);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return (Math.floor(n) >>> 0) & 0x1fffffff;
}

const EXPECT_COLS = 80;
const EXPECT_ROWS = 45;

const CHADIGO_SWAP_SPAWN_LAYERS =
  process.env.CHADIGO_SWAP_SPAWN_LAYERS === '1' ||
  process.env.CHADIGO_SWAP_SPAWN_LAYERS === 'true';

/**
 * @param {number[]} data
 * @param {number} width
 * @param {number} height
 * @param {string} [label]
 * @returns {number[][]}
 */
export function flatTileDataToRows(data, width, height, label = 'tiled') {
  if (!Array.isArray(data) || data.length !== width * height) {
    throw new Error(
      `[${label}] Tableau data : attendu ${width * height} entrées, reçu ${data?.length ?? 0}`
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
 * @param {object} json
 * @param {string} layerName
 * @param {string} [label]
 * @returns {number[][] | null}
 */
export function parseTmjTileLayer(json, layerName, label = 'tiled') {
  const w = json.width;
  const h = json.height;
  if (w !== EXPECT_COLS || h !== EXPECT_ROWS) {
    throw new Error(`[${label}] Carte JSON : attendu ${EXPECT_COLS}×${EXPECT_ROWS}, reçu ${w}×${h}`);
  }
  const layers = json.layers;
  if (!Array.isArray(layers)) return null;
  const layer = layers.find((l) => l.type === 'tilelayer' && l.name === layerName);
  if (!layer || !Array.isArray(layer.data)) return null;
  return flatTileDataToRows(layer.data, w, h, label);
}

/**
 * Premier calque tuile dont le nom est dans `candidateNames` (ordre = priorité).
 * @param {object} json
 * @param {string[]} candidateNames
 * @param {string} label
 * @param {string} role — pour message d’erreur
 * @param {boolean} required
 * @returns {number[][] | null}
 */
export function parseTmjFirstMatchingTileLayer(json, candidateNames, label, role, required) {
  for (const name of candidateNames) {
    const m = parseTmjTileLayer(json, name, label);
    if (m) return m;
  }
  if (required) {
    throw new Error(
      `[${label}] Calque tuile manquant pour « ${role} ». Noms essayés : ${candidateNames.join(', ')}`
    );
  }
  return null;
}

function emptyMatrix(width, height) {
  return Array.from({ length: height }, () => Array(width).fill(0));
}

/**
 * @param {string} tmx
 * @param {string} layerName
 * @param {string} [label]
 * @returns {number[][] | null}
 */
export function parseTmxCsvLayer(tmx, layerName, label = 'tiled') {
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
      `[${label}] Calque "${layerName}" (TMX) : attendu ${EXPECT_ROWS}×${EXPECT_COLS}, reçu ${rows.length}×${rows[0]?.length ?? 0}`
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
 * @param {import('../../shared/tiledMapSpec.js').TiledMapSpec} spec
 * @param {{
 *   ground: number[][],
 *   wallsLayer: number[][],
 *   logicLayer: number[][],
 *   bombeA: number[][],
 *   bombeB: number[][],
 *   bombeC?: number[][] | null,
 *   spawnDef: number[][],
 *   spawnAtt: number[][]
 * }} layers
 * @param {string} mapId
 * @returns {string[]}
 */
export function buildAsciiGridFromTileLayers(layers, spec, mapId = 'tiled') {
  const { ground, wallsLayer, logicLayer, bombeA, bombeB, bombeC, spawnDef, spawnAtt } = layers;

  if (!wallsLayer || !bombeA || !bombeB || !spawnDef || !spawnAtt) {
    throw new Error(`[${mapId}] Calques Tiled obligatoires manquants (murs, bombes, spawns).`);
  }
  if (!logicLayer) {
    throw new Error(`[${mapId}] logicLayer interne absent.`);
  }
  if (!ground) {
    throw new Error(`[${mapId}] Calque ground manquant.`);
  }

  const wallObstacle = new Set(spec.wallObstacleGids ?? []);
  const bombGids = new Set(spec.bombGids ?? []);
  const spawnGids = new Set(spec.spawnMarkerGids ?? []);

  const isBombCell = (id) => (bombGids.size ? bombGids.has(id) : id !== 0);
  const isSpawnCell = (id) => (spawnGids.size ? spawnGids.has(id) : id !== 0);

  const swapSpawn =
    spec.respectChadigoSpawnSwapEnv === true && CHADIGO_SWAP_SPAWN_LAYERS === true;

  /** @type {string[][]} */
  const g = Array.from({ length: EXPECT_ROWS }, () => Array(EXPECT_COLS).fill('.'));

  for (let row = 0; row < EXPECT_ROWS; row++) {
    for (let col = 0; col < EXPECT_COLS; col++) {
      const wgid = stripTiledGidFlags(wallsLayer[row][col]);
      if (wgid === 0) continue;
      const ch = wallObstacle.size && wallObstacle.has(wgid) ? 'O' : 'X';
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
        if (!isBombCell(id)) continue;
        if (g[row][col] === 'X' || g[row][col] === 'O') g[row][col] = '.';
      }
    }
  };
  openBombCells(bombeA);
  openBombCells(bombeB);
  if (bombeC) openBombCells(bombeC);

  const collectBomb = (layer) => {
    const out = [];
    for (let row = 0; row < EXPECT_ROWS; row++) {
      for (let col = 0; col < EXPECT_COLS; col++) {
        const id = stripTiledGidFlags(layer[row][col]);
        if (isBombCell(id)) out.push({ row, col });
      }
    }
    return out;
  };

  const cellsA = collectBomb(bombeA);
  const cellsB = collectBomb(bombeB);
  const cA = centroidOfPositions(cellsA);
  const cB = centroidOfPositions(cellsB);
  const bombHint = bombGids.size
    ? `tuiles autorisées : ${[...bombGids].join(', ')}`
    : 'toute tuile non nulle';
  if (!cA || !cB) {
    throw new Error(`[${mapId}] bombeA et bombeB doivent chacun contenir au moins une marque bombe (${bombHint}).`);
  }
  const pA = nearestFreeChar(g, cA.row, cA.col);
  const pB = nearestFreeChar(g, cB.row, cB.col);
  g[pA.row][pA.col] = 'A';
  g[pB.row][pB.col] = 'B';

  /* 3e site (ex. Haven) : `c` minuscule en grille pour ne pas confondre avec `C` = spawn CT */
  if (bombeC) {
    const cellsThird = collectBomb(bombeC);
    const cThird = centroidOfPositions(cellsThird);
    if (!cThird) {
      throw new Error(`[${mapId}] bombeC doit contenir au moins une marque bombe (${bombHint}).`);
    }
    const pThird = nearestFreeChar(g, cThird.row, cThird.col);
    g[pThird.row][pThird.col] = 'c';
  }

  const markDefLayer = swapSpawn ? 'T' : 'C';
  const markAttLayer = swapSpawn ? 'C' : 'T';
  for (let row = 0; row < EXPECT_ROWS; row++) {
    for (let col = 0; col < EXPECT_COLS; col++) {
      const id = stripTiledGidFlags(spawnDef[row][col]);
      if (isSpawnCell(id)) g[row][col] = markDefLayer;
    }
  }
  for (let row = 0; row < EXPECT_ROWS; row++) {
    for (let col = 0; col < EXPECT_COLS; col++) {
      const id = stripTiledGidFlags(spawnAtt[row][col]);
      if (isSpawnCell(id)) g[row][col] = markAttLayer;
    }
  }

  void ground;

  return g.map((line) => line.join(''));
}

/**
 * @param {import('../../shared/tiledMapSpec.js').TiledMapSpec} spec
 * @returns {string | null}
 */
export function resolveTiledMapPath(spec) {
  const primary = path.join(PUBLIC_TILED, spec.file);
  if (fs.existsSync(primary)) return primary;
  const fallbacks = spec.fallbackPaths ?? [];
  for (const rel of fallbacks) {
    const p = path.join(PUBLIC_TILED, rel);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function loadLayersFromTmjPath(filePath, spec, mapId) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const json = JSON.parse(raw);
  const label = mapId;

  const ground = parseTmjFirstMatchingTileLayer(json, spec.ground, label, 'ground', true);
  const wallsLayer = parseTmjFirstMatchingTileLayer(json, spec.walls, label, 'walls', true);
  const logicNames = spec.logic ?? [];
  let logicLayer =
    logicNames.length > 0
      ? parseTmjFirstMatchingTileLayer(json, logicNames, label, 'logic', false)
      : null;
  if (!logicLayer) {
    logicLayer = emptyMatrix(EXPECT_COLS, EXPECT_ROWS);
  }
  const bombeA = parseTmjFirstMatchingTileLayer(json, spec.bombeA, label, 'bombeA', true);
  const bombeB = parseTmjFirstMatchingTileLayer(json, spec.bombeB, label, 'bombeB', true);
  const spawnDef = parseTmjFirstMatchingTileLayer(json, spec.spawnDef, label, 'spawn DEF', true);
  const spawnAtt = parseTmjFirstMatchingTileLayer(json, spec.spawnAtt, label, 'spawn ATT', true);
  const bombeC =
    spec.bombeC?.length > 0
      ? parseTmjFirstMatchingTileLayer(json, spec.bombeC, label, 'bombeC', true)
      : null;

  return { ground, wallsLayer, logicLayer, bombeA, bombeB, bombeC, spawnDef, spawnAtt };
}

function loadLayersFromTmxPath(filePath, spec, mapId) {
  const tmx = fs.readFileSync(filePath, 'utf8');
  const label = mapId;
  const pick = (names, role, required) => {
    for (const n of names) {
      const m = parseTmxCsvLayer(tmx, n, label);
      if (m) return m;
    }
    if (required) {
      throw new Error(`[${label}] Calque TMX manquant pour « ${role} » : ${names.join(', ')}`);
    }
    return null;
  };
  const ground = pick(spec.ground, 'ground', true);
  const wallsLayer = pick(spec.walls, 'walls', true);
  const logicNames = spec.logic ?? [];
  let logicLayer = logicNames.length ? pick(logicNames, 'logic', false) : null;
  if (!logicLayer) logicLayer = emptyMatrix(EXPECT_COLS, EXPECT_ROWS);
  const bombeA = pick(spec.bombeA, 'bombeA', true);
  const bombeB = pick(spec.bombeB, 'bombeB', true);
  const spawnDef = pick(spec.spawnDef, 'spawn DEF', true);
  const spawnAtt = pick(spec.spawnAtt, 'spawn ATT', true);
  const bombeC =
    spec.bombeC?.length > 0 ? pick(spec.bombeC, 'bombeC', true) : null;
  return { ground, wallsLayer, logicLayer, bombeA, bombeB, bombeC, spawnDef, spawnAtt };
}

/**
 * @param {string} mapId — clé de `TILED_MAP_SPECS`
 * @param {string} [mapPath] — force un fichier .tmj / .json / .tmx
 * @returns {string[]}
 */
export function buildTiledGridFromMapId(mapId, mapPath) {
  const spec = TILED_MAP_SPECS[mapId];
  if (!spec) {
    throw new Error(`[tiled] mapId inconnu : ${mapId} (pas dans TILED_MAP_SPECS).`);
  }
  const resolved = mapPath || resolveTiledMapPath(spec);
  if (!resolved) {
    throw new Error(
      `[${mapId}] Fichier carte introuvable. Cherché : ${spec.file}` +
        (spec.fallbackPaths?.length ? `, ${spec.fallbackPaths.join(', ')}` : '')
    );
  }
  const ext = path.extname(resolved).toLowerCase();
  const layers =
    ext === '.tmj' || ext === '.json'
      ? loadLayersFromTmjPath(resolved, spec, mapId)
      : loadLayersFromTmxPath(resolved, spec, mapId);
  return buildAsciiGridFromTileLayers(layers, spec, mapId);
}

/** @deprecated Utiliser `buildTiledGridFromMapId('chadigo', mapPath)`. */
export function buildChadigoGridFromMapFile(mapPath) {
  return buildTiledGridFromMapId('chadigo', mapPath);
}

/** @deprecated Utiliser `buildTiledGridFromMapId('chadigo', tmxPath)`. */
export function buildChadigoGridFromTmx(tmxPath) {
  return buildTiledGridFromMapId('chadigo', tmxPath);
}

export function resolveChadigoMapPath() {
  const spec = TILED_MAP_SPECS.chadigo;
  return resolveTiledMapPath(spec);
}

const _gridCache = new Map();

/**
 * Grille pour une carte Tiled (cache par mapId).
 * @param {string} mapId
 * @returns {string[]}
 */
export function getTiledGridForMapId(mapId) {
  if (_gridCache.has(mapId)) return /** @type {string[]} */ (_gridCache.get(mapId));
  const grid = buildTiledGridFromMapId(mapId);
  _gridCache.set(mapId, grid);
  return grid;
}

/**
 * Grille Chadigo (cache module).
 * @returns {string[]}
 */
export function getChadigoTiledGrid() {
  return getTiledGridForMapId('chadigo');
}
