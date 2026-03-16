/**
 * Zero Strike - Client Mobile (Manette)
 * Point d'entrée MVC : initialise le contrôleur de l'écran de connexion
 */
import { initJoinController } from './controllers/JoinController.js';

function updateOrientationLock() {
  const overlay = document.getElementById('rotate-overlay');
  const app = document.getElementById('app');
  const gameScreen = document.getElementById('game-screen');
  if (!overlay || !app) return;
  const isPortrait = window.matchMedia('(orientation: portrait)').matches;
  // Forcer le mode paysage uniquement pendant la partie (pas sur l'écran de connexion)
  const isInGame = gameScreen && !gameScreen.classList.contains('hidden');
  if (isPortrait && isInGame) {
    overlay.classList.remove('hidden');
    app.classList.add('hidden');
  } else {
    overlay.classList.add('hidden');
    app.classList.remove('hidden');
  }
}

updateOrientationLock();
window.addEventListener('orientationchange', updateOrientationLock);
window.addEventListener('resize', updateOrientationLock);

initJoinController();
