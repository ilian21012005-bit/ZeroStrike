const AVATAR_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_DATA_URL_LEN = 80_000;

function stripControlChars(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += str[i];
    }
  }
  return out;
}

/**
 * Sanitisation unique des pseudonymes (join mobile/display, stats SQLite).
 * — Retire les caractères de contrôle et typiques XSS / injection d’attribut HTML.
 * — Borne à 24 caractères (affichage HUD / lobby).
 * @param {unknown} raw
 * @returns {string} Jamais vide : défaut « Joueur ».
 */
export function sanitizePlayerDisplayName(raw) {
  return stripControlChars(typeof raw === 'string' ? raw : '')
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 24) || 'Joueur';
}

/**
 * Clé pour lecture API `/api/leaderboard/player/:name` (param ≤64 côté `parsePlayerNameParam`).
 * Même strip que l’affichage ; conserve jusqu’à 64 caractères pour compatibilité base existante.
 * @param {unknown} raw
 * @returns {string}
 */
export function sanitizeLeaderboardKey(raw) {
  const s = stripControlChars(typeof raw === 'string' ? raw : '')
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 64);
  return s || 'Joueur';
}

/**
 * Sanitisation des commentaires courts envoyés au grand écran.
 * @param {unknown} raw
 * @returns {string}
 */
export function sanitizeCommentText(raw) {
  if (typeof raw !== 'string') return '';
  return stripControlChars(raw)
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 60);
}

/**
 * Valide un avatar data URL (PNG/JPEG/WebP base64 uniquement, taille bornée).
 * @param {unknown} raw
 * @returns {string|null}
 */
export function validateAvatarDataUrl(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string') return null;
  if (raw.length > MAX_AVATAR_DATA_URL_LEN) return null;
  if (!AVATAR_DATA_URL_RE.test(raw)) return null;
  return raw;
}
