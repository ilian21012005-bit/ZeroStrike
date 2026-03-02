/**
 * Service : URL du serveur et création du socket namespace /mobile
 */
import { io } from 'socket.io-client';

export function getServerUrl() {
  const protocol = window.location.protocol === 'https:' ? 'https' : 'http';
  const host = window.location.hostname;
  let port = window.location.port || (protocol === 'https' ? 443 : 3000);
  if (port === '5173' || port === '5174') port = 3000;
  return `${protocol}://${host}:${port}`;
}

/**
 * Crée une connexion Socket.io vers le namespace /mobile
 * @returns {import('socket.io-client').Socket}
 */
export function createMobileSocket() {
  return io(`${getServerUrl()}/mobile`, { transports: ['websocket', 'polling'] });
}
