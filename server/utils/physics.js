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
 * Algorithme Liang-Barsky simplifié
 * @param {number} x1 - Début segment
 * @param {number} y1 
 * @param {number} x2 - Fin segment
 * @param {number} y2 
 * @param {Object} rect - { x, y, width, height }
 * @returns {boolean}
 */
export function segmentRectCollision(x1, y1, x2, y2, rect) {
  const minX = rect.x;
  const maxX = rect.x + rect.width;
  const minY = rect.y;
  const maxY = rect.y + rect.height;

  const dx = x2 - x1;
  const dy = y2 - y1;

  const tMinX = (minX - x1) / dx;
  const tMaxX = (maxX - x1) / dx;
  const tMinY = (minY - y1) / dy;
  const tMaxY = (maxY - y1) / dy;

  const tInX = Math.min(tMinX, tMaxX);
  const tOutX = Math.max(tMinX, tMaxX);
  const tInY = Math.min(tMinY, tMaxY);
  const tOutY = Math.max(tMinY, tMaxY);

  const tIn = Math.max(tInX, tInY);
  const tOut = Math.min(tOutX, tOutY);

  return tIn <= tOut && tIn >= 0 && tIn <= 1;
}
