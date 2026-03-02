/**
 * Service : URL du serveur et socket namespace /display
 * Centralise la logique de connexion pour les vues (scènes)
 */
import { io } from 'socket.io-client';

/**
 * Retourne l'URL de base du serveur (protocol + host + port)
 * En dev Vite (5173/5174) on cible le serveur sur 3000.
 */
export function getServerUrl() {
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  let port = window.location.port || (protocol === 'https:' ? 443 : 3000);
  if (port === '5173' || port === '5174') port = 3000;
  return `${protocol}//${host}:${port}`;
}

/**
 * URL de base pour charger des assets (images, vidéo) depuis le serveur.
 */
export function getLobbyBaseUrl() {
  return getServerUrl() + '/';
}

/**
 * Crée ou récupère le socket namespace /display (singleton via registry).
 * @param {Phaser.Data.DataManager} registry - this.registry de la scène
 * @returns {import('socket.io-client').Socket}
 */
export function getOrCreateDisplaySocket(registry) {
  let socket = registry.get('socket');
  if (!socket) {
    socket = io(`${getServerUrl()}/display`, { transports: ['websocket', 'polling'] });
    registry.set('socket', socket);
  }
  return socket;
}
