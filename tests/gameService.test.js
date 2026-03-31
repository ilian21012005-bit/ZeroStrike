/**
 * Tests unitaires — server/services/GameService.js
 *
 * Couvre :
 *   - updateSettings : validation des bornes, rejet hors limites
 *   - _tickBuyPhase, _tickRoundEnd : transitions de phase
 *
 * Exécution : node --test tests/gameService.test.js
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GameService } from '../server/services/GameService.js';
import { RoundState } from '../server/state/RoundStateMachine.js';

function createMockNamespaces() {
  return {
    emit: () => {},
    sockets: { get: () => null }
  };
}

describe('GameService.updateSettings', () => {
  let gameService;

  beforeEach(() => {
    const displayNs = createMockNamespaces();
    const mobileNs = createMockNamespaces();
    gameService = new GameService(displayNs, mobileNs);
    gameService.init();
    gameService.roundState = RoundState.LOBBY;
  });

  it('accepte roundsToWin dans [1, 15]', () => {
    gameService.updateSettings({ roundsToWin: 5 });
    assert.equal(gameService.settings.roundsToWin, 5);
  });

  it('rejette roundsToWin hors limites', () => {
    const before = gameService.settings.roundsToWin;
    gameService.updateSettings({ roundsToWin: 999 });
    assert.equal(gameService.settings.roundsToWin, before);
  });

  it('rejette roundsToWin = 0', () => {
    gameService.updateSettings({ roundsToWin: 1 });
    gameService.updateSettings({ roundsToWin: 0 });
    assert.equal(gameService.settings.roundsToWin, 1);
  });

  it('accepte roundDuration dans [30, 300]', () => {
    gameService.updateSettings({ roundDuration: 120 });
    assert.equal(gameService.settings.roundDuration, 120);
  });

  it('rejette roundDuration hors limites', () => {
    gameService.updateSettings({ roundDuration: 120 });
    gameService.updateSettings({ roundDuration: 500 });
    assert.equal(gameService.settings.roundDuration, 120);
  });

  it('accepte bombTimer dans [10, 90]', () => {
    gameService.updateSettings({ bombTimer: 45 });
    assert.equal(gameService.settings.bombTimer, 45);
  });

  it('accepte enablePowerUps boolean', () => {
    gameService.updateSettings({ enablePowerUps: false });
    assert.equal(gameService.settings.enablePowerUps, false);
  });

  it('accepte mode SND et DM', () => {
    gameService.updateSettings({ mode: 'DM' });
    assert.equal(gameService.settings.mode, 'DM');
    gameService.updateSettings({ mode: 'SND' });
    assert.equal(gameService.settings.mode, 'SND');
  });

  it('accepte dmKillLimit dans [0, 200]', () => {
    gameService.updateSettings({ dmKillLimit: 50 });
    assert.equal(gameService.settings.dmKillLimit, 50);
    gameService.updateSettings({ dmKillLimit: 0 });
    assert.equal(gameService.settings.dmKillLimit, 0);
  });

  it('rejette dmKillLimit hors limites', () => {
    gameService.updateSettings({ dmKillLimit: 30 });
    gameService.updateSettings({ dmKillLimit: 999 });
    assert.equal(gameService.settings.dmKillLimit, 30);
  });

  it('rejette mode invalide', () => {
    gameService.updateSettings({ mode: 'SND' });
    gameService.updateSettings({ mode: 'INVALID' });
    assert.equal(gameService.settings.mode, 'SND');
  });

  it('rejette les mises à jour hors LOBBY', () => {
    gameService.roundState = RoundState.BUY_PHASE;
    gameService.updateSettings({ roundsToWin: 10 });
    assert.notEqual(gameService.settings.roundsToWin, 10);
  });

  it('ignore data null ou non-object', () => {
    const before = gameService.settings.roundsToWin;
    gameService.updateSettings(null);
    gameService.updateSettings(42);
    gameService.updateSettings('string');
    assert.equal(gameService.settings.roundsToWin, before);
  });

  it('applique le preset COMPETE (bundle)', () => {
    gameService.updateSettings({ gamePreset: 'COMPETE' });
    assert.equal(gameService.settings.gamePreset, 'COMPETE');
    assert.equal(gameService.settings.roundsToWin, 5);
    assert.equal(gameService.settings.startingMoney, 800);
    assert.equal(gameService.settings.enablePowerUps, false);
  });

  it('ignore gamePreset inconnu', () => {
    gameService.updateSettings({ gamePreset: 'COMPETE' });
    gameService.updateSettings({ gamePreset: 'INVALID' });
    assert.equal(gameService.settings.gamePreset, 'COMPETE');
  });

  it('CUSTOM ne réécrit pas les champs numériques', () => {
    gameService.updateSettings({ gamePreset: 'FUN' });
    gameService.updateSettings({ roundsToWin: 7 });
    gameService.updateSettings({ gamePreset: 'CUSTOM' });
    assert.equal(gameService.settings.gamePreset, 'CUSTOM');
    assert.equal(gameService.settings.roundsToWin, 7);
  });
});

describe('GameService._tickBuyPhase', () => {
  let gameService;

  beforeEach(() => {
    const displayNs = createMockNamespaces();
    const mobileNs = createMockNamespaces();
    gameService = new GameService(displayNs, mobileNs);
    gameService.init();
    gameService.roundState = RoundState.BUY_PHASE;
    gameService.phaseTime = 2;
  });

  it('décrémente phaseTime', () => {
    gameService._tickBuyPhase(0.5);
    assert.equal(gameService.phaseTime, 1.5);
  });

  it('passe en ACTION_PHASE quand phaseTime <= 0', () => {
    gameService.phaseTime = 0.1;
    gameService._tickBuyPhase(0.2);
    assert.equal(gameService.roundState, RoundState.ACTION_PHASE);
  });
});

describe('GameService._tickRoundEnd', () => {
  let gameService;

  beforeEach(() => {
    const displayNs = createMockNamespaces();
    const mobileNs = createMockNamespaces();
    gameService = new GameService(displayNs, mobileNs);
    gameService.init();
    gameService.roundState = RoundState.ROUND_END;
    gameService.phaseTime = 3;
  });

  it('décrémente phaseTime', () => {
    gameService._tickRoundEnd(1);
    assert.equal(gameService.phaseTime, 2);
  });

  it('appelle startRound quand phaseTime <= 0', () => {
    let startRoundCalled = false;
    gameService.startRound = () => { startRoundCalled = true; };
    gameService.phaseTime = 0.05;
    gameService._tickRoundEnd(0.1);
    assert.ok(startRoundCalled);
  });
});
