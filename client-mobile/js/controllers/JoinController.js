/**
 * Contrôleur : écran de connexion (pseudo, équipe, bouton Rejoindre)
 * Au join réussi, affiche l'écran jeu et initialise GameController.
 * Support rejoin automatique via sessionId persisté en localStorage.
 */
import { createMobileSocket, getServerUrl } from '../services/SocketService.js';
import { initGameController } from './GameController.js';
import { getCommentBarInCombat, setCommentBarInCombat } from '../../utils/mobilePreferences.js';
import { getStoredSession, saveSession, clearStoredSession } from '../../utils/session.js';

const joinScreen  = document.getElementById('join-screen');
const gameScreen  = document.getElementById('game-screen');
const nameInput   = document.getElementById('name-input');
const teamDef     = document.getElementById('team-def');
const teamAtt     = document.getElementById('team-att');
const joinBtn     = document.getElementById('join-btn');
const joinStatusEl = document.getElementById('join-status');
const roomCodeInput = document.getElementById('room-code-input');

const JOIN_CONNECT_TIMEOUT_MS = 22000;
const REJOIN_TIMEOUT_MS       = 10000;

/** Extrait ?r= ou ?room= pour préremplir le code (lien du QR lobby). */
function getRoomCodeFromUrl() {
  try {
    const p = new URLSearchParams(window.location.search);
    return (p.get('r') || p.get('room') || '').trim();
  } catch {
    return '';
  }
}

function normalizeClientRoomCode(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

let selectedTeam   = 'DEF';
let joinInProgress = false;

// ─── Équipe sélectionnée ─────────────────────────────────────────────────────

function setupTeamButtons() {
  teamDef?.addEventListener('click', () => {
    selectedTeam = 'DEF';
    teamDef.classList.add('selected');
    teamAtt?.classList.remove('selected');
  });
  teamAtt?.addEventListener('click', () => {
    selectedTeam = 'ATT';
    teamAtt.classList.add('selected');
    teamDef?.classList.remove('selected');
  });
  teamDef?.classList.add('selected');
}

// ─── Rejoin automatique ───────────────────────────────────────────────────────

/**
 * Tente un rejoin silencieux avec la session sauvegardée.
 * En cas d'échec, pré-remplit le formulaire et laisse l'utilisateur valider.
 */
function attemptAutoRejoin(savedSession) {
  if (joinBtn) {
    joinBtn.disabled = true;
    joinBtn.classList.add('join-btn--waiting');
  }
  if (joinStatusEl) joinStatusEl.textContent = 'Reconnexion en cours…';

  const socket = createMobileSocket();
  let settled = false;

  const abort = (msg = '') => {
    if (settled) return;
    settled = true;
    clearTimeout(rejoinTimer);
    socket.off('session_confirmed');
    socket.off('session_expired');
    socket.off('ui_update');
    socket.off('connect_error');
    socket.disconnect();
    clearStoredSession();
    if (joinBtn)  { joinBtn.disabled = false; joinBtn.classList.remove('join-btn--waiting'); }
    if (joinStatusEl) joinStatusEl.textContent = msg;
    // Pré-remplir le formulaire avec les données sauvegardées
    if (nameInput && savedSession.name) nameInput.value = savedSession.name;
    if (savedSession.team === 'ATT') {
      selectedTeam = 'ATT';
      teamAtt?.classList.add('selected');
      teamDef?.classList.remove('selected');
    }
  };

  const rejoinTimer = setTimeout(() => {
    abort('Serveur injoignable — veuillez rejoindre manuellement.');
  }, REJOIN_TIMEOUT_MS);

  socket.on('connect', () => {
    socket.emit('join_game', {
      name:      savedSession.name,
      team:      savedSession.team,
      sessionId: savedSession.sessionId
      // rejoin : pas de roomCode requis (session serveur valide)
    });
  });

  socket.once('session_confirmed', ({ sessionId }) => {
    // Mettre à jour la session (sessionId ne change pas sur rejoin, mais on rafraîchit par sécurité)
    saveSession(sessionId, savedSession.name, savedSession.team);
  });

  socket.once('session_expired', () => {
    abort('Session expirée — veuillez vous reconnecter.');
  });

  socket.once('ui_update', (data) => {
    if (settled) return;
    settled = true;
    clearTimeout(rejoinTimer);
    if (data.error) {
      abort(data.error);
      return;
    }
    joinScreen?.classList.add('hidden');
    gameScreen?.classList.remove('hidden');
    if (joinStatusEl) joinStatusEl.textContent = '';
    initGameController(socket, data);
  });

  socket.once('connect_error', () => {
    abort('Impossible de joindre le serveur (réseau / pare-feu).');
  });
}

// ─── Bouton Rejoindre (premier join) ─────────────────────────────────────────

function setupJoinButton() {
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
        const d = await r.json();
        name = d?.name || 'Joueur';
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
      if (joinStatusEl) joinStatusEl.textContent = 'Délai dépassé — serveur injoignable. Réessayez.';
      socket.close();
      resetJoinForm();
    }, JOIN_CONNECT_TIMEOUT_MS);

    socket.on('connect', () => {
      const roomCode = normalizeClientRoomCode(roomCodeInput?.value);
      socket.emit('join_game', { name, team: selectedTeam, roomCode });
    });

    socket.once('connect_error', () => {
      if (joinStatusEl) joinStatusEl.textContent = 'Impossible de joindre le serveur (réseau / pare-feu).';
      resetJoinForm();
    });

    // Stocker le sessionId assigné par le serveur
    socket.once('session_confirmed', ({ sessionId }) => {
      saveSession(sessionId, name, selectedTeam);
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

// ─── Point d'entrée ───────────────────────────────────────────────────────────

export function initJoinController() {
  const fromUrl = getRoomCodeFromUrl();
  if (roomCodeInput && fromUrl) {
    roomCodeInput.value = fromUrl.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }

  const prefCommentIngame = document.getElementById('pref-comment-ingame');
  if (prefCommentIngame) {
    prefCommentIngame.checked = getCommentBarInCombat();
    prefCommentIngame.addEventListener('change', () => {
      setCommentBarInCombat(prefCommentIngame.checked);
    });
  }

  setupTeamButtons();
  setupJoinButton();

  // Tentative de rejoin automatique si une session est sauvegardée
  const savedSession = getStoredSession();
  if (savedSession?.sessionId) {
    attemptAutoRejoin(savedSession);
  }
}
