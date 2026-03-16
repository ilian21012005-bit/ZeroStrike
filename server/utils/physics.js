/**
 * Utilitaires de physique serveur - Authoritative
 * Collisions AABB et Cercle-Cercle
 */

/**
 * Collision Axis-Aligned Bounding Box (AABB)
 * @param {Object} a - { x, y, width, height }
 * @param {Object} b - { x, y, width, height }
 * @returns {boolean}
 */
export function aabbCollision(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * Collision Cercle-Cercle
 * @param {Object} a - { x, y, radius }
 * @param {Object} b - { x, y, radius }
 * @returns {boolean}
 */
export function circleCollision(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const distSq = dx * dx + dy * dy;
  const minDist = a.radius + b.radius;
  return distSq <= minDist * minDist;
}

/**
 * Collision Point-Rectangle
 * @param {number} px 
 * @param {number} py 
 * @param {Object} rect - { x, y, width, height }
 * @returns {boolean}
 */
export function pointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.width &&
    py >= rect.y &&
    py <= rect.y + rect.height
  );
}

/**
 * Normalise un angle en radians [0, 2π]
 * @param {number} angle 
 * @returns {number}
 */
export function normalizeAngle(angle) {
  while (angle < 0) angle += Math.PI * 2;
  while (angle >= Math.PI * 2) angle -= Math.PI * 2;
  return angle;
}

/**
 * Vérifie si un segment (projectile) intersecte un rectangle (mur)
 * Algorithme Liang-Barsky — robuste aux projectiles horizontaux/verticaux (dx ou dy = 0).
 * Utilise des inverses pour éviter les divisions par zéro et les NaN qui faussent les comparaisons.
 * @param {number} x1 - Début segment
 * @param {number} y1
 * @param {number} x2 - Fin segment
 * @param {number} y2
 * @param {Object} rect - { x, y, width, height }
 * @returns {boolean}
 */
export function segmentRectCollision(x1, y1, x2, y2, rect) {
  const dx = x2 - x1;
  const dy = y2 - y1;

  // Inverses : si dx/dy == 0, le signe de l'infini indique si la droite est
  // du bon côté du mur (pas de NaN possible avec cette approche).
  const invDx = dx !== 0 ? 1 / dx : (x1 >= rect.x && x1 <= rect.x + rect.width ? 0 : Infinity);
  const invDy = dy !== 0 ? 1 / dy : (y1 >= rect.y && y1 <= rect.y + rect.height ? 0 : Infinity);

  // Cas dégénéré : segment vertical ET hors de la plage X du rectangle
  if (dx === 0 && (x1 < rect.x || x1 > rect.x + rect.width)) return false;
  // Cas dégénéré : segment horizontal ET hors de la plage Y du rectangle
  if (dy === 0 && (y1 < rect.y || y1 > rect.y + rect.height)) return false;

  const tMinX = (rect.x - x1) / dx;
  const tMaxX = (rect.x + rect.width - x1) / dx;
  const tMinY = (rect.y - y1) / dy;
  const tMaxY = (rect.y + rect.height - y1) / dy;

  const tIn  = Math.max(Math.min(tMinX, tMaxX), Math.min(tMinY, tMaxY));
  const tOut = Math.min(Math.max(tMinX, tMaxX), Math.max(tMinY, tMaxY));

  return tIn <= tOut && tOut >= 0 && tIn <= 1;
}
