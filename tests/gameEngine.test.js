/**
 * Tests unitaires — server/domain/GameEngine.js (domaine pur)
 *
 * Objectif: valider la séparation domaine/I-O (pas besoin de Socket.io/DB).
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../server/domain/GameEngine.js';
import { RoundState } from '../server/state/RoundStateMachine.js';
 
describe('GameEngine.updateSettings', () => {
  let engine;
  beforeEach(() => {
    engine = new GameEngine({ now: () => Date.now() });
    engine.init();
    engine.roundState = RoundState.LOBBY;
  });
 
  it('accepte roundsToWin dans [1, 15]', () => {
    engine.updateSettings({ roundsToWin: 5 });
    assert.equal(engine.settings.roundsToWin, 5);
  });
 
  it('rejette roundsToWin hors limites', () => {
    const before = engine.settings.roundsToWin;
    engine.updateSettings({ roundsToWin: 999 });
    assert.equal(engine.settings.roundsToWin, before);
  });
});
 
describe('GameEngine.onPlayerJoin — code partie', () => {
  let engine;
  beforeEach(() => {
    engine = new GameEngine({ now: () => Date.now() });
    engine.init();
    engine.roundState = RoundState.LOBBY;
    engine.roomCode = 'ABCDE';
  });
 
  it('refuse un premier join sans code (effet ui_update)', () => {
    const eff = engine.onPlayerJoin({ socketId: 'mob1', name: 'T', team: 'DEF' });
    assert.ok(eff.some(e => e.type === 'emit_socket' && e.event === 'ui_update'));
    assert.equal(engine.playerService.getAll().length, 0);
  });
 
  it('accepte le code correct (casse ignorée)', () => {
    const eff = engine.onPlayerJoin({ socketId: 'mob1', name: 'T', team: 'DEF', roomCode: 'abcde' });
    assert.ok(!eff.some(e => e.type === 'emit_socket' && e.event === 'ui_update' && e.payload?.error));
    assert.equal(engine.playerService.getAll().length, 1);
  });
});
 
