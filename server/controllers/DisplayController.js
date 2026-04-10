/**
 * Contrôleur : namespace Socket.io /display
 * Connexion, start_game, disconnect → délègue au GameService
 */
import { registerSocketMetricsHandler } from '../utils/observability.js';

/**
 * Hôte projecteur : soit le socket enregistré s'il est encore connecté,
 * sinon promotion du socket courant (onglet hôte fermé → autre onglet peut lancer).
 */
function ensureDisplayHost(displayNamespace, gameApp, socket) {
  const hid = gameApp.engine.displayHostId;
  if (hid != null && displayNamespace.sockets.has(hid) && hid !== socket.id) {
    return false;
  }
  gameApp.engine.displayHostId = socket.id;
  return true;
}

export function registerDisplayController(displayNamespace, gameApp) {
  displayNamespace.on('connection', (socket) => {
    console.log('[Display] Client connecté:', socket.id);
    registerSocketMetricsHandler(socket, 'display');
    gameApp.dispatch({ type: 'display_connect', payload: { socketId: socket.id } });
    // map_data est envoyé dans onDisplayConnect

    socket.on('start_game', () => {
      if (!ensureDisplayHost(displayNamespace, gameApp, socket)) return;
      if (gameApp.engine.roundState === 'LOBBY') gameApp.dispatch({ type: 'start_game' });
    });

    socket.on('vote_map', (data) => {
      const mapId = data?.mapId;
      if (mapId && gameApp.engine.roundState === 'LOBBY') {
        gameApp.dispatch({ type: 'vote_map', payload: { socketId: socket.id, mapId } });
      }
    });

    // Paramètres de partie : tout onglet /display en LOBBY (évite l’onglet « muet » si plusieurs fenêtres)
    socket.on('update_settings', (data) => {
      if (gameApp.engine.roundState !== 'LOBBY') return;
      gameApp.dispatch({ type: 'update_settings', payload: { data } });
    });

    socket.on('force_lobby', (cb) => {
      if (!ensureDisplayHost(displayNamespace, gameApp, socket)) {
        if (typeof cb === 'function') cb({ ok: false, error: 'not_display_host' });
        return;
      }
      gameApp.dispatch({ type: 'force_lobby', payload: { requesterId: socket.id } });
      if (typeof cb === 'function') cb({ ok: true });
    });
 
    // Exclusion joueur (host display uniquement)
    socket.on('kick_player', (data, cb) => {
      if (!ensureDisplayHost(displayNamespace, gameApp, socket)) {
        if (typeof cb === 'function') cb({ ok: false, error: 'not_display_host' });
        return;
      }
      const playerId = data?.playerId;
      if (!playerId || typeof playerId !== 'string') {
        if (typeof cb === 'function') cb({ ok: false, error: 'invalid_player' });
        return;
      }
      gameApp.dispatch({ type: 'kick_player', payload: { playerId, by: socket.id } });
      if (typeof cb === 'function') cb({ ok: true });
    });

    socket.on('get_leaderboard', (data, cb) => {
      try {
        const limit = Math.min(parseInt(data?.limit, 10) || 50, 100);
        const orderBy = data?.orderBy || 'kills';
        const leaderboard = gameApp.leaderboardPort.getLeaderboard(limit, orderBy);
        if (typeof cb === 'function') cb({ leaderboard });
        else socket.emit('leaderboard', { leaderboard });
      } catch (err) {
        if (typeof cb === 'function') cb({ error: 'Erreur classement' });
      }
    });

    socket.on('disconnect', () => {
      console.log('[Display] Client déconnecté:', socket.id);
      gameApp.dispatch({ type: 'display_disconnect', payload: { socketId: socket.id } });
    });
  });
}
