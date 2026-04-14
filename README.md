<div align="center">

# Zero Strike

**Jeu de tir tactique multijoueur en LAN** — jusqu’à **40 joueurs**, grand écran + smartphones en manettes.

[![Node](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![npm](https://img.shields.io/badge/npm-build%20%7C%20test-CB3837?logo=npm)](package.json)
[![CI](https://img.shields.io/badge/GitHub%20Actions-CI-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)

*Projet orienté réseau local, architecture client–serveur et expérience « salle / LAN party ».*

</div>

---

## Aperçu

<p align="center">
  <img src="docs/screenshots/lobby.png" alt="Lobby Zero Strike — menu, vote de carte, QR pour rejoindre depuis le téléphone" width="920" />
</p>

<p align="center">
  <em>Lobby : thème spatial, menu hôte, vote de map (aperçus tactiques), liste joueurs, QR vers le hub pour ouvrir la manette sur mobile.</em>
</p>

> **Capture** : placez votre image sous [`docs/screenshots/lobby.png`](docs/screenshots/lobby.png) pour l’afficher sur GitHub (commit du fichier requis).

---

## Fonctionnalités principales

| Domaine | Détail |
|--------|--------|
| **Multijoueur LAN** | Jusqu’à **40** joueurs simultanés ; serveur **autoritaire** (physique, scores, état de partie). |
| **Hub web** | Page d’accueil `/` : choix **Grand écran** (vidéoprojecteur) ou **Manette** ; liens directs `/display` et `/mobile`. |
| **Lobby** | Menu hôte (lancer partie, paramètres, affichage & audio, classement), **vote de carte** avec aperçus, compteur de votes. |
| **Smartphone** | **QR code** vers l’accueil ; les joueurs ouvrent le hub puis basculent en **manette** (joystick + actions). |
| **Paramètres de partie** | Profils **Fun**, **Compétitif**, **Démo BUT**, **Perso** (durées, économie, power-ups, gunplay type CS avec spray / récupération de précision). |
| **Modes** | **Search & Destroy** (bombe, économie, prolongations) et **Deathmatch** ; killstreaks, héros, effets sur le display. |
| **Classement** | Persistance **SQLite** (`sql.js`), API REST + affichage in-game. |

---

## Architecture (vue d’ensemble)

- **Serveur** (Node.js, **Socket.io**) : logique métier, boucle **~60 TPS**, collisions, diffusion d’état.
- **Client display** (**Phaser 3**, Vite) : rendu carte, HUD, effets, lobby « grand écran ».
- **Client mobile** (HTML5, **Nipple.js**) : entrées tactiles → événements réseau.

Organisation **MVC** côté serveur + séparation **domain/app/infra** (Clean Architecture) : la logique métier tourne dans un **moteur pur** (testable sans Socket.io/DB) et l’I/O passe par des adaptateurs. Tableau détaillé des fichiers : [MAINTENANCE.md — Fichiers de configuration et de jeu](MAINTENANCE.md#fichiers-de-configuration-et-de-jeu-mvc).

| Zone | Rôle |
|------|------|
| `server/` | Modèles, moteur domaine (`server/domain/`), application (`server/app/`), adaptateurs I/O (`server/infra/`), Socket.io, SQLite |
| `client-display/` | Scènes Phaser (Boot, Lobby, Game), HUD, assets |
| `client-mobile/` | Connexion, manette virtuelle, sync avec la partie |
| `shared/` | Profils de partie et libellés partagés (ex. `gamePresets.js`) |
| `public/` | Hub statique, sprites partagés (`/characters`, `/objects`, …) |
| `assets/` | Previews cartes (`/map/`) et références design (radars, non HTTP) |
| `vendor/kenney/` | Packs Kenney (HTTP `/Kenney/`, tuiles `/tiles/`) |

---

## Prérequis

- **Node.js ≥ 20** ([nodejs.org](https://nodejs.org/))
- **npm** (fourni avec Node)

---

## Installation & lancement

```bash
git clone <url-de-ce-depot>.git
cd ZeroStrike
npm install
npm run build
npm start
```

Alternative **Docker** : `docker-compose up --build` — voir [INSTALL.md](INSTALL.md).

| URL locale | Usage |
|------------|--------|
| [http://localhost:3000/](http://localhost:3000/) | **Hub** — choix Grand écran / Manette |
| [http://localhost:3000/display](http://localhost:3000/display) | Affichage direct |
| [http://localhost:3000/mobile](http://localhost:3000/mobile) | Manette directe |
| [http://localhost:3000/api/leaderboard](http://localhost:3000/api/leaderboard) | API classement |

Depuis un autre appareil sur le **même réseau**, remplacez `localhost` par **l’IPv4 du PC** (voir [INSTALL.md](INSTALL.md)).

---

## Développement

```bash
# Terminal 1 — API + jeu
npm run dev

# Terminal 2 — Display (hot reload Vite)
npm run dev:display

# Terminal 3 — Mobile
npm run dev:mobile
```

```bash
# Tests unitaires (Node native runner)
npm test

# Même suite avec couverture (Node --experimental-test-coverage, résumé en fin de log)
npm run test:coverage

# Comme en CI : tests + build des clients Vite
npm run validate

# Comme en CI complète : validate + smoke Playwright (hub, /health, /display)
npm run ci:local

# Export Tiled JSON → grille ASCII 80×45 (voir docs/maps/TILED_DELIVERY_CDC.md)
npm run tiled-to-ascii -- chemin/vers/map.json -o grille.txt
```

### Qualité & CI

| Commande / fichier | Rôle |
|--------------------|------|
| [`docs/GUIDE_VALIDATION.md`](docs/GUIDE_VALIDATION.md) | Pas à pas : local, LAN, Playwright, Render |
| `npm run validate` | `npm test` + `npm run build` |
| `npm run ci:local` | `validate` + `npm run test:e2e` |
| `npm run test:coverage` | Tests unitaires avec couverture (même fichiers que `npm test`) |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Sur `main` / `master` et **pull_request** : `test:coverage` → jobs **e2e** (Playwright) et **build** (artefact `client-dist`) |
| [`.github/dependabot.yml`](.github/dependabot.yml) | PR hebdomadaires npm + GitHub Actions |

---

## Documentation

| Fichier | Contenu |
|---------|---------|
| [INSTALL.md](INSTALL.md) | Installation détaillée, Docker, dépannage, accès LAN |
| [MAINTENANCE.md](MAINTENANCE.md) | Config, logs, observabilité, tuning gameplay, flux des presets |
| [AUDIT_TECHNIQUE.md](AUDIT_TECHNIQUE.md) | Revue sécurité / réseau (point de vue durcissement) |
| [docs/GUIDE_VALIDATION.md](docs/GUIDE_VALIDATION.md) | Validation locale, CI, LAN, Render |
| [docs/maps/TILED_DELIVERY_CDC.md](docs/maps/TILED_DELIVERY_CDC.md) | Livraison cartes Tiled (80×45), gabarit d'archive, intégration ASCII |
| [docs/maps/TILED_NATIVE_RENDER_SPEC.md](docs/maps/TILED_NATIVE_RENDER_SPEC.md) | Carte `.tmj` : parse serveur + grille couleur `tiledDebugGrid` sur le display (sans PNG tileset) |
| [.env.example](.env.example) | Variables d’environnement optionnelles |

---

## Déploiement (ex. Render)

Le backend **n’utilise pas MongoDB** : classement = **SQLite** (`sql.js`). Fichier par défaut `data/leaderboard.db` ; variable **`DB_PATH`** pour un volume persistant (sinon perte possible au redéploiement sur hébergeur éphémère).

1. Pousser le dépôt sur **GitHub** et connecter [Render](https://render.com).
2. **Web Service** : **Build** `npm install && npm run build`, **Start** `npm start`, **Health Check Path** `/health` — ou **Blueprint** avec [`render.yaml`](render.yaml).
3. **Secrets à renseigner dans le dashboard** (ne pas les mettre dans le dépôt) : au minimum **`DISPLAY_PASSWORD`** si tu utilises le blueprint (`sync: false` dans `render.yaml`). Voir aussi [`.env.example`](.env.example).
4. Variables utiles : **`ALLOWED_ORIGINS`** (origines Socket.io, URL Render `https://…onrender.com`), **`GIPHY_API_KEY`** (optionnel), **`DB_PATH`** (volume disque pour SQLite), **`METRICS_TOKEN`** si `/api/metrics` est exposé, **`TRUST_PROXY`** (souvent `1` derrière le proxy Render).
5. URLs typiques : `https://<service>.onrender.com/` (hub), `/display`, `/mobile`, `/api/leaderboard`.  
6. **Plan gratuit** : le service peut se mettre en veille ; premier hit ~30 s.

Checklist détaillée post-déploiement : [`docs/GUIDE_VALIDATION.md` § 4](docs/GUIDE_VALIDATION.md).

MongoDB / Mongoose **ne font pas partie** du projet (aucune dépendance).

---

## Stack

| Couche | Technos |
|--------|---------|
| Serveur | Node.js (ESM), Express, Socket.io v4, sql.js |
| Display | Phaser 3, Vite |
| Mobile | HTML5, CSS, Nipple.js |
| Ops | Docker Compose, GitHub Actions |

---

## Classement & données

Stats persistées dans **`data/leaderboard.db`** par défaut (`DB_PATH` ou `:memory:` pour les tests — voir [.env.example](.env.example)).  
API : `GET /api/leaderboard`, `GET /api/leaderboard/player/:name`, etc.

---

## Projet étudiant & crédits

Développé dans un cadre **BUT Informatique** (parcours réseaux / déploiement / sécurité) — objectif : mise en œuvre concrète de **TCP/IP**, **WebSocket**, **séparation MVC**, et **expérience utilisateur** sur grand écran + mobiles.

Assets graphiques tiers (sprites, packs) restent soumis à **leurs licences** respectives (dossiers type `kenney_*` si présents, voir fichiers `License.txt` associés).

---

## Licence

Ajoutez un fichier `LICENSE` à la racine (ex. MIT) si vous publiez le code en open source ; sinon respectez les règles de votre établissement pour un dépôt « projet étudiant ».
