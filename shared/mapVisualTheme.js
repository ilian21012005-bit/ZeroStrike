/**
 * Thème visuel par carte : un « pack » Kenney cible par mapId (fichiers sous /tiles/{mapId}/).
 * Préfixes de textures Phaser : dg (Ascension / scribble-dungeons), mvn, td, urb.
 */

export const MAP_VISUAL_PREFIX = {
  ascension: 'dg',
  dist2: 'td',
  maven: 'mvn',
  chadigo: 'urb'
};

/** Suffixes chargés comme `/tiles/{mapId}/{suffix}.png` → clé `{prefix}_{suffix}` */
export const MAP_TILE_SUFFIXES = [
  'wall', 'wall_corner', 'wall_damaged', 'wall_demolished',
  'wall_diagonal', 'wall_edge', 'wall_half',
  'tile', 'tiles', 'tiles_cracked', 'tiles_decorative', 'tiles_center',
  'planks', 'inner_round'
];

/**
 * Suffixe après le préfixe (dg_ / mvn_ / …), aligné sur BootScene :
 * dg_decor_barrel → decor_barrel ; dg_decor_table → decor_table.
 */
export const MAP_DECOR_SUFFIXES = [
  'decor_barrel', 'decor_barrels', 'decor_chest', 'decor_crate',
  'decor_campfire', 'decor_coffin', 'decor_table'
];

/**
 * @param {string} [mapId]
 * @returns {string}
 */
export function getVisualPrefixForMap(mapId) {
  const p = MAP_VISUAL_PREFIX[mapId];
  if (p == null || mapId == null || mapId === '') {
    throw new Error(`[mapVisualTheme] mapId inconnu ou absent : ${String(mapId)}`);
  }
  return p;
}

/**
 * Teinte multiply appliquée au sol (par mapId enregistré).
 * @param {string} mapId
 * @returns {{ r: number, g: number, b: number, a: number }}
 */
export function getVisualTintForMap(mapId) {
  switch (mapId) {
    case 'maven':
      return { r: 90, g: 180, b: 200, a: 0.38 };
    case 'dist2':
      return { r: 210, g: 170, b: 110, a: 0.42 };
    case 'chadigo':
      return { r: 120, g: 140, b: 170, a: 0.4 };
    case 'ascension':
      return { r: 255, g: 255, b: 255, a: 0 };
    default:
      throw new Error(`[mapVisualTheme] mapId inconnu pour teinte : ${String(mapId)}`);
  }
}
