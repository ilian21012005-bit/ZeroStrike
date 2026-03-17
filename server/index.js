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
