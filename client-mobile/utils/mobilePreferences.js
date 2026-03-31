/**
 * Préférences locales manette (localStorage).
 * Clé stable pour ne pas invalider les choix utilisateur à chaque déploiement.
 */

const COMMENT_IN_COMBAT_KEY = 'zs_mobile_comment_in_combat';

/**
 * @returns {boolean} true = barre commentaire visible pendant ACTION_PHASE
 */
export function getCommentBarInCombat() {
  try {
    return localStorage.getItem(COMMENT_IN_COMBAT_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {boolean} show - Afficher le chat pendant le combat
 */
export function setCommentBarInCombat(show) {
  try {
    if (show) localStorage.setItem(COMMENT_IN_COMBAT_KEY, '1');
    else localStorage.removeItem(COMMENT_IN_COMBAT_KEY);
  } catch {
    /* quota / navigation privée */
  }
}
