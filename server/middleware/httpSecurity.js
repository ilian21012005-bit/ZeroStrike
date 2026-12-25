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

/**
 * Parse TRUST_PROXY sans transformer 0 en 1 (Number("0") || 1 était un bug).
 * @param {unknown} raw
 * @returns {number|boolean}
 */
export function parseTrustProxy(raw) {
  if (raw === undefined || raw === null) return 1;
  const trimmed = String(raw).trim().toLowerCase();
  if (trimmed === '') return 1;
  if (trimmed === 'false') return false;
  if (trimmed === 'true') return true;
  const parsed = Number(trimmed);
  if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
  return 1;
}

/**
 * Auth Bearer pour /api/metrics : activée dès que METRICS_TOKEN est non vide, quel que soit NODE_ENV.
 * @param {() => string | undefined} [getToken]
 */
export function createMetricsAuthMiddleware(getToken = () => process.env.METRICS_TOKEN) {
  return function metricsAuth(req, res, next) {
    const raw = getToken();
    const tok = typeof raw === 'string' ? raw.trim() : '';
    if (!tok) return next();
    const auth = req.headers?.authorization;
    const bearer = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
    if (!constantTimeStringEqual(bearer, tok)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    next();
  };
}

export const BASELINE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  "connect-src 'self' ws: wss:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');

/** En-têtes HTTP de défense en profondeur (compatible Phaser/Vite/LAN). */
export function securityHeadersMiddleware(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', BASELINE_CSP);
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
