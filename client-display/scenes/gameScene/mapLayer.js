/**
 * Sol, murs, décorations, sites de bombe, vignette d'ambiance.
 */
import { GAME_WIDTH, GAME_HEIGHT } from '../../config/constants.js';

export function createVignette(scene) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const reduce = !!scene.registry?.get('reduceVisualEffects');
  const room = !!scene.registry?.get('roomMode');

  /** Mode salle (vidéoprojecteur) : pas de MULTIPLY, voile léger — couleurs et contrastes restent lisibles au mur. */
  let color = 0x050515;
  let alpha;
  let useMultiply = false;

  if (room) {
    color = 0x0a1224;
    alpha = 0.2;
    useMultiply = false;
  } else if (reduce) {
    color = 0x050515;
    alpha = 0.32;
    useMultiply = false;
  } else {
    color = 0x050515;
    alpha = 0.65;
    useMultiply = true;
  }

  const darkOverlay = add(
    scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, color, alpha)
      .setDepth(11.5)
  );
  if (useMultiply) darkOverlay.setBlendMode(Phaser.BlendModes.MULTIPLY);
}

export function drawFloorVariants(scene, add) {
  const mapData = scene.registry.get('mapData');
  if (!mapData || !mapData.freeCells) return;
  const CELL = 60;
  for (const cell of mapData.freeCells) {
    const col = Math.round((cell.x - CELL / 2) / CELL);
    const row = Math.round((cell.y - CELL / 2) / CELL);
    const seed = ((col * 73 + row * 37) | 0) % 100;
    let key = null;
    if (seed < 8 && scene.textures.exists('dg_tiles_cracked')) key = 'dg_tiles_cracked';
    else if (seed < 18 && scene.textures.exists('dg_tiles')) key = 'dg_tiles';
    else if (seed < 22 && scene.textures.exists('dg_tiles_center')) key = 'dg_tiles_center';
    if (!key) continue;
    const img = add(scene.add.image(cell.x, cell.y, key).setDepth(-9));
    img.setDisplaySize(CELL, CELL);
    img.setTint(0x1a1a2e);
  }
}

export function drawWalls(scene) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const mapData = scene.registry.get('mapData');
  const walls = (mapData && mapData.walls) ? mapData.walls : getFallbackWalls();

  const hasDungeonTiles = scene.textures.exists('dg_wall');
  const hasMetalWall = scene.textures.exists('metal_wall');

  const WALL_VARIANTS = hasDungeonTiles
    ? ['dg_wall', 'dg_wall', 'dg_wall', 'dg_wall_damaged', 'dg_wall_corner', 'dg_wall_half']
    : [];

  for (const w of walls) {
    const cx = w.x + w.width / 2;
    const cy = w.y + w.height / 2;
    const kind = w.kind || 'mur_plein';
    const rotRad = (w.rotation || 0) * Math.PI / 180;

    if (hasMetalWall) {
      const img = add(scene.add.image(cx, cy, 'metal_wall').setDepth(-5));
      img.setDisplaySize(w.width + 2, w.height + 2);
      img.setRotation(rotRad);
      img.setTint(kind === 'bordure' ? 0x9999aa : 0x555566);
      scene.walls.push(img);

      if (kind === 'mur_plein') {
        const fog = add(scene.add.rectangle(cx, cy, w.width, w.height, 0x000000, 0.72)).setDepth(-4);
        scene.walls.push(fog);
      }
    } else if (hasDungeonTiles) {
      const seed = ((cx * 7 + cy * 13) | 0) % WALL_VARIANTS.length;
      const tileKey = kind === 'bordure' ? WALL_VARIANTS[seed] : 'dg_wall';
      const img = add(scene.add.image(cx, cy, tileKey).setDepth(-5));
      img.setDisplaySize(w.width + 2, w.height + 2);
      img.setRotation(rotRad);
      img.setTint(kind === 'bordure' ? 0x2a2a40 : 0x101020);
      scene.walls.push(img);

      if (kind === 'mur_plein') {
        const fog = add(scene.add.rectangle(cx, cy, w.width, w.height, 0x000000, 0.72)).setDepth(-4);
        scene.walls.push(fog);
      }
    } else {
      const tileKey = kind === 'bordure' ? 'wall_edge_tile' : 'wall_full_tile';
      if (scene.textures.exists(tileKey)) {
        const img = add(scene.add.image(cx, cy, tileKey).setDepth(-5));
        img.setDisplaySize(w.width, w.height);
        img.setRotation(rotRad);
        scene.walls.push(img);
      }
      if (kind === 'mur_plein') {
        const fog = add(scene.add.rectangle(cx, cy, w.width, w.height, 0x000000, 0.68)).setDepth(-4);
        scene.walls.push(fog);
      }
    }
  }
}

export function drawDecorations(scene) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const mapData = scene.registry.get('mapData');
  if (!mapData || !mapData.freeCells || !mapData.walls) return;

  const CELL = 60;
  const wallSet = new Set(mapData.walls.map(w => `${(w.x / CELL) | 0},${(w.y / CELL) | 0}`));

  const DECO_SETS = [
    ['obj_barrel_red', 'obj_barrel_black', 'obj_crate_wood', 'obj_crate_metal', 'obj_sandbag'],
    ['dg_decor_barrel', 'dg_decor_barrels', 'dg_decor_crate', 'dg_decor_chest', 'dg_decor_coffin'],
  ];
  const availKeys = DECO_SETS.flat().filter(k => scene.textures.exists(k));
  if (!availKeys.length) return;

  const bombSites = mapData.bombSites || [];
  const spawnCT = mapData.spawnCT || { x: 960, y: 60 };
  const spawnT = mapData.spawnT || { x: 960, y: 960 };

  let count = 0;
  for (const cell of mapData.freeCells) {
    if (count >= 60) break;
    const col = Math.round((cell.x - CELL / 2) / CELL);
    const row = Math.round((cell.y - CELL / 2) / CELL);
    const seed = ((col * 73 + row * 37) | 0) % 100;
    if (seed >= 12) continue;

    const adjacent = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(
      ([dc, dr]) => wallSet.has(`${col + dc},${row + dr}`)
    );
    if (!adjacent) continue;

    const tooClose = bombSites.some(s => Math.hypot(s.x - cell.x, s.y - cell.y) < CELL * 2.5)
      || Math.hypot(spawnCT.x - cell.x, spawnCT.y - cell.y) < CELL * 3
      || Math.hypot(spawnT.x - cell.x, spawnT.y - cell.y) < CELL * 3;
    if (tooClose) continue;

    const key = availKeys[seed % availKeys.length];
    const deco = add(scene.add.image(cell.x, cell.y, key).setDepth(2));
    deco.setDisplaySize(CELL * 0.72, CELL * 0.72);
    deco.setRotation(((seed % 4) * Math.PI / 2));
    count++;
  }
}

export function getFallbackWalls() {
  return [
    { x: 0, y: 0, width: 1920, height: 32 }, { x: 0, y: 1048, width: 1920, height: 32 },
    { x: 0, y: 0, width: 38, height: 1080 }, { x: 1882, y: 0, width: 38, height: 1080 }
  ];
}

export function drawBombZone(scene) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const mapData = scene.registry.get('mapData');
  const bombSites = (mapData && mapData.bombSites && mapData.bombSites.length) ? mapData.bombSites : [
    { id: 'A', x: 448, y: 513, radius: 97 }, { id: 'B', x: 1472, y: 513, radius: 97 }
  ];
  for (const site of bombSites) {
    const r = site.radius || 45;
    const size = Math.max(r * 2, cellSize);
    const x = site.x;
    const y = site.y;
    add(scene.add.rectangle(x, y, size, size, 0xff4500, 0.25)).setStrokeStyle(3, 0xff4500, 0.6).setDepth(-0.5);
    add(scene.add.circle(x, y, r, 0x1a1a2e, 0.4)).setStrokeStyle(2, 0xff4500, 0.7);
    add(scene.add.text(x, y, site.id, { fontSize: '24px', fontFamily: 'monospace', color: '#ff4500' }).setOrigin(0.5).setAlpha(0.9));
  }
}
