# Audit technique — Zero Strike

**Date :** 16 mars 2025  
**Version :** 1.0.0  
**Auditeur :** Senior Software Engineer

---

## 1. Vue d’ensemble du projet

### 1.1 Architecture

Zero Strike est un jeu de tir tactique multijoueur local (jusqu’à 40 joueurs) inspiré de Call of Duty (Search & Destroy). L’architecture est **client-serveur authoritative** :

- **Serveur Node.js** : logique de jeu, physique, état des rounds, WebSockets
- **Client Display** : grand écran (Phaser 3), lobby et rendu de la partie
- **Client Mobile** : smartphones comme manettes (HTML/CSS/JS, nipplejs pour les joysticks)

```
┌─────────────────────────────────────────────────────────────────┐
│                    Express + Socket.io                           │
│         /display  │  /mobile  │  /api/leaderboard  │  /health    │
└────────────────────────────┬────────────────────────────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        ▼                    ▼                    ▼
┌───────────────┐   ┌────────────────┐   ┌──────────────────┐
│ DisplayCtrl   │   │ MobileController│   │ Leaderboard API  │
└───────┬───────┘   └────────┬───────┘   └────────┬─────────┘
        │                    │                     │
        └────────────────────┼─────────────────────┘
                             ▼
                    ┌────────────────┐
                    │  GameService   │
                    │  (60 TPS loop) │
                    └────────┬───────┘
                             │
    ┌────────────┬───────────┼───────────┬──────────────┐
    ▼            ▼           ▼           ▼              ▼
PlayerSvc  ProjectileSvc  HeroSvc  KillstreakSvc  SQLite (sql.js)
```

### 1.2 Technologies

| Composant | Stack |
|-----------|-------|
| Serveur | Node.js 20+, Express 4.18, Socket.io 4.7 |
| Base de données | sql.js (SQLite in-memory/disk) |
| Display | Phaser 3.70, Vite 7 |
| Mobile | Vanilla JS, nipplejs 0.10, Vite 7 |
| Build | Vite (ESM) |

### 1.3 Structure des dossiers

```
ZeroStrike/
├── server/                 # Backend
│   ├── config/constants.js
│   ├── controllers/        # DisplayController, MobileController
│   ├── database/           # LeaderboardService, schema
│   ├── managers/           # PowerUpManager (GameManager)
│   ├── models/             # Player, Projectile, Weapon, Heroes, Maps
│   ├── services/           # GameService, PlayerService, ProjectileService, etc.
│   ├── state/              # RoundStateMachine
│   ├── utils/physics.js
│   └── index.js            # Point d'entrée serveur
├── client-display/         # Phaser (grand écran)
│   ├── scenes/             # BootScene, LobbyScene, GameScene
│   ├── services/SocketService.js
│   └── main.js
├── client-mobile/          # Manette smartphone
│   ├── js/controllers/     # JoinController, GameController
│   ├── js/services/SocketService.js
│   └── main.js
├── public/                 # Assets statiques partagés
├── map/                    # Radars / backgrounds des cartes
├── data/                   # leaderboard.db (SQLite)
├── tests/                  # gameLogic, leaderboard, physics
└── package.json
```

### 1.4 Points d’entrée

| Composant | Fichier | Rôle |
|-----------|---------|------|
| Serveur | `server/index.js` | Express, Socket.io, boucle 60 TPS, routes statiques |
| Display | `client-display/main.js` | Phaser.Game → BootScene → LobbyScene / GameScene |
| Mobile | `client-mobile/main.js` | JoinController, orientation paysage |
| Tests | `node --test tests/**/*.test.js` | Tests unitaires |

---

## 2. Détection de bugs

### 2.1 Critique — Accumulation de strokes sur les cartes de vote (Display)

**Fichier :** `client-display/scenes/LobbyScene.js`  
**Lignes :** 630–656

`refreshMapBlockSelection()` est appelé à chaque `state_update` (~30 Hz). À chaque appel, il exécute `block.bg.lineStyle()` et `block.bg.strokeRect()` sur l’objet `Graphics` Phaser. Les commandes de dessin s’accumulent, ce qui provoque :

- Épaississement progressif des bordures
- Dégradation des performances à long terme

**Correction proposée :** Utiliser un objet `Graphics` séparé pour la bordure « en tête » :

```javascript
// Dans _drawMapCard, ajouter :
block.leadingBorder = this.add.graphics().setDepth(51);

// Dans refreshMapBlockSelection, remplacer :
if (block.bg && !block.isRandom) {
  block.bg.lineStyle(isLeading ? 2 : 1, block.accentColor, isLeading ? 0.8 : 0.2);
  block.bg.strokeRect(block.x, block.y, block.w, block.h);
}
// Par :
if (block.leadingBorder && !block.isRandom) {
  block.leadingBorder.clear();
  if (isLeading) {
    block.leadingBorder.lineStyle(2, block.accentColor, 0.8);
    block.leadingBorder.strokeRect(block.x, block.y, block.w, block.h);
  }
}
```

### 2.2 Critique — `force_lobby` sans vérification display host

**Fichier :** `server/controllers/DisplayController.js`  
**Lignes :** 21–23

Tout client connecté au namespace `/display` peut émettre `force_lobby` et retourner la partie au lobby. Le mobile vérifie `hostId`, mais le display ne vérifie pas `displayHostId`.

**Correction :**

```javascript
socket.on('force_lobby', () => {
  if (socket.id !== gameService.displayHostId) return;
  gameService.forceBackToLobby(socket.id);
});
```

### 2.3 Moyen — Risque de crash si `voteCounts` undefined

**Fichier :** `client-display/scenes/LobbyScene.js`  
**Ligne :** 613

```javascript
const total = Math.max(1, Object.values(voteCounts).reduce((s, v) => s + (v || 0), 0));
```

Si `voteCounts` est `undefined`, `Object.values()` lève une erreur. Le handler `state_update` utilise `state.voteCounts` sans vérification préalable.

**Correction :**

```javascript
const voteCounts = voteCounts || {};
const total = Math.max(1, Object.values(voteCounts).reduce((s, v) => s + (v || 0), 0));
```

### 2.4 Faible — `syncLobbyMapCards` et éléments DOM potentiellement absents

**Fichier :** `client-mobile/js/controllers/GameController.js`  
**Fonction :** `syncLobbyMapCards`

Si `voteCountDust`, `voteCountAscension` ou `voteCountRandom` sont `null` (IDs modifiés dans le HTML), `countEl.textContent = ...` échoue. La fonction est appelée à `initButtons` sans `voteCounts` initial, et `voteCounts` peut être `undefined` dans `lobby_state`.

**Correction :** Vérifier `countEl` avant de l’utiliser et gérer `voteCounts` undefined :

```javascript
if (countEl) countEl.textContent = String(n);
// Et dans lobby_state : syncLobbyMapCards(voteCounts || {});
```

### 2.5 Faible — `get_context` sans vérification de phase

**Fichier :** `server/services/GameService.js`  
**Méthode :** `sendContextToMobile`

`get_context` est appelé toutes les 500 ms en phase ACTION. Si le client continue d’émettre après un changement de phase, le serveur répond toujours. Pas de bug critique, mais charge inutile.

---

## 3. Qualité du code

### 3.1 Duplication

- **GameService** : `_emitPlayerUpdate` et `buildState` sont appelés à de nombreux endroits ; des helpers plus ciblés pourraient réduire la duplication.
- **Logique de sanitisation** : `sanitizeName` dans `LeaderboardService` et logique similaire dans `GameService.onPlayerJoin` ; centraliser dans un utilitaire partagé.

### 3.2 Fonctions complexes

- **GameService.tick()** : ~200 lignes, gère plusieurs phases, bombe, power-ups, killstreaks. À découper en `tickBuyPhase`, `tickActionPhase`, `tickRoundEnd`.
- **GameScene.onStateUpdate()** : mise à jour de nombreux joueurs, projectiles, HUD. Extraire des sous-fonctions (`updatePlayers`, `updateProjectiles`, etc.).

### 3.3 Conventions de nommage

- Globalement cohérent (`camelCase`, `PascalCase` pour les classes).
- `PowerUpManager` dans `GameManager.js` : nom de fichier trompeur.

### 3.4 Recommandations

- Extraire les constantes magiques (ex. `0.35` pour LERP dans GameScene) dans des constantes nommées.
- Documenter les types JSDoc pour les fonctions publiques des services.

---

## 4. Optimisation des performances

### 4.1 Broadcast state à 30 Hz

- `broadcastState()` sérialise tout l’état à chaque tick. Avec 40 joueurs, le payload est volumineux.
- **Piste :** diff uniquement des changements (delta) pour les joueurs/projectiles.

### 4.2 Réaffectation répétée

- **PlayerService.getAll()** : `Array.from(players.values())` à chaque appel si le cache est invalidé. Le cache est déjà utilisé ; vérifier qu’il n’est pas invalidé trop souvent.
- **GameScene** : `this.players = new Map()` puis recréation à chaque `state_update`. Utiliser `Map` avec mise à jour incrémentale.

### 4.3 Appels bloquants

- **LeaderboardService.save()** : `writeFileSync` à chaque kill/plant/defuse. En partie intense, cela peut bloquer.
- **Piste :** bufferiser les écritures et sauvegarder toutes les 100 ms ou toutes les N modifications.

### 4.4 Exemple d’optimisation

```javascript
// LeaderboardService.save() — débouncer
let saveScheduled = false;
function save() {
  if (IS_IN_MEMORY) return;
  if (saveScheduled) return;
  saveScheduled = true;
  setImmediate(() => {
    try {
      writeFileSync(DB_PATH, getDb().export());
    } catch (e) {
      console.error('[Leaderboard] save failed', e.message);
    } finally {
      saveScheduled = false;
    }
  });
}
```

---

## 5. Audit de sécurité

### 5.1 CORS Socket.io

**Fichier :** `server/index.js`  
**Ligne :** 38

```javascript
cors: { origin: '*' }
```

En production, restreindre l’origine :

```javascript
cors: { origin: process.env.ALLOWED_ORIGINS?.split(',') || ['https://zerostrike.onrender.com'] }
```

### 5.2 API Leaderboard

- `orderBy` : whitelisté dans `LeaderboardService.getLeaderboard` — OK.
- `limit` : borné par `Math.min(..., 100)` — OK.
- `req.params.name` : passé à `decodeURIComponent` puis `sanitizeName` — OK.

### 5.3 Variables d’environnement

- `.env` : absent du repo (`.gitignore`) — OK.
- Pas de `.env.example` : documenter les variables attendues (PORT, HOST, DB_PATH, DEBUG, etc.).

### 5.4 Sanitisation des entrées

- **Nom joueur** : suppression de `<>"'&`, limitation à 24 caractères — OK.
- **mapId** : vérifié dans `MAP_LIST` ou `'random'` — OK.
- **weaponId** : vérifié dans `WEAPONS` — OK.

### 5.5 Injection SQL

- **LeaderboardService** : `run()` avec paramètres préparés ; `orderBy` whitelisté ; `limit` numérique — OK.
- Tests d’injection existants dans `leaderboard.test.js`.

---

## 6. Revue d’architecture

### 6.1 Points forts

- Séparation claire Display / Mobile / Serveur.
- GameService centralisé et authoritative.
- RoundStateMachine pour les transitions d’état.
- Tests unitaires pour physique, leaderboard et logique de jeu.

### 6.2 Couplage

- **GameService** : dépend de nombreux services (Player, Projectile, Hero, Killstreak, PowerUp, Leaderboard). Un God Object difficile à tester en isolation.
- **Piste :** extraire des modules (RoundManager, BombManager, PowerUpManager déjà utilisé) et injecter les dépendances.

### 6.3 Abstractions

- `PowerUpManager` dans `GameManager.js` : nom de fichier trompeur. Renommer en `PowerUpManager.js` ou déplacer le contenu.

### 6.4 Scalabilité

- Architecture monolithique adaptée à un jeu local (LAN). Pour du cloud, envisager un scaling horizontal avec Redis pour l’état partagé.

---

## 7. Dépendances et configuration

### 7.1 Dépendances

| Package | Version | Risque |
|---------|---------|--------|
| express | ^4.18.2 | OK, maintenance active |
| socket.io | ^4.7.2 | OK |
| sql.js | ^1.11.0 | OK |
| nipplejs | ^0.10.0 | OK |
| phaser | ^3.70.0 | OK |
| vite | ^7.3.1 | OK |
| sharp | ^0.33.0 | OK |
| dotenv | ^17.3.1 | OK |

### 7.2 Configuration

- **Vite** : proxy configuré pour les devs (display, mobile).
- **Dockerfile** : multi-stage, build puis production.
- **docker-compose** : volume `public` en lecture seule.

### 7.3 Recommandations

- Exécuter `npm audit` régulièrement.
- Créer `.env.example` avec PORT, HOST, DB_PATH, DEBUG, NODE_ENV.

---

## 8. Couverture des tests

### 8.1 Tests existants

| Fichier | Couverture |
|---------|------------|
| `physics.test.js` | segmentRectCollision, circleCollision, aabbCollision, normalizeAngle |
| `leaderboard.test.js` | init, recordKill, recordRoundResult, getPlayerStats, injection SQL |
| `gameLogic.test.js` | RoundStateMachine, KillstreakService, sanitisation nom |

### 8.2 Tests manquants

- **GameService** : `onPlayerJoin`, `onInputMove`, `updateSettings`, `startGameWithVote`.
- **ProjectileService** : collisions, création de projectiles.
- **PlayerService** : `updateInputMove`, `updatePosition`.
- **PowerUpManager** : spawn, expiration.
- **Tests E2E** : flux complet (join → lobby → partie → fin de round).

### 8.3 Exemple de test utile

```javascript
// tests/gameService.test.js
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

describe('GameService.updateSettings', () => {
  let gameService;
  beforeEach(() => {
    // Mock displayNamespace, mobileNamespace
    gameService = new GameService(mockDisplay, mockMobile);
    gameService.init();
  });

  it('rejette roundsToWin hors limites', () => {
    const before = gameService.settings.roundsToWin;
    gameService.updateSettings({ roundsToWin: 999 });
    assert.equal(gameService.settings.roundsToWin, before);
  });

  it('accepte roundsToWin dans [1, 15]', () => {
    gameService.updateSettings({ roundsToWin: 5 });
    assert.equal(gameService.settings.roundsToWin, 5);
  });
});
```

---

## 9. Opportunités de refactorisation

| Priorité | Description | Impact |
|----------|-------------|--------|
| High | Vérifier `displayHostId` dans `force_lobby` (DisplayController) | Sécurité |
| High | Corriger accumulation de strokes (LobbyScene) | Performance / UX |
| High | Débouncer `LeaderboardService.save()` | Performance |
| Medium | Restreindre CORS en production | Sécurité |
| Medium | Découper `GameService.tick()` en sous-fonctions | Maintenabilité |
| Medium | Renommer `GameManager.js` → `PowerUpManager.js` | Clarté |
| Low | Créer `.env.example` | Documentation |
| Low | Centraliser `sanitizeName` dans un utilitaire | DRY |
| Low | Ajouter JSDoc aux services | Documentation |

---

## 10. Plan d’action priorisé

### Phase 1 — Urgent (1–2 jours)

1. **Corriger DisplayController.force_lobby** : ajouter la vérification `displayHostId`.
2. **Corriger LobbyScene refreshMapBlockSelection** : utiliser un `Graphics` séparé pour la bordure « en tête ».
3. **Débouncer LeaderboardService.save()** : éviter les appels bloquants répétés.

### Phase 2 — Court terme (1 semaine)

4. **Restreindre CORS** : configurer `ALLOWED_ORIGINS` en production.
5. **Protéger contre voteCounts undefined** : dans `LobbyScene.updateMapVoteCounts` et `GameController.syncLobbyMapCards`.
6. **Créer `.env.example`** : documenter PORT, HOST, DB_PATH, DEBUG, NODE_ENV.

### Phase 3 — Moyen terme (2–4 semaines)

7. **Refactoriser GameService.tick()** : extraire `tickBuyPhase`, `tickActionPhase`, `tickRoundEnd`.
8. **Tests GameService** : `updateSettings`, `onPlayerJoin`, `onInputMove`.
9. **Renommer GameManager.js** : `PowerUpManager.js` ou déplacer le contenu.

### Phase 4 — Long terme

10. **Optimisation broadcast** : diff d’état au lieu de full state.
11. **Tests E2E** : flux complet avec Playwright ou équivalent.
12. **Documentation** : JSDoc sur les services principaux.

---

*Rapport généré à des fins d’audit technique. Les corrections proposées sont des recommandations et doivent être validées avant implémentation.*
