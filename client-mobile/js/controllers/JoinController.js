/**
 * Contrôleur : écran de connexion (pseudo, équipe, bouton Rejoindre)
 * Au join réussi, affiche l'écran jeu et initialise GameController
 */
import { createMobileSocket, getServerUrl } from '../services/SocketService.js';
import { initGameController } from './GameController.js';
import { getCommentBarInCombat, setCommentBarInCombat } from '../../utils/mobilePreferences.js';

const joinScreen = document.getElementById('join-screen');
const gameScreen = document.getElementById('game-screen');
const nameInput = document.getElementById('name-input');
const teamDef = document.getElementById('team-def');
const teamAtt = document.getElementById('team-att');
const joinBtn = document.getElementById('join-btn');
const joinStatusEl = document.getElementById('join-status');

const JOIN_CONNECT_TIMEOUT_MS = 22000;

let selectedTeam = 'DEF';
let joinInProgress = false;

export function initJoinController() {
  const prefCommentIngame = document.getElementById('pref-comment-ingame');
  if (prefCommentIngame) {
    prefCommentIngame.checked = getCommentBarInCombat();
    prefCommentIngame.addEventListener('change', () => {
      setCommentBarInCombat(prefCommentIngame.checked);
    });
  }

  teamDef?.addEventListener('click', () => {
    selectedTeam = 'DEF';
    teamDef.classList.add('selected');
    teamAtt.classList.remove('selected');
  });
  teamAtt?.addEventListener('click', () => {
    selectedTeam = 'ATT';
    teamAtt.classList.add('selected');
    teamDef.classList.remove('selected');
  });
  teamDef?.classList.add('selected');

  joinBtn?.addEventListener('click', async () => {
    if (joinInProgress) return;
    joinInProgress = true;
    joinBtn.disabled = true;
    joinBtn.classList.add('join-btn--waiting');
    if (joinStatusEl) joinStatusEl.textContent = 'Connexion au serveur…';

    let name = nameInput?.value?.trim();
    if (!name) {
      try {
        const r = await fetch(`${getServerUrl()}/api/randomuser`);
        const data = await r.json();
        name = data?.name || 'Joueur';
      } catch {
        name = 'Joueur';
      }
    }

    const socket = createMobileSocket();

    let joinTimeoutId;
    const resetJoinForm = () => {
      clearTimeout(joinTimeoutId);
      joinInProgress = false;
      joinBtn.disabled = false;
      joinBtn.classList.remove('join-btn--waiting');
    };

    joinTimeoutId = setTimeout(() => {
      if (joinStatusEl) {
        joinStatusEl.textContent = 'Délai dépassé — serveur injoignable. Réessayez.';
      }
      socket.close();
      resetJoinForm();
    }, JOIN_CONNECT_TIMEOUT_MS);

    socket.on('connect', () => {
      socket.emit('join_game', { name, team: selectedTeam });
    });

    socket.once('connect_error', () => {
      if (joinStatusEl) joinStatusEl.textContent = 'Impossible de joindre le serveur (réseau / pare-feu).';
      resetJoinForm();
    });

    socket.once('ui_update', (data) => {
      clearTimeout(joinTimeoutId);
      if (data.error) {
        if (joinStatusEl) joinStatusEl.textContent = data.error;
        resetJoinForm();
        return;
      }
      joinScreen?.classList.add('hidden');
      gameScreen?.classList.remove('hidden');
      if (joinStatusEl) joinStatusEl.textContent = '';
      initGameController(socket, data);
    });
  });
}
