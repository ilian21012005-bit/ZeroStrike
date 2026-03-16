/**
 * Contrôleur : namespace Socket.io /mobile
 * join_game, input_move, input_aim, input_action, ping, disconnect → délègue au GameService
 */
export function registerMobileController(mobileNamespace, gameService) {
  mobileNamespace.on('connection', (socket) => {
    console.log('[Mobile] Joueur connecté:', socket.id);

    socket.on('join_game', (data) => {
      gameService.onPlayerJoin(socket, data);
    });

    socket.on('vote_map', (data) => {
      gameService.onVoteMap(socket.id, data?.mapId);
    });

    socket.on('shop_buy', (data) => {
      gameService.onShopBuy(socket.id, data);
    });

    socket.on('hero_select', (data) => {
      gameService.onHeroSelect(socket.id, data);
    });

    socket.on('streak_activate', (data) => {
      gameService.onStreakActivate(socket.id, data);
    });

    socket.on('start_game', () => {
      gameService.onHostStartGame(socket.id);
    });

    socket.on('force_lobby', () => {
      // Seul le host mobile peut forcer le retour au lobby
      if (gameService.hostId === socket.id) {
        gameService.forceBackToLobby(socket.id);
      }
    });

    socket.on('update_settings', (data) => {
      gameService.onHostUpdateSettings(socket.id, data);
    });

    socket.on('get_context', () => {
      gameService.sendContextToMobile(socket.id);
    });

    socket.on('input_move', (data) => {
      if (process.env.DEBUG) console.log('[input_move]', socket.id, data);
      gameService.onInputMove(socket.id, data);
    });

    socket.on('input_aim', (data) => {
      gameService.onInputAim(socket.id, data);
    });

    socket.on('input_action', (data) => {
      gameService.onInputAction(socket.id, data);
    });

    socket.on('ping', () => {
      socket.emit('pong', Date.now());
    });

    socket.on('disconnect', () => {
      console.log('[Mobile] Joueur déconnecté:', socket.id);
      gameService.onPlayerDisconnect(socket.id);
    });
  });
}
