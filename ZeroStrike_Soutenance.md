# ZeroStrike — Trame de soutenance (BUT Informatique, 15 avril)

> Format “slides-ready” : phrases courtes, 3–6 bullets max par slide.  
> **Durée visée** : ~5–6 min au total.  
> **Règle** : chaque section ci-dessous se termine par un pied de page `[Nom du présentateur]`.

---

## 1) Introduction et Game Design (2 premières minutes)

### Slide 1 — Titre & promesse
- **ZeroStrike** : FPS tactique **local** (LAN) jusqu’à **40 joueurs**
- **1 écran = 1 arène**, **1 smartphone = 1 manette**
- Mode principal : **Search & Destroy (SND)** (planter/défuser)
- Mode alternatif : **Deathmatch (DM)**

_Pied de page : [Nom du présentateur]_

### Slide 2 — Univers & objectif (vulgarisé)
- Inspiration : “SND” type FPS compétitif (objectif > score)
- **Attaque (T)** : planter la bombe, protéger jusqu’à explosion
- **Défense (CT)** : empêcher le plant / **défuser** avant la fin du timer
- “Fun factor” : héros/compétences + killstreaks (selon preset)

_Pied de page : [Nom du présentateur]_

### Slide 3 — Boucle de jeu (simple à comprendre)
- **Lobby** : rejoindre, choisir équipe, voter la map
- **Buy phase** : acheter armes / choisir héros
- **Action phase** : déplacements, tirs, bombe, objectifs
- **Round end** : score + économie, puis round suivant

_Pied de page : [Nom du présentateur]_

### Slide 4 — Originalité technique (ce qui vous distingue)
- **Architecture 3 clients** :
  - **Serveur Node.js authoritative** (décide la vérité : positions/dégâts)
  - **Display Phaser 3** : rendu grand écran / HUD / lobby
  - **Mobile HTML/JS** : joysticks (nipplejs) + boutons → “manette”
- **Temps réel** via **Socket.io** : événements + état synchronisé
- **Maps** : support **Tiled (.tmj)** en **80×45** (grille 24×24 px) + fallback ASCII
- **API classement** `/api/leaderboard` (SQLite via `sql.js`)

_Pied de page : [Nom du présentateur]_

### Slide 5 — “Comment ça marche” (sans jargon)
- Les téléphones envoient **des intentions** (ex. “je veux avancer à 70% vers l’est”)
- Le serveur calcule : **collisions**, **dégâts**, **score**, **phase**, **bombe**
- L’écran reçoit l’état (joueurs/projectiles) et **affiche** en continu
- Avantage : plus robuste en LAN et **limite la triche** (le client ne “téléporte” pas)

_Pied de page : [Nom du présentateur]_

---

## 2) Planification et Gestion de projet (2 minutes suivantes)

### Slide 6 — Organisation (TP4E-G1)
> À adapter avec vos vrais noms/parts. Objectif : “qui fait quoi” clair et non redondant.

- **Backend gameplay** (réseau, règles SND/DM, bombe, économie) : [Nom]
- **Display Phaser** (HUD, lobby, rendu, effets) : [Nom]
- **Mobile controller** (joysticks, UX, shop, ready) : [Nom]
- **Maps / Tiled** (tmj/tsx, parsing, tests) : [Nom]
- **DevOps / Render / Docker** : [Nom]
- **Tests & qualité** (scripts, sécurité HTTP, audit) : [Nom]

_Pied de page : [Nom du présentateur]_

### Slide 7 — Planning (exemple crédible)
- Semaine 1 : socle serveur + sockets + lobby minimal
- Semaine 2 : display jouable + mobile joystick + déplacements/collisions
- Semaine 3 : tirs/projectiles + bombe + scoreboard + économie
- Semaine 4 : maps (Tiled), polish UX, déploiement Render/Docker, bugfix

_Pied de page : [Nom du présentateur]_

### Slide 8 — Problèmes techniques réels rencontrés (et corrigés)
- **Build “ça marche en local mais pas en prod”**
  - Vite/Rollup : import font `@fontsource/teko` non résolu → build cassé si dépendance manquante
- **Render/Docker : mauvais chemin d’assets**
  - `COPY map` alors que le repo utilise `maps/` et `assets/served/map` → build Render en échec
- **Gameplay : spawn/contrôles/économie**
  - Spawns pouvant tomber sur des obstacles (collisions au spawn)
  - Joystick inversé (convention d’axes/angle)
  - Économie désynchronisée (prix héros côté mobile ≠ serveur) + pas de plafond
- **Host display** (UX)
  - “Lancer la partie” fonctionne seulement sur l’onglet display hôte → besoin de feedback

_Pied de page : [Nom du présentateur]_

### Slide 9 — Problèmes humains (et solutions)
> Objectif : rester pro, factuel, pas “drama”.

- Synchronisation à distance : “deux PCs, branches, Render sur `main`”
- Répartition du temps : dev UI vs gameplay vs maps
- Stratégie de résolution :
  - règles de commit (messages clairs)
  - checklist “build + redémarrage”
  - tests `npm test` avant push

_Pied de page : [Nom du présentateur]_

### Slide 10 — Qualité / architecture / “gestion mémoire” (adapté à Node/JS)
- **Séparation des responsabilités**
  - `server/index.js` : HTTP + sockets + sécurité + routes statiques
  - `server/controllers/*` : handlers Socket.io (display/mobile)
  - **Domaine** : `server/domain/GameEngine.js` (logique pure), orchestré par `GameApp`
- **Performance**
  - Boucle “60 TPS” : si surcharge → logs “ticks abandonnés” (comportement attendu en free tier)
  - Côté display : éviter accumulations de `Graphics` (corrigé dans l’audit)
- **Mémoire (JS)**
  - éviter d’empiler des sprites/Graphics : on **clear/destroy** avant de redessiner
  - limiter les grosses allocations (textures, vidéos) et préférer assets streamés

_Pied de page : [Nom du présentateur]_

---

## 3) Transition vers la Démo

### Slide 11 — Intro démo (10–15 s)
- “On va lancer une partie en conditions réelles : **1 écran + 3 téléphones**.”
- “Vous verrez : connexion, vote map, buy phase, action (tirs), et fin de round.”

_Pied de page : [Nom du présentateur]_

### Slide 12 — Script de démo (très court, sans stress)
- Ouvrir **Display** : `/display`
- 2–4 joueurs ouvrent **Mobile** : `/mobile` (même réseau / URL Render)
- Vote map → **Start game**
- **Buy phase** : achat arme / héros (1 exemple)
- **Action** : 1 kill + HUD + score + (option) plant/défuse

_Pied de page : [Nom du présentateur]_

---

## Annexes (pour préparer, pas forcément sur slides)

### A) Commandes “démo” (au cas où)
```bash
npm install
npm run build
npm start
```
- Display : `http://localhost:3000/display`
- Mobile : `http://IP_DU_PC:3000/mobile`

### B) Points à vérifier avant de passer devant le jury
- 1 seul onglet `/display` (host)
- Téléphones sur le même Wi‑Fi (ou Render stable)
- `npm run build` fait avant `npm start`
- Map vote OK, assets chargés (pas d’erreur BootScene loaderror)

