/**
 * Contrôleur : namespace Socket.io /display
 * Connexion, start_game, disconnect → délègue au GameService
 */
import { registerSocketMetricsHandler } from '../utils/observability.js';

/**
 * Hôte projecteur : soit le socket enregistré s'il est encore connecté,
 * sinon promotion du socket courant (onglet hôte fermé → autre onglet peut lancer).
 */
function ensureDisplayHost(displayNamespace, gameService, socket) {
  const hid = gameService.displayHostId;
  if (hid != null && displayNamespace.sockets.has(hid) && hid !== socket.id) {
    return false;
  }
  gameService.displayHostId = socket.id;
  return true;
}

export function registerDisplayController(displayNamespace, gameService) {
  displayNamespace.on('connection', (socket) => {
    console.log('[Display] Client connecté:', socket.id);
    registerSocketMetricsHandler(socket, 'display');
    gameService.onDisplayConnect(socket);
    // map_data est envoyé dans onDisplayConnect

    socket.on('start_game', () => {
      if (!ensureDisplayHost(displayNamespace, gameService, socket)) return;
      if (gameService.roundState === 'LOBBY') gameService.startGameWithVote();
    });

    socket.on('vote_map', (data) => {
      const mapId = data?.mapId;
      if (mapId && gameService.roundState === 'LOBBY') {
        gameService.onVoteMap(socket.id, mapId);
      }
    });

    // Paramètres de partie : uniquement le premier display connecté (hôte projecteur)
    socket.on('update_settings', (data) => {
      if (!ensureDisplayHost(displayNamespace, gameService, socket)) return;
      gameService.updateSettings(data);
    });

    socket.on('force_lobby', (cb) => {
      if (!ensureDisplayHost(displayNamespace, gameService, socket)) {
        if (typeof cb === 'function') cb({ ok: false, error: 'not_display_host' });
        return;
      }
      gameService.forceBackToLobby(socket.id);
      if (typeof cb === 'function') cb({ ok: true });
    });

    socket.on('get_leaderboard', (data, cb) => {
      try {
        const limit = Math.min(parseInt(data?.limit, 10) || 50, 100);
        const orderBy = data?.orderBy || 'kills';
        const leaderboard = gameService.stats.getLeaderboard(limit, orderBy);
        if (typeof cb === 'function') cb({ leaderboard });
        else socket.emit('leaderboard', { leaderboard });
      } catch (err) {
        if (typeof cb === 'function') cb({ error: 'Erreur classement' });
      }
    });

    socket.on('disconnect', () => {
      console.log('[Display] Client déconnecté:', socket.id);
      gameService.onDisplayDisconnect(socket);
    });
  });
}
