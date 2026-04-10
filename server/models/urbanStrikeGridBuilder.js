/**
 * Maven (Urban Strike) — couloirs plus resserrés, plus de cover (O).
 * Même orientation 80×45 : T gauche, CT droite, sites défensifs.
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
export function buildUrbanStrikeGrid() {
  const g = createSolidGrid(R, C);

  /* Couloir T étroit */
  carve(g, 2, 40, 2, 4);
  carve(g, 16, 27, 2, 12);

  /* Tunnel B (3 rows) */
  carve(g, 2, 4, 2, 56);

  /* Site B */
  carve(g, 2, 16, 54, 77);

  /* Short vertical serré */
  carve(g, 4, 18, 55, 65);

  /* CT */
  carve(g, 14, 30, 62, 77);

  /* Mid : passage avec pinces murales */
  carve(g, 17, 23, 6, 64);
  addWall(g, 17, 23, 24, 26);
  carve(g, 19, 21, 24, 26);
  addWall(g, 17, 23, 44, 46);
  carve(g, 19, 21, 44, 46);

  /* Bâtiment mid (comme Dust, un peu décalé) */
  addWall(g, 17, 23, 32, 36);
  carve(g, 17, 18, 32, 36);
  carve(g, 22, 23, 32, 36);
  carve(g, 20, 20, 32, 36);

  /* Long A */
  carve(g, 36, 40, 2, 56);

  /* Site A */
  carve(g, 29, 40, 54, 77);

  addOuterBorder(g);

  setIfFloor(g, 3, 60, 'B');
  setIfFloor(g, 37, 60, 'A');

  setIfFloor(g, 21, 70, 'C');
  setIfFloor(g, 22, 70, 'C');

  fillSpawnMarkers(g, 18, 25, 3, 9, 'T');

  /* Cover dense (urbain) */
  applyCovers(g, [
    [3, 58], [5, 62], [7, 68], [10, 74],
    [37, 56], [35, 62], [38, 70], [33, 74],
    [3, 18], [3, 38], [4, 48],
    [38, 14], [38, 34], [38, 48],
    [18, 10], [21, 16], [20, 28],
    [18, 54], [21, 50], [20, 40],
    [9, 60], [14, 64],
    [21, 66], [24, 72],
    [11, 32], [25, 38], [19, 58]
  ]);

  setIfFloor(g, 3, 60, 'B');
  setIfFloor(g, 37, 60, 'A');

  return gridToStringRows(g);
}
