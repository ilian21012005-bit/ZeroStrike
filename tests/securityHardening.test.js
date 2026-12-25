import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../server/domain/GameEngine.js';
import { PlayerService } from '../server/services/PlayerService.js';
import { TimeoutScheduler } from '../server/infra/TimeoutScheduler.js';
import { registerMobileController } from '../server/controllers/MobileController.js';
import { registerDisplayController } from '../server/controllers/DisplayController.js';
import {
  constantTimeStringEqual,
  securityHeadersMiddleware,
  parseTrustProxy,
  createMetricsAuthMiddleware,
  BASELINE_CSP
} from '../server/middleware/httpSecurity.js';
import {
  sanitizePlayerDisplayName,
  sanitizeCommentText,
  validateAvatarDataUrl
} from '../server/utils/sanitizePlayerName.js';
import { applyDisplayStateDelta } from '../client-display/utils/mergeDisplayStateDelta.js';
import * as LeaderboardService from '../server/database/LeaderboardService.js';

function createFakeNamespace() {
  const handlers = {};
  const sockets = new Map();
  return {
    sockets,
    on(ev, fn) {
      handlers[ev] = fn;
    },
    connect(id, address = '127.0.0.1') {
      const sockHandlers = {};
      const emitted = [];
      let disconnected = false;
      const socket = {
        id,
        data: {},
        handshake: { address, headers: {} },
        emitted,
        on(ev, fn) {
          sockHandlers[ev] = fn;
        },
        emit(ev, payload) {
          emitted.push({ ev, payload });
        },
        disconnect() {
          disconnected = true;
          sockets.delete(id);
        },
        trigger(ev, ...args) {
          if (sockHandlers[ev]) return sockHandlers[ev](...args);
        },
        get isDisconnected() {
          return disconnected;
        }
      };
      sockets.set(id, socket);
      handlers.connection?.(socket);
      return socket;
    }
  };
}

describe('ZeroStrike Security & Input Hardening', () => {
  it('onInputMove et PlayerService rejettent Infinity/-Infinity/NaN sans corrompre vx/vy/x/y', () => {
    const engine = new GameEngine({ now: () => 1000 });
    engine.init();
    engine.onPlayerJoin({ socketId: 's1', name: 'Alice', roomCode: engine.roomCode });
    engine.roundState = 'ACTION_PHASE';
    const p = engine.playerService.get('s1');
    const origX = p.x;
    const origY = p.y;

    for (const bad of [
      { angle: Infinity, force: 1 },
      { angle: -Infinity, force: 1 },
      { angle: NaN, force: 1 },
      { angle: 0.5, force: Infinity },
      { angle: 0.5, force: NaN },
      { angle: 'bad', force: 'bad' }
    ]) {
      engine.onInputMove('s1', bad);
      assert.ok(Number.isFinite(p.vx), `vx non fini pour ${JSON.stringify(bad)}`);
      assert.ok(Number.isFinite(p.vy), `vy non fini pour ${JSON.stringify(bad)}`);
      engine.playerService.updatePosition(p, 0.016, engine.walls);
      assert.ok(Number.isFinite(p.x), 'x doit rester fini');
      assert.ok(Number.isFinite(p.y), 'y doit rester fini');
    }

    // Appel direct PlayerService.updateInputMove avec Infinity
    const ps = new PlayerService();
    const p2 = ps.add('direct', 'Bob', 'ATT');
    ps.updateInputMove('direct', { angle: Infinity, force: Infinity });
    assert.ok(Number.isFinite(p2.vx));
    assert.ok(Number.isFinite(p2.vy));
    assert.ok(Number.isFinite(origX) && Number.isFinite(origY));
  });

  it('onShopBuy bloque les clés prototype (__proto__, toString, constructor) sans corrompre money', () => {
    const engine = new GameEngine({ now: () => 1000 });
    engine.init();
    engine.onPlayerJoin({ socketId: 's1', name: 'Alice', roomCode: engine.roomCode });
    engine.roundState = 'BUY_PHASE';
    const p = engine.playerService.get('s1');
    const initialMoney = p.money;

    for (const key of ['__proto__', 'toString', 'constructor', 'valueOf', 'hasOwnProperty']) {
      engine.onShopBuy('s1', { weaponId: key });
      assert.equal(p.money, initialMoney);
      assert.equal(p.currentWeapon, 'PISTOL');
    }
  });

  it('applyDisplayStateDelta ignore __proto__, constructor et prototype', () => {
    const prev = { roundState: 'ACTION_PHASE', players: [], scores: { ATT: 0, DEF: 0 } };
    const malicious = JSON.parse('{"_patch":true,"__proto__":{"polluted":true},"constructor":{"bad":1},"scores":{"ATT":1,"DEF":0}}');
    const merged = applyDisplayStateDelta(prev, malicious);
    assert.equal(({}).polluted, undefined);
    assert.equal(Object.hasOwn(merged, 'constructor'), false);
    assert.deepEqual(merged.scores, { ATT: 1, DEF: 0 });
  });

  it('double join_game sur le même socketId ne réinitialise pas PV/argent/arme en partie', () => {
    const engine = new GameEngine({ now: () => 1000 });
    engine.init();
    engine.onPlayerJoin({ socketId: 's1', name: 'Alice', roomCode: engine.roomCode });
    engine.roundState = 'ACTION_PHASE';
    const p = engine.playerService.get('s1');
    p.health = 25;
    p.money = 100;
    p.currentWeapon = 'RIFLE';

    engine.onPlayerJoin({ socketId: 's1', name: 'Hacker', roomCode: engine.roomCode });
    const after = engine.playerService.get('s1');
    assert.equal(after, p);
    assert.equal(after.health, 25);
    assert.equal(after.money, 100);
    assert.equal(after.currentWeapon, 'RIFLE');
    assert.equal(after.name, 'Alice');
  });

  it('onPlayerDisconnect annule respawn:<id> et borne le cache _sessions à 100 entrées', () => {
    let clock = 10_000;
    const engine = new GameEngine({ now: () => clock });
    engine.init();

    // Vérifier annulation du respawn sur déconnexion
    engine.onPlayerJoin({ socketId: 'p0', name: 'Runner', roomCode: engine.roomCode });
    const disconnectEffects = engine.onPlayerDisconnect('p0');
    assert.ok(
      disconnectEffects.some((e) => e.type === 'cancel_schedule' && e.key === 'respawn:p0'),
      'respawn:<socketId> doit être annulé à la déconnexion'
    );

    // Vérifier borne mémoire _sessions sur 150 cycles join/disconnect
    for (let i = 0; i < 150; i++) {
      clock += 10;
      const sid = `bot_${i}`;
      engine.onPlayerJoin({ socketId: sid, name: `Bot${i}`, roomCode: engine.roomCode });
      engine.onPlayerDisconnect(sid);
    }
    assert.ok(engine._sessions.size <= 100, `attendu <= 100 sessions, obtenu ${engine._sessions.size}`);
  });

  it('forceBackToLobby annule map_reveal_start_round et les timers respawn actifs', () => {
    const engine = new GameEngine({ now: () => 1000 });
    engine.init();
    engine.onPlayerJoin({ socketId: 'p1', name: 'A', roomCode: engine.roomCode });
    engine.onPlayerJoin({ socketId: 'p2', name: 'B', roomCode: engine.roomCode });
    engine.roundState = 'ACTION_PHASE';

    const effects = engine.forceBackToLobby('auto-reset', 'test');
    const cancelledKeys = effects.filter((e) => e.type === 'cancel_schedule').map((e) => e.key);
    assert.ok(cancelledKeys.includes('map_reveal_start_round'));
    assert.ok(cancelledKeys.includes('respawn:p1'));
    assert.ok(cancelledKeys.includes('respawn:p2'));
  });

  it('onDisplayDisconnect ne planifie pas display_grace si un autre display reste connecté', () => {
    const engine = new GameEngine({ now: () => 1000 });
    engine.init();
    engine.onDisplayConnect('d1');
    engine.onDisplayConnect('d2');

    const fxWithOther = engine.onDisplayDisconnect('d1', 1);
    assert.ok(!fxWithOther.some((e) => e.type === 'schedule' && e.key === 'display_grace'));

    engine.onDisplayConnect('d2');
    const fxLast = engine.onDisplayDisconnect('d2', 0);
    assert.ok(fxLast.some((e) => e.type === 'schedule' && e.key === 'display_grace'));
  });

  it('sanitisation noms, commentaires et validation stricte des avatars data URL', () => {
    assert.equal(sanitizePlayerDisplayName('Al\x00ice\n<script>'), 'Alicescript');
    assert.equal(sanitizeCommentText('<b>GG</b> "yo"\r\n\x07!'), 'bGG/b yo!');
    assert.equal(sanitizeCommentText('   '), '');

    const validPng = 'data:image/png;base64,iVBORw0KGgo=';
    assert.equal(validateAvatarDataUrl(validPng), validPng);
    assert.equal(validateAvatarDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
    assert.equal(validateAvatarDataUrl('javascript:alert(1)'), null);
    assert.equal(validateAvatarDataUrl('data:image/png;base64,abc") ; background:red'), null);
    assert.equal(validateAvatarDataUrl(`data:image/png;base64,${'A'.repeat(80_001)}`), null);
  });

  it('constantTimeStringEqual et securityHeadersMiddleware fonctionnent correctement', () => {
    assert.equal(constantTimeStringEqual('s3cr3t', 's3cr3t'), true);
    assert.equal(constantTimeStringEqual('s3cr3t', 'wrong'), false);
    assert.equal(constantTimeStringEqual('short', 'much-longer-secret'), false);
    assert.equal(constantTimeStringEqual('', ''), false);
    assert.equal(constantTimeStringEqual(null, 'secret'), false);

    const headers = {};
    let nextCalled = false;
    securityHeadersMiddleware(
      {},
      { setHeader(k, v) { headers[k] = v; } },
      () => { nextCalled = true; }
    );
    assert.equal(nextCalled, true);
    assert.equal(headers['X-Content-Type-Options'], 'nosniff');
    assert.equal(headers['X-Frame-Options'], 'SAMEORIGIN');
    assert.equal(headers['Referrer-Policy'], 'no-referrer');
    assert.equal(headers['Content-Security-Policy'], BASELINE_CSP);
    assert.ok(headers['Content-Security-Policy'].includes("script-src 'self'"));
    assert.ok(headers['Content-Security-Policy'].includes("object-src 'none'"));
  });

  it('parseTrustProxy respecte TRUST_PROXY=0 sans coercition vers 1', () => {
    assert.equal(parseTrustProxy('0'), 0);
    assert.equal(parseTrustProxy(0), 0);
    assert.equal(parseTrustProxy('false'), false);
    assert.equal(parseTrustProxy('true'), true);
    assert.equal(parseTrustProxy('2'), 2);
    assert.equal(parseTrustProxy(undefined), 1);
    assert.equal(parseTrustProxy(''), 1);
    assert.equal(parseTrustProxy('-3'), 1);
  });

  it('createMetricsAuthMiddleware exige le Bearer dès que METRICS_TOKEN est défini (hors production)', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      const mw = createMetricsAuthMiddleware(() => 'secret-metrics-token');
      let status = 200;
      let body = null;
      let nextCalled = false;
      const res = {
        status(code) {
          status = code;
          return { json(b) { body = b; } };
        }
      };

      mw({ headers: {} }, res, () => { nextCalled = true; });
      assert.equal(nextCalled, false);
      assert.equal(status, 401);
      assert.deepEqual(body, { error: 'unauthorized' });

      mw({ headers: { authorization: 'Bearer wrong' } }, res, () => { nextCalled = true; });
      assert.equal(nextCalled, false);

      mw({ headers: { authorization: 'Bearer secret-metrics-token' } }, res, () => { nextCalled = true; });
      assert.equal(nextCalled, true);

      // Si token vide : ouvert
      let openNext = false;
      createMetricsAuthMiddleware(() => '')({ headers: {} }, res, () => { openNext = true; });
      assert.equal(openNext, true);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('DisplayController verrouille display_login par IP même après reconnexion sur nouveau socket', () => {
    const prevPwd = process.env.DISPLAY_PASSWORD;
    process.env.DISPLAY_PASSWORD = 'correct-horse-battery';
    try {
      const ns = createFakeNamespace();
      const fakeApp = {
        engine: { roundState: 'LOBBY', displayHostId: null },
        dispatch() {}
      };
      registerDisplayController(ns, fakeApp);

      // 10 tentatives échouées réparties sur 10 sockets différents depuis la même IP
      for (let i = 0; i < 10; i++) {
        const s = ns.connect(`attacker_${i}`, '10.0.0.42');
        let ack = null;
        s.trigger('display_login', { password: `wrong_${i}` }, (r) => { ack = r; });
        if (i < 9) {
          assert.deepEqual(ack, { ok: false, error: 'invalid' });
        } else {
          assert.deepEqual(ack, { ok: false, error: 'locked' });
          assert.equal(s.isDisconnected, true);
        }
      }

      // 11e socket depuis la même IP : verrouillé immédiatement même avec le BON mot de passe
      const blocked = ns.connect('attacker_11', '10.0.0.42');
      let blockedAck = null;
      blocked.trigger('display_login', { password: 'correct-horse-battery' }, (r) => { blockedAck = r; });
      assert.deepEqual(blockedAck, { ok: false, error: 'locked' });
      assert.equal(blocked.isDisconnected, true);

      // Une autre IP légitime peut toujours se connecter
      const legit = ns.connect('legit_1', '10.0.0.99');
      let legitAck = null;
      legit.trigger('display_login', { password: 'correct-horse-battery' }, (r) => { legitAck = r; });
      assert.deepEqual(legitAck, { ok: true });
    } finally {
      if (prevPwd === undefined) delete process.env.DISPLAY_PASSWORD;
      else process.env.DISPLAY_PASSWORD = prevPwd;
    }
  });

  it('MobileController bloque payloads non-objets et throttle player_ready / ping / stop-flood', () => {
    const ns = createFakeNamespace();
    const dispatched = [];
    const fakeApp = {
      engine: { hostId: null },
      dispatch(action) {
        dispatched.push(action);
      }
    };
    registerMobileController(ns, fakeApp);
    const sock = ns.connect('m1');

    // Flood player_ready : 1 seul dispatch dans la fenêtre 250 ms
    sock.trigger('player_ready', { ready: true });
    sock.trigger('player_ready', { ready: false });
    sock.trigger('player_ready', { ready: true });
    assert.equal(dispatched.filter((a) => a.type === 'player_ready').length, 1);

    // Flood ping : 1 seul pong dans la fenêtre 500 ms
    sock.trigger('ping');
    sock.trigger('ping');
    assert.equal(sock.emitted.filter((e) => e.ev === 'pong').length, 1);

    // Payload input_move malformé (non-objet / NaN / Infinity) + stop flood
    sock.trigger('input_move', 'malformed-string');
    sock.trigger('input_move', { angle: Infinity, force: 1 });
    sock.trigger('input_move', { angle: 0, force: 0 }); // transition moving -> stop : passe
    sock.trigger('input_move', { angle: 0, force: 0 }); // redondant < 50ms : ignoré
    const moves = dispatched.filter((a) => a.type === 'input_move');
    assert.equal(moves.length, 2);
    assert.equal(moves[0].payload.data.angle, 0);
    assert.equal(moves[0].payload.data.force, 1);
    assert.equal(moves[1].payload.data.force, 0);
  });

  it('DisplayController exige displayHost sur update_settings et borne limit sur get_leaderboard', () => {
    const ns = createFakeNamespace();
    const dispatched = [];
    const lbCalls = [];
    const fakeApp = {
      engine: { roundState: 'LOBBY', displayHostId: null },
      leaderboardPort: {
        getLeaderboard(limit, orderBy) {
          lbCalls.push({ limit, orderBy });
          return [];
        }
      },
      dispatch(action) {
        dispatched.push(action);
        if (action.type === 'display_connect' && !this.engine.displayHostId) {
          this.engine.displayHostId = action.payload.socketId;
        }
      }
    };
    registerDisplayController(ns, fakeApp);
    const hostSock = ns.connect('d_host');
    const guestSock = ns.connect('d_guest');

    guestSock.trigger('update_settings', { roundsToWin: 10 });
    assert.equal(dispatched.filter((a) => a.type === 'update_settings').length, 0);

    hostSock.trigger('update_settings', { roundsToWin: 5 });
    assert.equal(dispatched.filter((a) => a.type === 'update_settings').length, 1);

    let lbRes = null;
    hostSock.trigger('get_leaderboard', { limit: -999, orderBy: 'DROP TABLE' }, (r) => { lbRes = r; });
    assert.deepEqual(lbRes, { leaderboard: [] });
    assert.equal(lbCalls[0].limit, 1);
    assert.equal(lbCalls[0].orderBy, 'kills');
  });

  it('TimeoutScheduler.cancelAll et cancelByPrefix nettoient les timers sans fuite', () => {
    const sched = new TimeoutScheduler();
    sched.schedule('respawn:p1', 60_000, () => {});
    sched.schedule('respawn:p2', 60_000, () => {});
    sched.schedule('countdown', 60_000, () => {});

    sched.cancelByPrefix('respawn:');
    assert.equal(sched.handles.size, 1);
    assert.equal(sched.handles.has('countdown'), true);

    sched.cancelAll();
    assert.equal(sched.handles.size, 0);
  });

  it('LeaderboardService.getLeaderboard borne les limites négatives ou NaN', async () => {
    await LeaderboardService.init();
    const rowsNeg = LeaderboardService.getLeaderboard(-5, 'kills');
    const rowsNaN = LeaderboardService.getLeaderboard('abc', 'bad_col');
    assert.ok(Array.isArray(rowsNeg));
    assert.ok(Array.isArray(rowsNaN));
  });
});
