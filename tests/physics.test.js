/**
 * Tests unitaires — server/utils/physics.js
 *
 * Couvre les fonctions pures de physique :
 *   - segmentRectCollision (cas normaux, projectile horizontal/vertical, bord)
 *   - circleCollision
 *   - aabbCollision
 *   - normalizeAngle
 *
 * Exécution :  node --test tests/physics.test.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { segmentRectCollision, circleCollision, aabbCollision, normalizeAngle } from '../server/utils/physics.js';

// ─── segmentRectCollision ─────────────────────────────────────────────────────

describe('segmentRectCollision', () => {

  const wall = { x: 100, y: 100, width: 200, height: 50 };

  it('détecte une collision directe (traversée de gauche à droite)', () => {
    assert.ok(segmentRectCollision(50, 125, 350, 125, wall));
  });

  it('ne détecte pas de collision quand le segment passe au-dessus', () => {
    assert.ok(!segmentRectCollision(50, 50, 350, 50, wall));
  });

  it('ne détecte pas de collision quand le segment passe en-dessous', () => {
    assert.ok(!segmentRectCollision(50, 200, 350, 200, wall));
  });

  it('détecte une collision avec un projectile horizontal (dy = 0)', () => {
    // Cas critique : division par zéro avec l'ancienne implémentation
    assert.ok(segmentRectCollision(50, 125, 350, 125, wall));
  });

  it('détecte une collision avec un projectile vertical (dx = 0)', () => {
    // Cas critique : division par zéro avec l'ancienne implémentation
    assert.ok(segmentRectCollision(150, 50, 150, 200, wall));
  });

  it('ne détecte pas de collision pour un segment vertical hors du mur', () => {
    assert.ok(!segmentRectCollision(50, 50, 50, 200, wall)); // x=50 < wall.x=100
  });

  it('détecte une collision pour un segment diagonal', () => {
    assert.ok(segmentRectCollision(50, 50, 250, 150, wall));
  });

  it('ne détecte pas de collision pour un segment diagonal qui rate', () => {
    assert.ok(!segmentRectCollision(50, 50, 90, 90, wall));
  });

  it('retourne true pour un point immobile à l\'intérieur du rectangle', () => {
    // Un projectile qui ne bouge pas mais part de l'intérieur du mur = collision
    assert.ok(segmentRectCollision(150, 125, 150, 125, wall));
  });
});

// ─── circleCollision ──────────────────────────────────────────────────────────
// Signature : circleCollision({x, y, radius}, {x, y, radius})

describe('circleCollision', () => {

  it('détecte une collision quand les cercles se chevauchent', () => {
    assert.ok(circleCollision({ x: 0, y: 0, radius: 10 }, { x: 5, y: 0, radius: 10 }));
  });

  it('détecte une collision exactement à la limite (r1 + r2 = distance)', () => {
    assert.ok(circleCollision({ x: 0, y: 0, radius: 5 }, { x: 10, y: 0, radius: 5 }));
  });

  it('ne détecte pas de collision quand les cercles sont séparés', () => {
    assert.ok(!circleCollision({ x: 0, y: 0, radius: 5 }, { x: 20, y: 0, radius: 5 }));
  });

  it('détecte une collision entre deux cercles au même point', () => {
    assert.ok(circleCollision({ x: 100, y: 100, radius: 10 }, { x: 100, y: 100, radius: 1 }));
  });
});

// ─── aabbCollision ────────────────────────────────────────────────────────────
// Signature : aabbCollision({x, y, width, height}, {x, y, width, height})

describe('aabbCollision', () => {

  it('détecte une collision entre deux AABB qui se chevauchent', () => {
    assert.ok(aabbCollision(
      { x: 0, y: 0, width: 50, height: 50 },
      { x: 25, y: 25, width: 50, height: 50 }
    ));
  });

  it('ne détecte pas de collision quand les AABB sont séparées', () => {
    assert.ok(!aabbCollision(
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 20, y: 20, width: 10, height: 10 }
    ));
  });

  it('ne détecte pas de collision pour des AABB qui se touchent au bord (strict)', () => {
    // Les AABB se touchent en x=10 mais ne se chevauchent pas (a.x + a.width > b.x → 10 > 10 = false)
    assert.ok(!aabbCollision(
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 10, y: 0, width: 10, height: 10 }
    ));
  });
});

// ─── normalizeAngle ───────────────────────────────────────────────────────────

describe('normalizeAngle', () => {

  it('retourne 0 pour un angle nul', () => {
    assert.equal(normalizeAngle(0), 0);
  });

  it('retourne π pour un angle négatif de -π', () => {
    assert.ok(Math.abs(normalizeAngle(-Math.PI) - Math.PI) < 1e-10);
  });

  it('normalise un angle > 2π', () => {
    const result = normalizeAngle(3 * Math.PI);
    assert.ok(result >= 0 && result < 2 * Math.PI, `got ${result}`);
  });

  it('normalise un angle très négatif', () => {
    const result = normalizeAngle(-10 * Math.PI);
    assert.ok(result >= 0 && result < 2 * Math.PI, `got ${result}`);
  });

  it('est idempotent : normaliser deux fois donne le même résultat', () => {
    const once = normalizeAngle(7.5);
    const twice = normalizeAngle(once);
    assert.ok(Math.abs(once - twice) < 1e-10);
  });

  it('préserve un angle déjà dans [0, 2π[', () => {
    const angle = Math.PI / 4;
    assert.equal(normalizeAngle(angle), angle);
  });
});
