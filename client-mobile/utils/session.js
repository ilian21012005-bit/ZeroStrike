/**
 * Utilitaires de persistance de session joueur (localStorage).
 * La session permet le rejoin automatique après rechargement ou reconnexion réseau.
 *
 * Format stocké : { sessionId, name, team? }
 * team : 'LOBBY' en file d’attente ; 'ATT' | 'DEF' une fois assigné par le serveur.
 */

const SESSION_KEY = 'zs_session';

/**
 * Retourne la session sauvegardée, ou null si absente / corrompue.
 * @returns {{ sessionId: string, name: string, team?: string } | null}
 */
export function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.sessionId || !parsed?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Sauvegarde une session en localStorage.
 * @param {string} sessionId
 * @param {string} name
 * @param {string} [team] — défaut 'LOBBY' si omis
 */
export function saveSession(sessionId, name, team = 'LOBBY') {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ sessionId, name, team }));
  } catch {
    // Navigation privée ou stockage plein : on ignore silencieusement
  }
}

/**
 * Efface la session sauvegardée (déconnexion volontaire ou session expirée).
 */
export function clearStoredSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}
