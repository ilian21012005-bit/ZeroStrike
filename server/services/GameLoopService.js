/**
 * Service : boucle de jeu 60 TPS, envoi state_update à 30 Hz
 */
const TICK_RATE = 60;
const TICK_MS = 1000 / TICK_RATE;
const STATE_UPDATE_RATE = 30;
const STATE_UPDATE_INTERVAL = 1000 / STATE_UPDATE_RATE;

let lastStateUpdate = 0;

/**
 * @param {import('./GameService.js').GameService} gameService
 */
export function startGameLoop(gameService) {
  let lastTick = Date.now();
  let accumulator = 0;

  const tick = () => {
    const now = Date.now();
    const delta = now - lastTick;
    lastTick = now;

    accumulator += delta;

    let ticksExecuted = 0;
    while (accumulator >= TICK_MS && ticksExecuted < 3) {
      gameService.tick(TICK_MS / 1000);
      accumulator -= TICK_MS;
      ticksExecuted++;
    }
    if (ticksExecuted >= 3 && accumulator >= TICK_MS) {
      // Serveur sous charge : on abandonne le surplus plutôt que d'accumuler
      accumulator = 0;
      console.warn(`[GameLoop] Surcharge serveur détectée (delta: ${delta}ms) – ticks abandonnés`);
    }

    if (now - lastStateUpdate >= STATE_UPDATE_INTERVAL) {
      lastStateUpdate = now;
      gameService.broadcastState();
    }
  };

  setInterval(tick, TICK_MS);
}
