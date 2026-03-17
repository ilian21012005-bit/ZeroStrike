/**
 * Contrôleur : écran de connexion (pseudo, équipe, bouton Rejoindre)
 * Au join réussi, affiche l'écran jeu et initialise GameController
 */
import { createMobileSocket, getServerUrl } from '../services/SocketService.js';
import { initGameController } from './GameController.js';

const joinScreen = document.getElementById('join-screen');
const gameScreen = document.getElementById('game-screen');
const nameInput = document.getElementById('name-input');
const teamDef = document.getElementById('team-def');
const teamAtt = document.getElementById('team-att');
const joinBtn = document.getElementById('join-btn');
const statusEl = document.getElementById('status');

let selectedTeam = 'DEF';

export function initJoinController() {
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

    socket.on('connect', () => {
      socket.emit('join_game', { name, team: selectedTeam });
    });

    socket.once('ui_update', (data) => {
      if (data.error) {
        statusEl.textContent = data.error;
        return;
      }
      joinScreen?.classList.add('hidden');
      gameScreen?.classList.remove('hidden');
      initGameController(socket, data);
    });
  });
}
