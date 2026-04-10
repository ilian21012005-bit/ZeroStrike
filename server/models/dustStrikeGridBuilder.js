/**
 * Dust Strike — layout Dust II HORIZONTAL compact.
 * Grille 80×45 → cellules 24×24 px (1920×1080).
 *
 * Orientation : gauche = T spawn | droite = CT + sites.
 *
 * Répartition verticale (compacte, murs épais) :
 *   rows 0-1  : bordure
 *   rows 2-4  : B TUNNEL (3 rows — couloir étroit)
 *   rows 5-16 : MUR ÉPAIS (12 rows, Short/Cat à l'intérieur)
 *   rows 17-23: MID (7 rows — avec bâtiment + 2 portes)
 *   rows 24-35: MUR ÉPAIS (12 rows)
 *   rows 36-40: LONG A (5 rows — légèrement plus large)
 *   rows 41-44: bordure + buffer
 *
 * Sens lecture : T (gauche) → B site / A site / CT (droite).
 * Légende : X mur, . sol, O cover, B/A sites, C/T spawns.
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
export function buildDustStrikeGrid() {
  const g = createSolidGrid(R, C);

  carve(g, 2, 40, 2, 5);
  carve(g, 17, 23, 2, 13);

  carve(g, 2, 4, 2, 58);

  carve(g, 2, 16, 56, 77);

  carve(g, 4, 18, 57, 66);

  carve(g, 15, 29, 64, 77);

  carve(g, 17, 23, 8, 64);

  addWall(g, 17, 23, 34, 38);

  carve(g, 17, 18, 34, 38);
  carve(g, 22, 23, 34, 38);
  carve(g, 20, 20, 34, 38);

  carve(g, 36, 40, 2, 58);

  carve(g, 29, 40, 56, 77);

  addOuterBorder(g);

  setIfFloor(g, 3, 62, 'B');
  setIfFloor(g, 37, 62, 'A');

  setIfFloor(g, 21, 70, 'C');
  setIfFloor(g, 21, 71, 'C');

  fillSpawnMarkers(g, 18, 22, 4, 9, 'T');

  applyCovers(g, [
    [4, 59], [7, 63], [9, 73],
    [37, 59], [32, 63], [38, 73],
    [3, 20], [3, 42],
    [38, 18], [38, 42],
    [18, 14], [21, 22],
    [18, 52], [21, 47],
    [10, 61],
    [21, 68]
  ]);

  setIfFloor(g, 3, 62, 'B');
  setIfFloor(g, 37, 62, 'A');

  return gridToStringRows(g);
}
