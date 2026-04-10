/**
 * Ascension — mid large + bâtiment central type « îlot » (2 portes + fenêtre).
 * 80×45, T gauche (ATT) → mid → sites A/B en profondeur défensive (droite), CT spawn droite.
 */

import {
  DEFAULT_GRID_COLS as C,
  DEFAULT_GRID_ROWS as R,
  addOuterBorder,
  applyCovers,
  carve,
  addWall,
  createSolidGrid,
  fillSpawnMarkers,
  gridToStringRows,
  setIfFloor
} from './gridBuilderUtils.js';

/**
 * @returns {string[]}
 */
export function buildAscensionGrid() {
  const g = createSolidGrid(R, C);

  /* Strip T vertical (relie haut / bas) */
  carve(g, 2, 40, 2, 6);
  /* Spawn ATT élargi (20v20) */
  carve(g, 15, 28, 2, 15);

  /* Voie haute vers B */
  carve(g, 2, 5, 2, 60);

  /* Site B (haut-droite, profondeur DEF) */
  carve(g, 2, 17, 55, 77);

  /* Short / lien tunnel → CT */
  carve(g, 4, 19, 56, 67);

  /* Zone CT + accès sites */
  carve(g, 13, 31, 63, 77);

  /* Mid très ouvert + approche T */
  carve(g, 16, 28, 7, 65);

  /* Bâtiment central (murs) + 2 portes + ligne de vue */
  addWall(g, 17, 27, 33, 39);
  carve(g, 17, 18, 33, 39);
  carve(g, 26, 27, 33, 39);
  carve(g, 21, 22, 33, 39);
  /* Cour intérieure (îlot jouable) */
  carve(g, 20, 24, 34, 38);

  /* Long A (bas) */
  carve(g, 35, 40, 2, 60);

  /* Site A (bas-droite) */
  carve(g, 28, 40, 55, 77);

  addOuterBorder(g);

  setIfFloor(g, 4, 64, 'B');
  setIfFloor(g, 36, 64, 'A');

  setIfFloor(g, 21, 72, 'C');
  setIfFloor(g, 22, 72, 'C');

  fillSpawnMarkers(g, 17, 26, 4, 12, 'T');

  applyCovers(g, [
    [5, 58], [8, 66], [11, 74],
    [36, 58], [33, 66], [38, 74],
    [3, 24], [3, 48],
    [37, 20], [37, 44],
    [19, 12], [23, 28],
    [19, 58], [24, 50],
    [12, 63],
    [22, 69]
  ]);

  setIfFloor(g, 4, 64, 'B');
  setIfFloor(g, 36, 64, 'A');

  return gridToStringRows(g);
}
