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

const R = 45;
const C = 80;

function carve(g, r0, r1, c0, c1) {
  for (let r = Math.max(0, r0); r <= Math.min(R - 1, r1); r++)
    for (let c = Math.max(0, c0); c <= Math.min(C - 1, c1); c++)
      g[r][c] = '.';
}

function addWall(g, r0, r1, c0, c1) {
  for (let r = Math.max(0, r0); r <= Math.min(R - 1, r1); r++)
    for (let c = Math.max(0, c0); c <= Math.min(C - 1, c1); c++)
      g[r][c] = 'X';
}

/**
 * @returns {string[]}
 */
export function buildDustStrikeGrid() {
  // ─── Départ : TOUT est mur ──────────────────────────────────────
  const g = Array.from({ length: R }, () => Array(C).fill('X'));

  // ════════════════════════════════════════════════════════════════
  //  T SIDE (gauche) — strip vertical + spawn
  // ════════════════════════════════════════════════════════════════

  // Strip vertical T : relie B tunnel (haut) à Long A (bas)
  carve(g, 2, 40, 2, 5);

  // T spawn — boîte légèrement plus large que le strip
  carve(g, 17, 23, 2, 13);

  // ════════════════════════════════════════════════════════════════
  //  B TUNNEL — couloir horizontal haut (3 rows = compact)
  // ════════════════════════════════════════════════════════════════

  carve(g, 2, 4, 2, 58);

  // ════════════════════════════════════════════════════════════════
  //  B SITE (haut-droite) — boîte fermée, 2 entrées
  //    Entrée 1 : depuis B tunnel (haut-gauche du site)
  //    Entrée 2 : depuis Short/Cat (gauche-bas du site)
  // ════════════════════════════════════════════════════════════════

  carve(g, 2, 16, 56, 77);

  // ════════════════════════════════════════════════════════════════
  //  SHORT / CAT — couloir vertical (B tunnel → CT/mid)
  // ════════════════════════════════════════════════════════════════

  carve(g, 4, 18, 57, 66);

  // ════════════════════════════════════════════════════════════════
  //  CT SPAWN — droite centre (entre B site et A site)
  // ════════════════════════════════════════════════════════════════

  carve(g, 15, 29, 64, 77);

  // ════════════════════════════════════════════════════════════════
  //  MID — 7 rows centraux
  //  Subdivision :
  //    cols  8-33 : T-side mid (approche depuis T)
  //    cols 34-38 : Bâtiment mid (mur vertical + portes)
  //    cols 39-64 : CT-side mid (approche CT, short entrée)
  // ════════════════════════════════════════════════════════════════

  carve(g, 17, 23, 8, 64);

  // ── Bâtiment mid (obstacle vertical, force le passage par portes)
  addWall(g, 17, 23, 34, 38);

  carve(g, 17, 18, 34, 38);   // Porte haute (2 rows)
  carve(g, 22, 23, 34, 38);   // Porte basse (2 rows)
  carve(g, 20, 20, 34, 38);   // Window / sightline (1 row)

  // ════════════════════════════════════════════════════════════════
  //  LONG A — couloir horizontal bas (5 rows = plus large que B)
  // ════════════════════════════════════════════════════════════════

  carve(g, 36, 40, 2, 58);

  // ════════════════════════════════════════════════════════════════
  //  A SITE (bas-droite) — boîte fermée, 2 entrées
  //    Entrée 1 : depuis Long A (bas-gauche du site)
  //    Entrée 2 : depuis CT (haut du site)
  // ════════════════════════════════════════════════════════════════

  carve(g, 29, 40, 56, 77);

  // ════════════════════════════════════════════════════════════════
  //  BORDURE EXTÉRIEURE
  // ════════════════════════════════════════════════════════════════

  addWall(g, 0, 0, 0, C - 1);
  addWall(g, R - 1, R - 1, 0, C - 1);
  addWall(g, 1, R - 2, 0, 1);
  addWall(g, 1, R - 2, C - 2, C - 1);

  // ════════════════════════════════════════════════════════════════
  //  SPAWNS & SITES
  // ════════════════════════════════════════════════════════════════

  g[3][62]  = 'B';
  g[37][62] = 'A';

  g[21][70] = 'C';
  g[21][71] = 'C';

  // T markers (centre boîte T spawn)
  for (let r = 18; r <= 22; r++) {
    for (let c = 4; c <= 9; c++) {
      if (g[r][c] === '.') g[r][c] = 'T';
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  COVER BOXES
  // ════════════════════════════════════════════════════════════════

  const covers = [
    // B site
    [4, 59],  [7, 63],  [9, 73],
    // A site
    [37, 59], [32, 63], [38, 73],
    // B tunnel
    [3, 20],  [3, 42],
    // Long A
    [38, 18], [38, 42],
    // Mid gauche (T-side)
    [18, 14], [21, 22],
    // Mid droit (CT-side)
    [18, 52], [21, 47],
    // Short
    [10, 61],
    // CT area
    [21, 68],
  ];

  for (const [r, c] of covers) {
    if (r >= 0 && r < R && c >= 0 && c < C && g[r][c] === '.') {
      g[r][c] = 'O';
    }
  }

  // Réassurer les markers
  g[3][62]  = 'B';
  g[37][62] = 'A';

  return g.map((row) => row.join(''));
}
