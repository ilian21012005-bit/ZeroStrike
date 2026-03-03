/**
 * Zero Strike - Serveur Authoritative
 * Point d'entrée : HTTP (Express) + Socket.io + classement (SQLite)
 */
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
import { connectMongo } from './database/mongo.js';
import { ensureDefaultMaps } from './models/Maps.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main(gameService) {
  await connectMongo();
  await ensureDefaultMaps();
  await LeaderboardService.init();
  await gameService.init();
}

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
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

// --- Boucle de jeu 60 TPS ---
startGameLoop(gameService);

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

await main(gameService);
// #region agent log
fetch('http://127.0.0.1:7537/ingest/1c900405-0250-4c6a-b14d-5e00d02662f4', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Debug-Session-Id': '862d81'
  },
  body: JSON.stringify({
    sessionId: '862d81',
    runId: 'initial',
    hypothesisId: 'H2',
    location: 'server/index.js:97',
    message: 'server_main_completed',
    data: {
      port: PORT,
      host: HOST,
      hasMongoUrl: !!process.env.MONGO_URL,
      nodeEnv: process.env.NODE_ENV || 'development'
    },
    timestamp: Date.now()
  })
}).catch(() => {});
// #endregion
httpServer.listen(PORT, HOST, () => {
  console.log(`Zero Strike Server running on http://${HOST}:${PORT}`);
  console.log(`  Display: http://localhost:${PORT}/display`);
  console.log(`  Mobile:  http://localhost:${PORT}/mobile`);
  console.log(`  API classement: http://localhost:${PORT}/api/leaderboard`);
});

export { gameService };
