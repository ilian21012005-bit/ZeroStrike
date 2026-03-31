/**
 * Contrôleur : namespace Socket.io /display
 * Connexion, start_game, disconnect → délègue au GameService
 */
import { registerSocketMetricsHandler } from '../utils/observability.js';

export function registerDisplayController(displayNamespace, gameService) {
  displayNamespace.on('connection', (socket) => {
    console.log('[Display] Client connecté:', socket.id);
    registerSocketMetricsHandler(socket, 'display');
    gameService.onDisplayConnect(socket);
    // map_data est envoyé dans onDisplayConnect

    socket.on('start_game', () => {
      if (socket.id !== gameService.displayHostId) return;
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
      if (socket.id !== gameService.displayHostId) return;
      gameService.updateSettings(data);
    });

    socket.on('force_lobby', (cb) => {
      if (socket.id !== gameService.displayHostId) {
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
