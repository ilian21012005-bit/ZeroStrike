/**
 * Contrôleur : namespace Socket.io /mobile
 * join_game, input_move, input_aim, input_action, ping, disconnect → délègue au GameService
 */
import { registerSocketMetricsHandler } from '../utils/observability.js';

/**
 * Crée un throttle par événement pour un socket donné.
 * Retourne un handler qui ignore les appels plus fréquents que `minIntervalMs`.
 * Protège contre les clients malveillants qui envoient des floods d'événements.
 */
function throttle(fn, minIntervalMs) {
  let lastCall = 0;
  return (...args) => {
    const now = Date.now();
    if (now - lastCall < minIntervalMs) return;
    lastCall = now;
    fn(...args);
  };
}

export function registerMobileController(mobileNamespace, gameService) {
  mobileNamespace.on('connection', (socket) => {
    console.log('[Mobile] Joueur connecté:', socket.id);
    registerSocketMetricsHandler(socket, 'mobile');

    // join_game : 1 seule fois par connexion suffit (500 ms de garde anti double-tap)
    socket.on('join_game', throttle((data) => {
      gameService.onPlayerJoin(socket, data);
    }, 500));

    // vote_map : 1 vote toutes les 300 ms max
    socket.on('vote_map', throttle((data) => {
      gameService.onVoteMap(socket.id, data?.mapId);
    }, 300));

    // shop_buy : 1 achat toutes les 200 ms (évite double-tap accidentel)
    socket.on('shop_buy', throttle((data) => {
      gameService.onShopBuy(socket.id, data);
    }, 200));

    // hero_select : 1 sélection toutes les 300 ms
    socket.on('hero_select', throttle((data) => {
      gameService.onHeroSelect(socket.id, data);
    }, 300));

    // streak_activate : 1 activation toutes les 500 ms
    socket.on('streak_activate', throttle((data) => {
      gameService.onStreakActivate(socket.id, data);
    }, 500));

    socket.on('force_lobby', throttle((cb) => {
      if (gameService.hostId !== socket.id) {
        if (typeof cb === 'function') cb({ ok: false, error: 'not_mobile_host' });
        return;
      }
      gameService.forceBackToLobby(socket.id);
      if (typeof cb === 'function') cb({ ok: true });
    }, 1000));

    socket.on('get_context', throttle(() => {
      gameService.sendContextToMobile(socket.id);
    }, 100));

    // Inputs temps-réel : throttle sur les mouvements, mais JAMAIS sur l'arrêt (force=0)
    // Sinon le joueur continue de bouger après avoir relâché le joystick
    let lastInputMove = 0;
    socket.on('input_move', (data) => {
      const force = Math.max(0, Math.min(1, Number(data?.force) ?? 0));
      const isStop = force === 0;
      const now = Date.now();
      if (!isStop && now - lastInputMove < 16) return;
      if (!isStop) lastInputMove = now;
      if (process.env.DEBUG) console.log('[input_move]', socket.id, data);
      gameService.onInputMove(socket.id, data);
    });

    socket.on('input_aim', throttle((data) => {
      gameService.onInputAim(socket.id, data);
    }, 16));

    // input_action : 50 ms (cadence max des armes = 50 ms pour le SMG)
    socket.on('input_action', throttle((data) => {
      gameService.onInputAction(socket.id, data);
    }, 50));

    socket.on('player_comment', throttle((data) => {
      gameService.onPlayerComment(socket.id, data);
    }, 500));

    socket.on('player_ready', (data) => {
      gameService.onPlayerReady(socket.id, data?.ready !== false);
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
