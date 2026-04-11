/**
 * Application layer: orchestre le moteur (domaine) + exécute les effets via les ports.
 * Le reste du code (controllers) parle à GameApp (ou à une façade fine).
 */
 
import { GameEngine } from '../domain/GameEngine.js';
 
/**
 * @param {{
 *  socketPort: import('../domain/ports.js').SocketPort,
 *  leaderboardPort: import('../domain/ports.js').LeaderboardPort,
 *  schedulerPort: import('../domain/ports.js').SchedulerPort,
 *  now?: () => number
 * }} deps
 */
export class GameApp {
  constructor({ socketPort, leaderboardPort, schedulerPort, now = () => Date.now() }) {
    this.socketPort = socketPort;
    this.leaderboardPort = leaderboardPort;
    this.schedulerPort = schedulerPort;
    this.now = now;
 
    this.engine = new GameEngine({ now });
    this.engine.emitDisplay = (event, payload) => {
      this.socketPort.emitNamespace('display', event, payload);
    };
  }
 
  init() {
    return this._applyEffects(this.engine.init());
  }
 
  /**
   * Dispatch d'une action "domaine" (join, input, tick...).
   * @param {{ type: string, payload?: any }} action
   */
  dispatch(action) {
    return this._applyEffects(this.engine.dispatch(action));
  }
 
  tick(dtSec) {
    return this._applyEffects(this.engine.tick(dtSec));
  }
 
  broadcastIfDirty() {
    if (!this.engine._stateDirty) return;
    this.broadcastState();
  }
 
  broadcastState() {
    this.engine._stateDirty = false;
    const fullState = this.engine.buildState();
    const counts = this.socketPort.getSocketCounts();
    if (counts.display > 0) {
      this.socketPort.emitNamespace('display', 'state_update', fullState);
    }
    if (fullState.roundState === 'LOBBY') {
      const lobbyPayload = {
        roundState: fullState.roundState,
        voteCounts: fullState.voteCounts,
        maps: fullState.maps,
        hostId: this.engine.hostId,
        settings: fullState.settings,
        roomCode: this.engine.roomCode,
        lockedHeroes: this.engine.lockedHeroes,
        playerCount: this.engine.playerService.getAll().length
      };
      this.socketPort.emitNamespace('mobile', 'lobby_state', lobbyPayload);
    }
  }
 
  /**
   * Exécute les effets déclaratifs renvoyés par le domaine.
   * @param {import('../domain/effects.js').DomainEffect[]} effects
   */
  _applyEffects(effects) {
    if (!effects || !effects.length) return;
    for (const eff of effects) {
      switch (eff.type) {
        case 'emit_namespace':
          this.socketPort.emitNamespace(eff.ns, eff.event, eff.payload);
          break;
        case 'emit_socket':
          this.socketPort.emitSocket(eff.ns, eff.socketId, eff.event, eff.payload);
          break;
        case 'stats': {
          const lb = this.leaderboardPort;
          const [a0, a1] = eff.args || [];
          if (eff.op === 'recordKill') lb.recordKill(a0, a1);
          else if (eff.op === 'addPlant') lb.addPlant(a0);
          else if (eff.op === 'addDefuse') lb.addDefuse(a0);
          else if (eff.op === 'recordRoundResult') lb.recordRoundResult(eff.args?.[0], eff.args?.[1]);
          break;
        }
        case 'schedule':
          this.schedulerPort.schedule(eff.key, eff.delayMs, () => {
            this.dispatch(eff.action);
          });
          break;
        case 'cancel_schedule':
          this.schedulerPort.cancel(eff.key);
          break;
        case 'log':
          // logs structurés restent côté infra; ici fallback simple
          if (eff.level === 'error') console.error(eff.msg, eff.data || {});
          else if (eff.level === 'warn') console.warn(eff.msg, eff.data || {});
          else console.log(eff.msg, eff.data || {});
          break;
        default:
          break;
      }
    }
  }
}
