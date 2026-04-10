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

/**
 * Émet join_game dès que le transport est prêt (évite la course si déjà connecté).
 * @param {import('socket.io-client').Socket} socket
 * @param {Record<string, unknown>} payload
 */
function emitJoinWhenReady(socket, payload) {
  const send = () => {
    socket.emit('join_game', payload);
  };
  if (socket.connected) send();
  else socket.once('connect', send);
}

let selectedTeam   = 'DEF';
let joinInProgress = false;

/** Reconnexion auto en cours : annulation si l'utilisateur clique sur Rejoindre */
let autoRejoinAbort = null;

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

function stopAutoRejoin() {
  if (typeof autoRejoinAbort !== 'function') return;
  autoRejoinAbort();
  autoRejoinAbort = null;
}

// ─── Rejoin automatique ───────────────────────────────────────────────────────

/**
 * Tente un rejoin silencieux avec la session sauvegardée.
 * Le bouton « Rejoindre » reste actif : un clic annule cette tentative et lance une connexion manuelle.
 */
function attemptAutoRejoin(savedSession) {
  stopAutoRejoin();

  if (joinStatusEl) joinStatusEl.textContent = 'Reconnexion en cours… (ou appuyez sur Rejoindre pour le code)';

  const socket = createMobileSocket();
  let settled = false;

  const finish = () => {
    autoRejoinAbort = null;
  };

  const abort = (msg = '', clearSession = true) => {
    if (settled) return;
    settled = true;
    clearTimeout(rejoinTimer);
    socket.off('session_confirmed', onSessionConfirmed);
    socket.off('ui_update', onUiUpdate);
    socket.off('connect_error', onConnectError);
    try {
      socket.disconnect();
    } catch { /* */ }
    finish();
    if (clearSession) clearStoredSession();
    if (joinBtn) {
      joinBtn.disabled = false;
      joinBtn.classList.remove('join-btn--waiting');
    }
    if (joinStatusEl && msg !== '') joinStatusEl.textContent = msg;
    if (nameInput && savedSession.name) nameInput.value = savedSession.name;
    if (savedSession.team === 'ATT') {
      selectedTeam = 'ATT';
      teamAtt?.classList.add('selected');
      teamDef?.classList.remove('selected');
    }
  };

  autoRejoinAbort = () => abort('', true);

  const rejoinTimer = setTimeout(() => {
    abort('Délai dépassé — saisissez le code et rejoignez.', true);
  }, REJOIN_TIMEOUT_MS);

  function onSessionConfirmed({ sessionId }) {
    saveSession(sessionId, savedSession.name, savedSession.team);
  }

  function onUiUpdate(data) {
    if (settled) return;
    settled = true;
    clearTimeout(rejoinTimer);
    socket.off('session_confirmed', onSessionConfirmed);
    socket.off('ui_update', onUiUpdate);
    socket.off('connect_error', onConnectError);
    finish();

    if (data?.error) {
      try {
        socket.disconnect();
      } catch { /* */ }
      clearStoredSession();
      if (joinBtn) {
        joinBtn.disabled = false;
        joinBtn.classList.remove('join-btn--waiting');
      }
      if (joinStatusEl) joinStatusEl.textContent = String(data.error);
      if (nameInput && savedSession.name) nameInput.value = savedSession.name;
      if (savedSession.team === 'ATT') {
        selectedTeam = 'ATT';
        teamAtt?.classList.add('selected');
        teamDef?.classList.remove('selected');
      }
      return;
    }

    joinScreen?.classList.add('hidden');
    gameScreen?.classList.remove('hidden');
    if (joinStatusEl) joinStatusEl.textContent = '';
    if (joinBtn) {
      joinBtn.disabled = false;
      joinBtn.classList.remove('join-btn--waiting');
    }
    initGameController(socket, data);
  }

  function onConnectError() {
    abort('Impossible de joindre le serveur (réseau / pare-feu).', true);
  }

  socket.once('session_confirmed', onSessionConfirmed);
  socket.on('ui_update', onUiUpdate);
  socket.once('connect_error', onConnectError);

  /* Un seul emit (évite le throttle 500 ms serveur si double join_game) */
  emitJoinWhenReady(socket, {
    name:      savedSession.name,
    team:      savedSession.team,
    sessionId: savedSession.sessionId
  });
}

// ─── Bouton Rejoindre (premier join) ─────────────────────────────────────────

function setupJoinButton() {
  joinBtn?.addEventListener('click', async () => {
    /* Annule une reconnexion auto bloquée et force le flux manuel avec code partie */
    if (autoRejoinAbort) {
      stopAutoRejoin();
      clearStoredSession();
      if (joinStatusEl) joinStatusEl.textContent = 'Connexion…';
    }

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

    const roomCode = normalizeClientRoomCode(roomCodeInput?.value);
    emitJoinWhenReady(socket, { name, team: selectedTeam, roomCode });

    socket.once('connect_error', () => {
      if (joinStatusEl) joinStatusEl.textContent = 'Impossible de joindre le serveur (réseau / pare-feu).';
      resetJoinForm();
    });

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

  // Reset robuste du formulaire quand on revient depuis une session terminée (kicked, display_left, etc.)
  // GameController déclenche cet event.
  window.addEventListener('zs:session_ended', () => {
    joinInProgress = false;
    if (joinBtn) {
      joinBtn.disabled = false;
      joinBtn.classList.remove('join-btn--waiting');
    }
  });

  const savedSession = getStoredSession();
  if (savedSession?.sessionId) {
    attemptAutoRejoin(savedSession);
  }
}
