/**
 * Zero Strike — Serveur Authoritative
 *
 * Architecture :
 *   Express (HTTP static) + Socket.io (/display, /mobile)
 *   → GameService (logique de jeu, 60 TPS via GameLoopService)
 *   → SQLite (classement)
 *   Maps : grilles ASCII locales (pas de base de données externe)
 *
 * Ordre de démarrage :
 *   1. main() : classement SQLite + init GameService
 *   2. startGameLoop() : boucle 60 TPS (après init complète)
 *   3. httpServer.listen() : écoute les connexions
 */
import 'dotenv/config';
import { createServer } from 'http';
import { Server } from 'socket.io';
import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { startGameLoop } from './services/GameLoopService.js';
import { GameService } from './services/GameService.js';
import { registerDisplayController } from './controllers/DisplayController.js';
import { registerMobileController } from './controllers/MobileController.js';
import * as LeaderboardService from './database/LeaderboardService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main(gameService) {
  await LeaderboardService.init();
  gameService.init();
}

const app = express();
const httpServer = createServer(app);
const corsOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)
  : (process.env.NODE_ENV === 'production' ? ['https://zerostrike.onrender.com'] : '*');

const io = new Server(httpServer, {
  cors: { origin: corsOrigins },
  pingInterval: 5000,
  pingTimeout: 2000
});

// --- Vue : fichiers statiques (HTML/JS/CSS des clients) ---
const rootDir = join(__dirname, '..');
app.use(express.static(join(rootDir, 'public')));
app.use('/display', express.static(join(rootDir, 'client-display', 'dist')));
app.use('/mobile', express.static(join(rootDir, 'client-mobile', 'dist')));
// Assets de cartes (radars / backgrounds détaillés)
app.use('/map', express.static(join(rootDir, 'map')));

// --- Health check (Render / orchestrateurs) ---
app.get('/health', (req, res) => {
  res.status(200).json({ ok: true, service: 'zero-strike' });
});

app.get('/', (req, res) => res.redirect('/display'));
app.get('/display', (req, res) => {
  res.sendFile(join(rootDir, 'client-display', 'dist', 'index.html'));
});
app.get('/mobile', (req, res) => {
  res.sendFile(join(rootDir, 'client-mobile', 'dist', 'index.html'));
});

// --- API classement (stats joueurs) ---
app.get('/api/leaderboard', (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const orderBy = req.query.orderBy || 'kills';
    const rows = LeaderboardService.getLeaderboard(limit, orderBy);
    res.json({ leaderboard: rows });
  } catch (err) {
    console.error('[API] leaderboard', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});
app.get('/api/leaderboard/player/:name', (req, res) => {
  try {
    const stats = LeaderboardService.getPlayerStats(decodeURIComponent(req.params.name));
    if (!stats) return res.status(404).json({ error: 'Joueur inconnu' });
    res.json(stats);
  } catch (err) {
    console.error('[API] player stats', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// --- Proxy APIs externes (clés côté serveur uniquement) ---
app.get('/api/giphy/:query', async (req, res) => {
  const key = process.env.GIPHY_API_KEY;
  if (!key) return res.status(503).json({ error: 'Giphy non configuré' });
  const query = encodeURIComponent((req.params.query || 'headshot').slice(0, 50));
  try {
    const r = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${key}&q=${query}&limit=1&rating=g`);
    const data = await r.json();
    const url = data?.data?.[0]?.images?.fixed_height_small?.url || data?.data?.[0]?.images?.downsized?.url;
    if (!url) return res.status(404).json({ error: 'Aucun GIF trouvé' });
    res.json({ url });
  } catch (err) {
    console.error('[API] giphy', err);
    res.status(500).json({ error: 'Erreur Giphy' });
  }
});

// Query Pexels par map (pour vote de carte)
const PEXELS_MAP_QUERIES = {
  dust_strike: 'desert tactical military',
  ascension: 'urban city vertical'
};

/** Retourne les URLs d'images pour les cartes (dust_strike, ascension) */
app.get('/api/pexels/maps', async (req, res) => {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return res.status(503).json({ error: 'Pexels non configuré' });
  try {
    const [dust, asc] = await Promise.all([
      fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(PEXELS_MAP_QUERIES.dust_strike)}&per_page=1`, { headers: { Authorization: key } }),
      fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(PEXELS_MAP_QUERIES.ascension)}&per_page=1`, { headers: { Authorization: key } })
    ]);
    const dustData = await dust.json();
    const ascData = await asc.json();
    const dustUrl = dustData?.photos?.[0]?.src?.large2x || dustData?.photos?.[0]?.src?.large;
    const ascUrl = ascData?.photos?.[0]?.src?.large2x || ascData?.photos?.[0]?.src?.large;
    res.json({ dust_strike: dustUrl || null, ascension: ascUrl || null });
  } catch (err) {
    console.error('[API] pexels maps', err);
    res.status(500).json({ dust_strike: null, ascension: null });
  }
});

app.get('/api/pexels/:query?', async (req, res) => {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return res.status(503).json({ error: 'Pexels non configuré' });
  let query = req.params.query || 'tactical military';
  if (PEXELS_MAP_QUERIES[query]) query = PEXELS_MAP_QUERIES[query];
  query = encodeURIComponent(String(query).slice(0, 50));
  try {
    const r = await fetch(`https://api.pexels.com/v1/search?query=${query}&per_page=1`, {
      headers: { Authorization: key }
    });
    const data = await r.json();
    const url = data?.photos?.[0]?.src?.large2x || data?.photos?.[0]?.src?.large || data?.photos?.[0]?.src?.original;
    if (!url) return res.status(404).json({ error: 'Aucune photo trouvée' });
    res.json({ url });
  } catch (err) {
    console.error('[API] pexels', err);
    res.status(500).json({ error: 'Erreur Pexels' });
  }
});

app.get('/api/randomuser', async (req, res) => {
  try {
    const r = await fetch('https://randomuser.me/api/?results=1&inc=name');
    const data = await r.json();
    const u = data?.results?.[0]?.name;
    const name = u ? `${u.first} ${u.last}`.trim() : 'Joueur';
    res.json({ name });
  } catch (err) {
    console.error('[API] randomuser', err);
    res.status(500).json({ name: 'Joueur' });
  }
});

// --- Namespaces Socket.io ---
const displayNamespace = io.of('/display');
const mobileNamespace = io.of('/mobile');

// --- Modèle / Service : logique de jeu (singleton) ---
const gameService = new GameService(displayNamespace, mobileNamespace);

// --- Contrôleurs : liaison Socket.io → GameService ---
registerDisplayController(displayNamespace, gameService);
registerMobileController(mobileNamespace, gameService);

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

// Attend que SQLite et le GameService soient prêts AVANT de démarrer
await main(gameService);

// Boucle de jeu 60 TPS — démarrée après l'init complète
startGameLoop(gameService);

httpServer.listen(PORT, HOST, () => {
  console.log(`Zero Strike Server running on http://${HOST}:${PORT}`);
  console.log(`  Display: http://localhost:${PORT}/display`);
  console.log(`  Mobile:  http://localhost:${PORT}/mobile`);
  console.log(`  API classement: http://localhost:${PORT}/api/leaderboard`);
});
