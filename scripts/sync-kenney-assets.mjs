/**
 * Copie les PNG Kenney locaux vers public/tiles, public/maps/tiled/images,
 * public/characters, public/objects, map/ (chemins alignés sur BootScene + .tsx Tiled).
 *
 * Sources attendues (décompressées sous Kenney/) :
 *   kenney_scribble-dungeons/PNG/Double (128px)
 *   kenney_top-down-shooter/PNG/Tiles (+ Spritesheet, PNG/Soldier 1, …)
 *   kenney_tower-defense-top-down/PNG/Retina (+ Tilesheet)
 *   kenney_rolling-ball-assets/PNG/Retina (+ Spritesheet)
 *
 * Usage : node scripts/sync-kenney-assets.mjs
 *         node scripts/sync-kenney-assets.mjs --force-map-assets  → régénère aussi map/ (miniatures, webp radar)
 */
import { mkdirSync, copyFileSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const SCRIBBLE = join(ROOT, 'Kenney', 'kenney_scribble-dungeons', 'PNG', 'Double (128px)');
const TDS_TILES = join(ROOT, 'Kenney', 'kenney_top-down-shooter', 'PNG', 'Tiles');
const TOWER_RETINA = join(ROOT, 'Kenney', 'kenney_tower-defense-top-down', 'PNG', 'Retina');
const ROLLING_RETINA = join(ROOT, 'Kenney', 'kenney_rolling-ball-assets', 'PNG', 'Retina');
const ROLLING_SHEET = join(ROOT, 'Kenney', 'kenney_rolling-ball-assets', 'Spritesheet', 'rollingBall_sheet@2.png');
const SCRIBBLE_SHEET = join(ROOT, 'Kenney', 'kenney_scribble-dungeons', 'Tilesheet', 'tilesheet@2.png');
const TOWER_SHEET = join(ROOT, 'Kenney', 'kenney_tower-defense-top-down', 'Tilesheet', 'towerDefense_tilesheet@2.png');
const MAVEN_TILESHEET = join(ROOT, 'Kenney', 'kenney_top-down-shooter', 'Spritesheet', 'spritesheet_tiles.png');
const TDS_PNG = join(ROOT, 'Kenney', 'kenney_top-down-shooter', 'PNG');

const OUT_TILES = join(ROOT, 'public', 'tiles');
const OUT_TILED_IMG = join(ROOT, 'public', 'maps', 'tiled', 'images');
const OUT_CHAR = join(ROOT, 'public', 'characters');
const OUT_OBJ = join(ROOT, 'public', 'objects');
const OUT_MAP = join(ROOT, 'map');

/** Sans ce flag, on n’écrase pas les PNG/WebP du lobby (préviews personnalisées sous map/). */
const FORCE_MAP_ASSETS = process.argv.includes('--force-map-assets');

const TILE_BASE = [
  'wall',
  'wall_corner',
  'wall_damaged',
  'wall_demolished',
  'wall_diagonal',
  'wall_edge',
  'wall_half',
  'tile',
  'tiles',
  'tiles_cracked',
  'tiles_decorative',
  'tiles_center',
  'planks',
  'inner_round',
];
const DECOR = [
  'decor_barrel',
  'decor_barrels',
  'decor_chest',
  'decor_crate',
  'decor_campfire',
  'decor_coffin',
  'decor_table',
];

/** @param {string} src @param {string} dest */
function cp(src, dest) {
  if (!existsSync(src)) {
    console.warn('[sync-kenney] manquant (skip) :', src);
    return false;
  }
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  return true;
}

/** Noms décor scribble → decor_*.png */
const SCRIBBLE_DECOR_SRC = {
  decor_barrel: 'barrel.png',
  decor_barrels: 'barrels.png',
  decor_chest: 'chest.png',
  decor_crate: 'crate.png',
  decor_campfire: 'campfire.png',
  decor_coffin: 'coffin.png',
  decor_table: 'table.png',
};

/** Supprime les PNG parasites à la racine de public/tiles (copies manuelles antérieures). */
function pruneTilesRoot() {
  const keep = new Set([
    ...TILE_BASE.map((t) => `${t}.png`),
    ...DECOR.map((d) => `${d}.png`),
  ]);
  if (!existsSync(OUT_TILES)) return;
  for (const ent of readdirSync(OUT_TILES, { withFileTypes: true })) {
    if (!ent.isFile() || !ent.name.endsWith('.png')) continue;
    if (keep.has(ent.name)) continue;
    unlinkSync(join(OUT_TILES, ent.name));
  }
}

function copyScribblePack(destDir) {
  mkdirSync(destDir, { recursive: true });
  for (const name of TILE_BASE) {
    const src = join(SCRIBBLE, `${name}.png`);
    cp(src, join(destDir, `${name}.png`));
  }
  for (const d of DECOR) {
    const srcName = SCRIBBLE_DECOR_SRC[d];
    cp(join(SCRIBBLE, srcName), join(destDir, `${d}.png`));
  }
}

/** Tower defense : towerDefense_tileNNN.png (3 digits) */
function towerTile(n) {
  return join(TOWER_RETINA, `towerDefense_tile${String(n).padStart(3, '0')}.png`);
}

function copyTowerPack(destDir) {
  mkdirSync(destDir, { recursive: true });
  let i = 1;
  for (const name of TILE_BASE) {
    cp(towerTile(i), join(destDir, `${name}.png`));
    i += 1;
  }
  for (const d of DECOR) {
    cp(towerTile(i), join(destDir, `${d}.png`));
    i += 1;
  }
}

/** Top-down shooter : tile_01 … tile_09 puis tile_10 … */
function tdsTile(n) {
  const name = n < 10 ? `tile_0${n}.png` : `tile_${n}.png`;
  return join(TDS_TILES, name);
}

function copyTdsPack(destDir) {
  mkdirSync(destDir, { recursive: true });
  let i = 1;
  for (const name of TILE_BASE) {
    cp(tdsTile(i), join(destDir, `${name}.png`));
    i += 1;
  }
  for (const d of DECOR) {
    cp(tdsTile(i), join(destDir, `${d}.png`));
    i += 1;
  }
}

/** Pack visuel Chadigo : blocs / billes Rolling Ball (pas de murs donjon). */
const ROLLING_CHADIGO_MAP = {
  wall: 'block_large.png',
  wall_corner: 'block_corner_large.png',
  wall_damaged: 'block_locked_large.png',
  wall_demolished: 'hole_large.png',
  wall_diagonal: 'block_rotate_large.png',
  wall_edge: 'block_narrow.png',
  wall_half: 'block_small.png',
  tile: 'background_green.png',
  tiles: 'background_blue.png',
  tiles_cracked: 'background_brown.png',
  tiles_decorative: 'star.png',
  tiles_center: 'block_square.png',
  planks: 'hole.png',
  inner_round: 'hole_start.png',
  decor_barrel: 'ball_blue_large.png',
  decor_barrels: 'ball_red_large.png',
  decor_chest: 'block_locked_square.png',
  decor_crate: 'block_small.png',
  decor_campfire: 'laser.png',
  decor_coffin: 'key.png',
  decor_table: 'button_blue.png',
};

function copyRollingPack(destDir) {
  mkdirSync(destDir, { recursive: true });
  for (const name of TILE_BASE) {
    const src = ROLLING_CHADIGO_MAP[name];
    cp(join(ROLLING_RETINA, src), join(destDir, `${name}.png`));
  }
  for (const d of DECOR) {
    const src = ROLLING_CHADIGO_MAP[d];
    cp(join(ROLLING_RETINA, src), join(destDir, `${d}.png`));
  }
}

/** char_def / char_att : préfixes dossiers Kenney → indices 0..3 */
const CHAR_PACKS = [
  { def: join(TDS_PNG, 'Soldier 1', 'soldier1'), att: join(TDS_PNG, 'Zombie 1', 'zoimbie1') },
  { def: join(TDS_PNG, 'Robot 1', 'robot1'), att: join(TDS_PNG, 'Survivor 1', 'survivor1') },
  { def: join(TDS_PNG, 'Man Blue', 'manBlue'), att: join(TDS_PNG, 'Woman Green', 'womanGreen') },
  { def: join(TDS_PNG, 'Hitman 1', 'hitman1'), att: join(TDS_PNG, 'Zombie 1', 'zoimbie1') },
];

const POSES = ['stand', 'gun', 'hold', 'machine', 'reload'];

function copyCharacters() {
  mkdirSync(OUT_CHAR, { recursive: true });
  for (let i = 0; i < 4; i++) {
    const { def, att } = CHAR_PACKS[i];
    for (const pose of POSES) {
      cp(`${def}_${pose}.png`, join(OUT_CHAR, `char_def_${i}_${pose}.png`));
      cp(`${att}_${pose}.png`, join(OUT_CHAR, `char_att_${i}_${pose}.png`));
    }
    cp(`${def}_stand.png`, join(OUT_CHAR, `char_def_${i}.png`));
    cp(`${att}_stand.png`, join(OUT_CHAR, `char_att_${i}.png`));
  }
}

async function copyHeroPlaceholders() {
  const stand = join(TDS_PNG, 'Soldier 1', 'soldier1_stand.png');
  const run = join(TDS_PNG, 'Soldier 1', 'soldier1_hold.png');
  const comp = join(TDS_PNG, 'Soldier 1', 'soldier1_gun.png');
  const { HERO_ASSET_IDS } = await import('../shared/heroIds.js');
  for (const id of HERO_ASSET_IDS) {
    cp(stand, join(OUT_CHAR, `hero_${id}_stand.png`));
    cp(run, join(OUT_CHAR, `hero_${id}_run.png`));
    cp(comp, join(OUT_CHAR, `hero_${id}_competence.png`));
  }
}

async function copyMapLobbyAssets() {
  const { default: sharp } = await import('sharp');
  mkdirSync(OUT_MAP, { recursive: true });
  const dustSrc = towerTile(80);
  const ascSrc = join(SCRIBBLE, 'tiles.png');
  const dustDest = join(OUT_MAP, 'dust2_game_radar_1b998342f2.webp');
  const ascDest = join(OUT_MAP, 'original-5e4687f48d9b78a3dbf3b596b27d0767.webp');
  if (existsSync(dustSrc) && (FORCE_MAP_ASSETS || !existsSync(dustDest))) {
    await sharp(dustSrc).resize(1024, 1024, { fit: 'cover' }).webp({ quality: 85 }).toFile(dustDest);
  }
  if (existsSync(ascSrc) && (FORCE_MAP_ASSETS || !existsSync(ascDest))) {
    await sharp(ascSrc).resize(1024, 1024, { fit: 'cover' }).webp({ quality: 85 }).toFile(ascDest);
  }
  const thumbs = [
    ['Dist2.png', towerTile(50)],
    ['Ascension.png', join(SCRIBBLE, 'wall.png')],
    ['Maven.png', tdsTile(30)],
    ['Chadigo.png', join(ROLLING_RETINA, 'ball_blue_large.png')],
  ];
  for (const [name, src] of thumbs) {
    if (!existsSync(src)) continue;
    const dest = join(OUT_MAP, name);
    if (!FORCE_MAP_ASSETS && existsSync(dest)) continue;
    await sharp(src).resize(256, 256, { fit: 'cover' }).png().toFile(dest);
  }
}

function copyObjects() {
  mkdirSync(OUT_OBJ, { recursive: true });
  for (let i = 1; i <= 4; i++) {
    cp(join(ROLLING_RETINA, `particle_${i - 1}.png`), join(OUT_OBJ, `explosion${i}.png`));
  }
  cp(join(ROLLING_RETINA, 'particle_3.png'), join(OUT_OBJ, 'explosion5.png'));
  cp(join(SCRIBBLE, 'barrel.png'), join(OUT_OBJ, 'barrel_red.png'));
  cp(join(SCRIBBLE, 'barrel.png'), join(OUT_OBJ, 'barrel_black.png'));
  cp(join(SCRIBBLE, 'crate.png'), join(OUT_OBJ, 'crate_wood.png'));
  cp(join(SCRIBBLE, 'crate_small.png'), join(OUT_OBJ, 'crate_metal.png'));
  cp(join(TOWER_RETINA, 'towerDefense_tile088.png'), join(OUT_OBJ, 'sandbag.png'));
  cp(join(TOWER_RETINA, 'towerDefense_tile090.png'), join(OUT_OBJ, 'barricade.png'));
}

function copyTiledSheets() {
  mkdirSync(OUT_TILED_IMG, { recursive: true });
  cp(ROLLING_SHEET, join(OUT_TILED_IMG, 'rollingBall_sheet@2.png'));
  cp(SCRIBBLE_SHEET, join(OUT_TILED_IMG, 'tilesheet@2.png'));
  cp(MAVEN_TILESHEET, join(OUT_TILED_IMG, 'spritesheet_tiles.png'));
  cp(TOWER_SHEET, join(OUT_TILED_IMG, 'towerDefense_tilesheet@2.png'));
}

async function main() {
  if (!existsSync(SCRIBBLE)) {
    console.error('[sync-kenney] Dossier introuvable :', SCRIBBLE);
    process.exit(1);
  }

  console.log('[sync-kenney] Nettoyage racine public/tiles (PNG hors liste BootScene)…');
  pruneTilesRoot();
  console.log('[sync-kenney] Tuiles Ascension (racine /tiles) + dist2 / maven / chadigo…');
  copyScribblePack(OUT_TILES);
  copyTowerPack(join(OUT_TILES, 'dist2'));
  copyTdsPack(join(OUT_TILES, 'maven'));
  copyRollingPack(join(OUT_TILES, 'chadigo'));

  console.log('[sync-kenney] Feuilles Tiled…');
  copyTiledSheets();

  console.log('[sync-kenney] Personnages + héros placeholder…');
  copyCharacters();
  await copyHeroPlaceholders();
  console.log('[sync-kenney] Objets…');
  copyObjects();
  await copyMapLobbyAssets();
  if (!FORCE_MAP_ASSETS) {
    console.log(
      '[sync-kenney] Préviews / radar dans map/ : fichiers déjà présents non écrasés (option --force-map-assets pour tout régénérer).'
    );
  }
  console.log('[sync-kenney] Terminé.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
