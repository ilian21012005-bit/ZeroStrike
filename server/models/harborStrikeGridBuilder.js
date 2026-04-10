/**
 * Chadigo (Harbor) — asymétrie : bloc « container » au mid-droite force un contournement.
 * Sites A/B décalés verticalement ; T gauche, CT droite.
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
export function buildHarborStrikeGrid() {
  const g = createSolidGrid(R, C);

  carve(g, 2, 40, 2, 5);
  carve(g, 17, 24, 2, 13);

  carve(g, 2, 4, 2, 58);

  /* Site B (haut — côté « quai ») */
  carve(g, 2, 15, 56, 77);

  carve(g, 4, 17, 57, 66);

  carve(g, 15, 30, 63, 77);

  /* Mid gauche (approche T) */
  carve(g, 17, 23, 8, 48);

  /* Bloc container : passage nord / sud uniquement */
  addWall(g, 11, 32, 44, 52);
  carve(g, 11, 13, 44, 52);
  carve(g, 30, 32, 44, 52);
  carve(g, 20, 23, 44, 45);
  carve(g, 20, 23, 51, 52);

  /* Mid droit après container */
  carve(g, 17, 23, 53, 64);

  /* Bâtiment mid léger (lecture différente de Dust) */
  addWall(g, 17, 23, 36, 40);
  carve(g, 17, 18, 36, 40);
  carve(g, 22, 23, 36, 40);
  carve(g, 20, 20, 36, 40);

  carve(g, 36, 40, 2, 58);

  /* Site A (bas — « bateau / dock ») */
  carve(g, 30, 40, 56, 77);

  addOuterBorder(g);

  setIfFloor(g, 5, 64, 'B');
  setIfFloor(g, 36, 66, 'A');

  setIfFloor(g, 21, 71, 'C');
  setIfFloor(g, 22, 71, 'C');

  fillSpawnMarkers(g, 18, 22, 4, 10, 'T');

  applyCovers(g, [
    [6, 60], [9, 68], [12, 74],
    [34, 60], [32, 66], [37, 72],
    [3, 22], [3, 40],
    [38, 18], [38, 50],
    [18, 14], [21, 26],
    [18, 58], [21, 56],
    [14, 48], [25, 48],
    [21, 67]
  ]);

  setIfFloor(g, 5, 64, 'B');
  setIfFloor(g, 36, 66, 'A');

  return gridToStringRows(g);
}
