/**
 * Zero Strike - Client Mobile (Manette)
 * Point d'entrée MVC : initialise le contrôleur de l'écran de connexion
 */
import { initJoinController } from './controllers/JoinController.js';

function updateOrientationLock() {
  const overlay = document.getElementById('rotate-overlay');
  const app = document.getElementById('app');
  if (!overlay || !app) return;
  const isPortrait = window.matchMedia('(orientation: portrait)').matches;
  if (isPortrait) {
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
