# Zero Strike — Manuel de maintenance

## Redémarrage du serveur

- **Lancement manuel** : arrêter le processus (Ctrl+C dans le terminal) puis relancer `npm start` (après un éventuel `npm run build` si le code des clients a changé).
- **Docker** : `docker-compose down` puis `docker-compose up --build` (ou `docker-compose up -d` pour lancer en arrière-plan).

---

## Logs

- Les messages du serveur s’affichent dans la **console** où `npm start` (ou `docker-compose up`) a été lancé.
- Exemples de logs utiles :
  - `[Display] Client connecté: <id>` — un affichage s’est connecté
  - `[Mobile] Joueur connecté: <id>` — un joueur mobile s’est connecté
  - Erreurs Node (stack traces) en cas de crash

Il n’y a pas de fichiers de log par défaut ; pour les conserver, rediriger la sortie (ex. `npm start > server.log 2>&1`) ou utiliser un outil de gestion de processus (PM2, etc.).

---

## Fichiers de configuration et de jeu (MVC)

| Fichier / dossier | Rôle |
|-------------------|------|
| `server/models/Map.js` | Carte (dimensions, murs, sites de bombe). Modifier pour changer la géométrie (ex. 1920×1080). `server/data/map.js` réexporte pour compatibilité. |
| `server/config/constants.js` | Constantes de partie : `ROUND_DURATION`, `BOMB_TIMER`, `SPAWN_DEF`/`SPAWN_ATT`, `DEFUSE_RADIUS`, `FIRE_COOLDOWN_MS`. |
| `server/models/Player.js` | Modèle joueur (vitesse, rayon, munitions par défaut). |
| `server/models/Projectile.js` | Modèle projectile (vitesse, dégâts). |
| `server/services/GameService.js` | Logique de partie (rounds, bombe, scores). |
| `server/services/PlayerService.js` | Gestion des joueurs (spawn, déplacement, collisions). |
| `server/services/ProjectileService.js` | Gestion des projectiles (création, collisions). |
| `public/` | Assets servis tels quels : images (ex. `LobbyImage.png`), vidéo (ex. `lobby_bg.mp4`), `characters/` pour les sprites. |
| `client-display/`, `client-mobile/` | Code des clients ; après modification, refaire `npm run build` puis redémarrer le serveur. |

---

## Mises à jour des dépendances

- Voir les mises à jour disponibles : `npm outdated`
- Mettre à jour (dans les limites du `package.json`) : `npm update`
- Après mise à jour, relancer un build et des tests :  
  `npm run build` puis `npm start`

Pour une mise à jour majeure (ex. nouvelle version de Phaser ou Socket.io), modifier les versions dans `package.json` puis exécuter `npm install` et vérifier que le jeu et le build fonctionnent.

---

## Modifications courantes

### Changer le port du serveur

- Variable d’environnement : `PORT=8080 npm start`
- Ou dans le code : `server/index.js` (constante ou `process.env.PORT`).

### Changer la carte ou la résolution

- Éditer `server/models/Map.js` (coordonnées des murs et des bomb sites).
- Les clients Display et le serveur utilisent la même résolution logique (1920×1080) ; si la carte change, les spawns dans `server/config/constants.js` et la logique dans `server/services/GameService.js` peuvent être à ajuster.

### Ajouter des assets (images, vidéos)

- Placer les fichiers dans `public/` (ou sous-dossiers, ex. `public/characters/`).
- Ils sont servis à la racine (ex. `http://localhost:3000/lobby_bg.mp4`). Adapter les chemins dans le code des clients si besoin.

### Rebuild après modification du code client

```bash
npm run build
```

Puis redémarrer le serveur. En développement, `npm run dev:display` et `npm run dev:mobile` rechargent automatiquement sans rebuild manuel.

---

## Sauvegarde et déploiement

- Pour sauvegarder l’état du projet : versionner le code (Git) et ne pas committer `node_modules` ni les fichiers sensibles.
- Pour déployer sur une autre machine : suivre le [manuel d’installation](INSTALL.md) (Node.js + `npm install`, `npm run build`, `npm start`, ou Docker).
- Les parties ne sont pas persistées : à chaque redémarrage du serveur, l’état du jeu est réinitialisé.
