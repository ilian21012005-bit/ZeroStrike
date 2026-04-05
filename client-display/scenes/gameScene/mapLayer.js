/**
 * Sol, murs, décorations, sites de bombe.
 * Autotiling 4-bits : pour chaque cellule mur on regarde ses 4 voisins
 * (N/S/E/O) et on choisit le bon asset Kenney + rotation.
 *
 * Mapping bitmask (N=1, S=2, E=4, W=8) → { key, rotation° } :
 *  - Pure V (NS) → dg_wall 90°
 *  - Pure H (EW) → dg_wall 0°
 *  - L-corner (1V+1H) → dg_wall_edge (rotation selon orientation)
 *  - T-junction / croix → dg_wall dans la direction dominante
 *  - Isolé → dg_wall_half (petit carré symétrique)
 */
import { GAME_WIDTH, GAME_HEIGHT } from '../../config/constants.js';
import { UITheme } from '../../config/uiTheme.js';

/** Taille de cellule déduite des murs serveur (32×18 → 60, 80×45 → 24, …). */
export function inferMapCellSize(mapData) {
  const w = mapData?.walls?.[0];
  return w && Number.isFinite(w.width) && w.width > 0 ? w.width : 60;
}

export function createVignette(scene) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  add(
    scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.12)
      .setDepth(11.5)
  );
}

export function drawFloorVariants(scene, add) {
  const mapData = scene.registry.get('mapData');
  if (!mapData?.freeCells) return;
  const CELL = inferMapCellSize(mapData);

  for (const cell of mapData.freeCells) {
    const col = Math.round((cell.x - CELL / 2) / CELL);
    const row = Math.round((cell.y - CELL / 2) / CELL);
    const seed = Math.abs((col * 73 + row * 37)) % 100;

    let key;
    if      (seed < 20 && scene.textures.exists('dg_tiles_cracked'))    key = 'dg_tiles_cracked';
    else if (seed < 50 && scene.textures.exists('dg_tiles'))            key = 'dg_tiles';
    else if (seed < 65 && scene.textures.exists('dg_tiles_center'))     key = 'dg_tiles_center';
    else if (seed < 75 && scene.textures.exists('dg_tiles_decorative')) key = 'dg_tiles_decorative';
    else if (scene.textures.exists('dg_tile'))                          key = 'dg_tile';
    else if (scene.textures.exists('dg_planks'))                        key = 'dg_planks';
    else continue;

    const img = add(scene.add.image(cell.x, cell.y, key).setDepth(-9));
    img.setDisplaySize(CELL, CELL);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  AUTOTILING
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Construit un Set "row,col" de toutes les cellules mur (hors obstacles)
 * pour les lookups de voisins en O(1).
 */
function buildWallGrid(walls, cw, ch) {
  const grid = new Set();
  for (const w of walls) {
    if (w.kind === 'obstacle') continue;
    const c = Math.round(w.x / cw);
    const r = Math.round(w.y / ch);
    grid.add(`${r},${c}`);
  }
  return grid;
}

/**
 * Renvoie { key, deg } pour un asset Kenney et une rotation en degrés.
 *
 * wall_edge.png à 0° : bras vers S et E (coin NW d'une pièce ouverte).
 *   → rotation 0°   : voisins S+E
 *   → rotation 90°  : voisins S+W
 *   → rotation 180° : voisins N+W
 *   → rotation 270° : voisins N+E
 */
function autoTile(row, col, wallGrid, hasEdge, hasHalf) {
  const N = wallGrid.has(`${row - 1},${col}`);
  const S = wallGrid.has(`${row + 1},${col}`);
  const E = wallGrid.has(`${row},${col + 1}`);
  const W = wallGrid.has(`${row},${col - 1}`);

  const vCount = (N ? 1 : 0) + (S ? 1 : 0);
  const hCount = (E ? 1 : 0) + (W ? 1 : 0);

  // ── Cellule isolée ──────────────────────────────────────────────────
  if (vCount === 0 && hCount === 0) {
    return { key: hasHalf ? 'dg_wall_half' : 'dg_wall', deg: 0 };
  }

  // ── Segment purement vertical ───────────────────────────────────────
  if (hCount === 0) return { key: 'dg_wall', deg: 90 };

  // ── Segment purement horizontal ─────────────────────────────────────
  if (vCount === 0) return { key: 'dg_wall', deg: 0 };

  // ── Coin en L (1 voisin V + 1 voisin H) ────────────────────────────
  if (hasEdge && vCount === 1 && hCount === 1) {
    if (S && E) return { key: 'dg_wall_edge', deg: 0   };
    if (S && W) return { key: 'dg_wall_edge', deg: 90  };
    if (N && W) return { key: 'dg_wall_edge', deg: 180 };
    if (N && E) return { key: 'dg_wall_edge', deg: 270 };
  }

  // ── Jonction en T ou croix : direction dominante ────────────────────
  if (vCount > hCount) return { key: 'dg_wall', deg: 90  };
  if (hCount > vCount) return { key: 'dg_wall', deg: 0   };

  // ── Croix parfaite (2V + 2H) ────────────────────────────────────────
  return { key: hasHalf ? 'dg_wall_half' : 'dg_wall', deg: 0 };
}

// ─────────────────────────────────────────────────────────────────────────────

export function drawWalls(scene) {
  // Nettoyer les sprites précédents (map_data peut arriver plusieurs fois)
  if (scene.walls?.length) {
    for (const o of scene.walls) {
      if (o && !o.destroyed && typeof o.destroy === 'function') o.destroy();
    }
  }
  scene.walls = [];

  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const mapData = scene.registry.get('mapData');
  const walls = mapData?.walls?.length
    ? mapData.walls
    : getFallbackWalls(inferMapCellSize(mapData || {}));

  const hasDungeonTiles = scene.textures.exists('dg_wall');
  const hasEdge = hasDungeonTiles && scene.textures.exists('dg_wall_edge');
  const hasHalf = hasDungeonTiles && scene.textures.exists('dg_wall_half');

  const cw = walls.find(w => w.kind !== 'obstacle')?.width  || 24;
  const ch = walls.find(w => w.kind !== 'obstacle')?.height || 24;
  const wallGrid = hasDungeonTiles ? buildWallGrid(walls, cw, ch) : null;

  for (const w of walls) {
    const cx = w.x + w.width / 2;
    const cy = w.y + w.height / 2;
    const kind = w.kind || 'mur_plein';

    // ── Obstacles (caisses, barils) ──────────────────────────────────
    if (kind === 'obstacle') {
      const seed = Math.abs((w.x * 7 + w.y * 13)) % 4;
      const decoKeys = ['dg_decor_crate', 'dg_decor_barrels', 'dg_decor_barrel', 'dg_decor_chest'];
      const key = decoKeys.find((k, i) => i === seed && scene.textures.exists(k))
                || decoKeys.find(k => scene.textures.exists(k))
                || null;
      if (key) {
        const img = add(scene.add.image(cx, cy, key).setDepth(1));
        img.setDisplaySize(w.width * 0.88, w.height * 0.88);
        scene.walls.push(img);
      }
      continue;
    }

    // ── Murs avec autotiling ─────────────────────────────────────────
    if (hasDungeonTiles) {
      const col = Math.round(w.x / cw);
      const row = Math.round(w.y / ch);
      const { key, deg } = autoTile(row, col, wallGrid, hasEdge, hasHalf);

      const img = add(scene.add.image(cx, cy, key).setDepth(-5));
      img.setDisplaySize(w.width + 1, w.height + 1);
      img.setRotation(Phaser.Math.DegToRad(deg));
      scene.walls.push(img);
    } else {
      // Fallback rectangles si tiles absentes
      const color = kind === 'bordure' ? 0xddddcc : 0xaaaaaa;
      const rect = add(scene.add.rectangle(cx, cy, w.width, w.height, color).setDepth(-5));
      scene.walls.push(rect);
    }
  }
}

export function drawDecorations(scene) {
  // Désactivé : obstacles 'O' dans la grille remplacent les décos aléatoires
}

export function getFallbackWalls(cell = 60) {
  const t = cell;
  return [
    { x: 0, y: 0, width: 1920, height: t },
    { x: 0, y: 1080 - t, width: 1920, height: t },
    { x: 0, y: 0, width: t, height: 1080 },
    { x: 1920 - t, y: 0, width: t, height: 1080 }
  ];
}

export function drawBombZone(scene) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const mapData = scene.registry.get('mapData');
  const bombSites = mapData?.bombSites?.length ? mapData.bombSites : [
    { id: 'A', x: 448, y: 513, radius: 97 }, { id: 'B', x: 1472, y: 513, radius: 97 }
  ];
  const cell = inferMapCellSize(mapData || {});
  const labelPx = Math.max(22, Math.min(40, Math.round(cell * 1.15)));

  for (const site of bombSites) {
    const r = site.radius || 55;
    const size = r * 2;
    add(scene.add.rectangle(site.x, site.y, size, size, UITheme.siteFill, 0.2))
      .setStrokeStyle(3, UITheme.siteStroke, 0.55)
      .setDepth(0.3);
    add(scene.add.text(site.x, site.y, site.id, {
      fontSize: `${labelPx}px`, fontFamily: 'Arial Black', fontStyle: 'bold', color: '#ECE8E4'
    }).setOrigin(0.5).setAlpha(0.9).setDepth(1));
  }
}
