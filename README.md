# Zero Strike

Jeu de tir tactique massivement multijoueur en local (40 joueurs).

## Livrable

- **Démo** : lancer le serveur et accéder au Display + Mobile (voir ci-dessous).
- **Code source** : ce dépôt.
- **Exécutable** : build des clients + `npm start` ou `docker-compose up --build` (voir [INSTALL.md](INSTALL.md)).
- **Manuels** :
  - [INSTALL.md](INSTALL.md) — Installation, prérequis, Docker, dépannage.
  - [MAINTENANCE.md](MAINTENANCE.md) — Maintenance, configuration, logs, mises à jour.

## Architecture (MVC)

Le projet est organisé en **MVC** (Model-View-Controller) sur le serveur et les deux clients.

### Serveur (`server/`)

| Couche | Rôle | Fichiers |
|--------|------|----------|
| **Models** | Données et entités | `models/Player.js`, `models/Projectile.js`, `models/Map.js` |
| **Config** | Constantes de jeu | `config/constants.js` |
| **Services** | Logique métier (joueurs, projectiles, partie, boucle) | `services/PlayerService.js`, `ProjectileService.js`, `GameService.js`, `GameLoopService.js` |
| **Controllers** | Liaison Socket.io → services | `controllers/DisplayController.js`, `controllers/MobileController.js` |
| **Database** | Classement joueurs (SQLite) | `database/schema.js`, `database/LeaderboardService.js` |
| **Vue** | Fichiers statiques (HTML/JS/CSS des clients) | Express sert `client-display/dist`, `client-mobile/dist`, `public/` |

### Client Display (`client-display/`)

| Couche | Rôle | Fichiers |
|--------|------|----------|
| **Config** | Résolution et config Phaser | `config/constants.js`, `config/gameConfig.js` |
| **Services** | Connexion Socket.io /display | `services/SocketService.js` |
| **Vues** | Écrans Phaser | `scenes/BootScene.js`, `scenes/LobbyScene.js`, `scenes/GameScene.js` |

### Client Mobile (`client-mobile/`)

| Couche | Rôle | Fichiers |
|--------|------|----------|
| **Services** | URL serveur et socket /mobile | `js/services/SocketService.js` |
| **Controllers** | Écran connexion et écran jeu (joysticks, boutons) | `js/controllers/JoinController.js`, `js/controllers/GameController.js` |
| **Vue** | Structure et styles | `index.html`, `style.css` |

---

- **Serveur** (Node.js) : Authoritative, physique, logique de jeu, 60 TPS
- **Client Display** (Phaser 3) : Affichage sur grand écran/vidéoprojecteur
- **Client Mobile** (HTML5 + Nipple.js) : Manette sur smartphone

## Démarrage rapide

```bash
npm install
npm run build
npm start
```

- Display : http://localhost:3000/display
- Mobile : http://localhost:3000/mobile
- **Classement (API)** : http://localhost:3000/api/leaderboard

## Développement

```bash
# Terminal 1 - Serveur
npm run dev

# Terminal 2 - Client Display (Phaser)
npm run dev:display

# Terminal 3 - Client Mobile
npm run dev:mobile
```

## Docker

```bash
docker-compose up --build
```

## Classement (base de données)

Les statistiques des joueurs sont enregistrées dans une base **SQLite** (fichier `data/leaderboard.db`), avec une ligne par **nom de joueur**.

**Statistiques enregistrées** : kills, deaths, K/D ratio, wins, losses, win rate, plants, defuses, rounds_played, rounds_won_att / rounds_won_def, assists, headshots, damage_dealt, first_bloods, clutches, bomb_explosions, bomb_defused_rounds, last_played_at.

- **GET /api/leaderboard?limit=50&orderBy=kills** — classement (orderBy : `kills`, `deaths`, `wins`, `losses`, `plants`, `defuses`, `kd_ratio`, `win_rate`, etc.)
- **GET /api/leaderboard/player/:name** — stats d’un joueur
- **Socket (namespace /display)** : événement `get_leaderboard` avec callback ou réception `leaderboard`

## Déploiement sur Render

1. **Pousser le projet sur GitHub** (ou GitLab / Bitbucket connecté à Render).

2. **Créer une base MongoDB Atlas** (gratuit) :
   - [cloud.mongodb.com](https://cloud.mongodb.com) → Create Cluster (M0 free).
   - Database Access → Add user (mot de passe).
   - Network Access → Add IP `0.0.0.0/0` (autoriser Render).
   - Connect → Drivers → copier l’URI (ex. `mongodb+srv://user:pass@cluster.mongodb.net/`).

3. **Sur [Render](https://render.com)** :
   - New → Blueprint → connecter le dépôt.
   - Render détecte `render.yaml`. Sinon : New → Web Service → même dépôt, **Build** : `npm install && npm run build`, **Start** : `npm start`, **Health Check Path** : `/health`.
   - Dans **Environment** du service, ajouter la variable **MONGO_URL** (Secret) avec l’URI Atlas (ex. `mongodb+srv://user:pass@cluster.mongodb.net/zerostrike`).
   - Déployer.

4. **URLs en production** :
   - Display : `https://<ton-service>.onrender.com/display`
   - Mobile : `https://<ton-service>.onrender.com/mobile`
   - Classement : `https://<ton-service>.onrender.com/api/leaderboard`

Sur le plan gratuit, le service peut s’endormir après inactivité ; le premier chargement peut prendre ~30 s.

## Stack

- Backend : Node.js (ESM), Express, Socket.io v4, Mongoose (MongoDB), sql.js (SQLite)
- Display : Phaser 3 (Arcade Physics), Vite
- Mobile : HTML5, CSS Grid, Nipple.js
- Déploiement : Docker + Docker Compose, Render (voir ci-dessus)
