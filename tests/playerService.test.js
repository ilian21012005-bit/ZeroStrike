/**
 * Tests — server/services/PlayerService.js
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PlayerService } from '../server/services/PlayerService.js';

describe('PlayerService.updateInputMove', () => {
  let svc;

  beforeEach(() => {
    svc = new PlayerService();
    svc.add('p1', 'Test', 'ATT');
  });

  it('met à jour vx/vy selon angle et force', () => {
    const p = svc.get('p1');
    p.speed = 200;
    svc.updateInputMove('p1', { angle: 0, force: 1 });
    assert.equal(p.vx, 200);
    assert.ok(Math.abs(p.vy) < 0.001);
  });

  it('ignore si joueur mort', () => {
    const p = svc.get('p1');
    p.isDead = true;
    svc.updateInputMove('p1', { angle: 1, force: 1 });
    assert.equal(p.vx, 0);
    assert.equal(p.vy, 0);
  });

  it('ignore socket inconnu', () => {
    svc.updateInputMove('nope', { angle: 0, force: 1 });
    assert.equal(svc.get('p1').vx, 0);
  });
});

describe('PlayerService.updatePosition', () => {
  it('ne bouge pas si vx=vy=0', () => {
    const svc = new PlayerService();
    svc.add('p1', 'T', 'DEF');
    const p = svc.get('p1');
    const x0 = p.x;
    svc.updatePosition(p, 0.016, []);
    assert.equal(p.x, x0);
  });
});
