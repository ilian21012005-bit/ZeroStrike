/**
 * CORS HTTP (aligné sur Socket.io) + rate limiting des routes /api.
 * trust proxy : nécessaire derrière Render / nginx pour l’IP client (rate limit).
 */
import { createHash, timingSafeEqual } from 'crypto';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

/**
 * Comparaison à temps constant via SHA-256 (évite fuites de longueur et timing attacks).
 * @param {unknown} candidate
 * @param {string} secret
 * @returns {boolean}
 */
export function constantTimeStringEqual(candidate, secret) {
  if (typeof candidate !== 'string' || typeof secret !== 'string' || secret.length === 0) {
    return false;
  }
  const a = createHash('sha256').update(candidate, 'utf8').digest();
  const b = createHash('sha256').update(secret, 'utf8').digest();
  return timingSafeEqual(a, b);
}

/** En-têtes HTTP de défense en profondeur (compatible Phaser/Vite/LAN). */
export function securityHeadersMiddleware(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

/** @returns {string[]|'*'} */
export function getAllowedOrigins() {
  if (process.env.ALLOWED_ORIGINS) {
    return process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (process.env.NODE_ENV === 'production') {
    return ['https://zerostrike.onrender.com'];
  }
  return '*';
}

export function createCorsMiddleware() {
  const origins = getAllowedOrigins();
  if (origins === '*') {
    return cors({ origin: true, methods: ['GET', 'HEAD', 'OPTIONS'] });
  }
  return cors({
    origin: origins,
    methods: ['GET', 'HEAD', 'OPTIONS'],
    credentials: false
  });
}

const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;

function numEnv(key, def) {
  const n = parseInt(process.env[key], 10);
  return Number.isFinite(n) && n > 0 ? n : def;
}

/** Routes API générales (leaderboard, etc.) */
export const apiGeneralLimiter = rateLimit({
  windowMs,
  max: numEnv('RATE_LIMIT_API_MAX', 200),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'too_many_requests' }
});

/** Proxies externes (Giphy, randomuser) — plus restrictif */
export const apiProxyLimiter = rateLimit({
  windowMs,
  max: numEnv('RATE_LIMIT_PROXY_MAX', 40),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'too_many_requests' }
});

/** Métriques (scraping / DoS) */
export const apiMetricsLimiter = rateLimit({
  windowMs,
  max: numEnv('RATE_LIMIT_METRICS_MAX', 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'too_many_requests' }
});
