/**
 * GameService — Noyau de logique de partie.
 *
 * Responsabilités :
 *   - Cycle de vie de la partie (LOBBY → BUY_PHASE → ACTION_PHASE → ROUND_END → MATCH_OVER)
 *   - Gestion des rounds, de la bombe, des scores et du kill feed
 *   - Orchestration de PlayerService, ProjectileService, PowerUpManager
 *   - Killstreaks (bombardement, mini-drones, drone tueur)
 *   - Système de héros (sélection, verrouillage, pouvoirs actifs)
 *   - Persistance des stats via LeaderboardService (SQLite)
 *
 * Convention :
 *   - Méthodes préfixées `on` → handlers d'événements Socket.io
 *   - Méthodes préfixées `tick` → appelées à 60 TPS par GameLoopService
 *   - Méthodes préfixées `_` → utilitaires internes
 */
import { PlayerService } from './PlayerService.js';
import { ProjectileService } from './ProjectileService.js';
import { getMapData, MAP_LIST } from '../models/Map.js';
import { getWeapon, WEAPONS } from '../models/Weapon.js';
import { PowerUpManager } from '../managers/GameManager.js';
import { getHero } from '../models/Heroes.js';
import {
  ROUND_DURATION, BUY_PHASE_DURATION, ROUND_END_DURATION,
  BOMB_TIMER, DEFUSE_RADIUS, MONEY_WIN, MONEY_LOSS, MONEY_KILL, ROUNDS_TO_WIN,
  KILLSTREAK_BOMBARDMENT, KILLSTREAK_DOGS, KILLSTREAK_DRONE,
  BOMBARDMENT_RADIUS, BOMBARDMENT_DAMAGE, BOMBARDMENT_DELAY_MS,
  STREAK_DOGS_COUNT, STREAK_DOGS_SPEED, STREAK_DOGS_DAMAGE, STREAK_DOGS_BITE_COOLDOWN_MS, STREAK_DOGS_LIFETIME_SEC,
  STREAK_MINI_DRONE_HP, STREAK_DRONE_SPEED, STREAK_DRONE_DAMAGE, STREAK_DRONE_FIRE_COOLDOWN_MS, STREAK_DRONE_LIFETIME_SEC, STREAK_DRONE_RADIUS, STREAK_DRONE_HP,
  PLAYER_MAX_HEALTH,
  GOJO_FREEZE_DURATION_MS, GOJO_VIOLET_DAMAGE, GOJO_VIOLET_RADIUS, GOJO_VIOLET_SPEED,
  SUKUNA_ZONE_RADIUS, SUKUNA_ZONE_DURATION_SEC, SUKUNA_ZONE_DPS,
  TOJI_SPEED_MULT,
  JOTARO_DASH_DIST, JOTARO_STUN_RADIUS, JOTARO_STUN_DURATION_MS,
  JOTARO_WARUDO_RADIUS, JOTARO_WARUDO_DURATION_MS,
  DIO_WARUDO_DURATION_MS, DIO_KNIFE_COUNT,
  NARUTO_CLONE_COUNT, NARUTO_CLONE_SPEED, NARUTO_CLONE_LIFETIME_SEC,
  NARUTO_CLONE_EXPLODE_RADIUS, NARUTO_CLONE_EXPLODE_DAMAGE,
  NARUTO_RASENGAN_DAMAGE, NARUTO_RASENGAN_SPEED, NARUTO_RASENGAN_RADIUS,
  ITACHI_FLAME_COUNT, ITACHI_FLAME_RADIUS, ITACHI_FLAME_DURATION_SEC, ITACHI_FLAME_DPS,
  ITACHI_REVERSE_RADIUS, ITACHI_REVERSE_DURATION_MS,
  GOKU_LASER_DAMAGE, GOKU_LASER_WIDTH,
  KILLUA_GODSPEED_DURATION_MS, KILLUA_TRAIL_RADIUS, KILLUA_TRAIL_DAMAGE, KILLUA_TRAIL_LIFETIME_MS,
  KILLUA_PALM_RADIUS, KILLUA_PALM_DAMAGE, KILLUA_PALM_STUN_MS,
  LUFFY_EMP_RADIUS, LUFFY_EMP_DURATION_MS,
  LUFFY_GEAR5_DURATION_MS, LUFFY_GEAR5_RADIUS_MULT
} from '../config/constants.js';
import * as LeaderboardService from '../database/LeaderboardService.js';

const COUNTDOWN_SEC = 5;
const MAP_REVEAL_DELAY_MS = 2500;
const MATCH_OVER_DELAY_MS = 10000;

export class GameService {
  constructor(displayNamespace, mobileNamespace) {
    this.displayNamespace = displayNamespace;
    this.mobileNamespace = mobileNamespace;
    this.playerService = new PlayerService();
    this.projectileService = new ProjectileService(this.playerService);
    this.stats = LeaderboardService;
    this.currentMapId = 'dust_strike';
    this.currentMapData = null;
    this.walls = [];
    this.powerUpManager = null;
    this.displayConnected = false;
    this.roundState = 'LOBBY'; // LOBBY | BUY_PHASE | ACTION_PHASE | ROUND_END | MATCH_OVER
    this.phaseTime = 0;   // compte à rebours de la phase courante (s)
    this.roundTime = ROUND_DURATION;
    this.bomb = null;
    this.scores = { DEF: 0, ATT: 0 };
    this.killFeed = [];
    this.votes = new Map(); // socketId -> mapId
    this._countdownTimeout = null;
    /** Killstreaks */
    this.streakDogs = [];      // { id, x, y, ownerId, ownerTeam, lastBiteAt, spawnAt }
    this.streakDrone = null;   // { id, x, y, ownerId, ownerTeam, targetId, lastShotAt, spawnAt }
    this.pendingBombardment = null; // { x, y, ownerId, ownerTeam, impactAt }
    this._streakEntityId = 0;

    // Paramètres dynamiques de partie (surchargent les constantes si définis)
    this.settings = {
      mode: 'SND', // 'SND' (Search & Destroy) ou 'DM' (Deathmatch)
      roundsToWin: ROUNDS_TO_WIN,
      roundDuration: ROUND_DURATION,
      buyPhaseDuration: BUY_PHASE_DURATION,
      bombTimer: BOMB_TIMER,
      startingMoney: 2500,
      moneyWin: MONEY_WIN,
      moneyLoss: MONEY_LOSS,
      moneyKill: MONEY_KILL,
      enablePowerUps: true
    };

    // Stats de manche (pour le mode Deathmatch)
    this.roundKills = { ATT: 0, DEF: 0 };
    this.hostId = null;
    /** ID du premier socket /display connecté — seul lui peut lancer/configurer la partie */
    this.displayHostId = null;
    /** Héros verrouillés pour la manche courante : heroId -> playerId */
    this.lockedHeroes = {};
    /** Zones de héros (ex. Sukuna) actives : DoT de zone */
    this.heroZones = [];
    this._autoResetTimeout = null;
    /** Handles des setTimeout de respawn — pour annulation sur forceBackToLobby */
    this._respawnTimeouts = new Set();
    /** Entités héros IA */
    this.narutoClones  = []; // { id, x, y, ownerId, ownerTeam, spawnAt, health }
    this.killuaTrails  = []; // { id, x, y, expiresAt, ownerId, ownerTeam }
    this._heroEntityId = 0;
  }

  init() {
    this.currentMapData = getMapData(this.currentMapId);
    this.walls = this.currentMapData.walls || [];
    this.powerUpManager = new PowerUpManager(this.displayNamespace, this.currentMapData);
    this.roundKills = { ATT: 0, DEF: 0 };
  }

  onDisplayConnect(socket) {
    this.displayConnected = true;
    if (!this.displayHostId) {
      this.displayHostId = socket.id;
      console.log('[GameService] Display hôte enregistré:', socket.id);
    }
    socket.emit('map_data', { walls: this.walls, bombSites: this.currentMapData.bombSites || [] });
    socket.emit('state_update', this.buildState());
  }

  getVoteCounts() {
    const counts = {};
    for (const m of MAP_LIST) counts[m.id] = 0;
    counts.random = 0;
    for (const mapId of this.votes.values()) {
      if (counts[mapId] !== undefined) counts[mapId]++;
    }
    return counts;
  }

  onVoteMap(socketId, mapId) {
    if (this.roundState !== 'LOBBY') return;
    const valid = MAP_LIST.some(m => m.id === mapId) || mapId === 'random';
    if (valid) {
      this.votes.set(socketId, mapId);
      this.broadcastState();
    }
  }

  async startGameWithVote() {
    if (this.roundState !== 'LOBBY') return;
    if (this._countdownTimeout) return;

    const emitCountdown = async (n) => {
      this.displayNamespace.emit('countdown', n);
      if (n > 0) {
        this._countdownTimeout = setTimeout(() => emitCountdown(n - 1), 1000);
      } else {
        this._countdownTimeout = null;
        const counts = this.getVoteCounts();
        const ids = [...MAP_LIST.map(m => m.id), 'random'];
        const maxVotes = Math.max(...ids.map(id => counts[id] || 0));
        const tied = ids.filter(id => (counts[id] || 0) === maxVotes);
        let chosenId = tied.length ? tied[Math.floor(Math.random() * tied.length)] : MAP_LIST[0].id;
        if (chosenId === 'random') {
          chosenId = MAP_LIST[Math.floor(Math.random() * MAP_LIST.length)].id;
        }

        this.currentMapId = chosenId;
        this.currentMapData = getMapData(chosenId);
        this.walls = this.currentMapData.walls || [];
        if (this.powerUpManager) {
          this.powerUpManager.setMap(this.currentMapData);
        }
        this.votes.clear();

        // Repositionner tous les joueurs sur des cellules libres dans la zone de spawn
        const all = this.playerService.getAll();
        const spawnCTPoints = this.currentMapData.spawnCTPoints || [this.currentMapData.spawnCT];
        const spawnTPoints = this.currentMapData.spawnTPoints || [this.currentMapData.spawnT];
        for (const player of all) {
          const points = player.team === 'DEF' ? spawnCTPoints : spawnTPoints;
          const teamPlayers = all.filter(p => p.team === player.team);
          const idx = teamPlayers.indexOf(player);
          const pt = points[idx % points.length];
          player.x = pt.x;
          player.y = pt.y;
        }
        this.broadcastState();

        this.displayNamespace.emit('map_chosen', { mapId: chosenId, voteCounts: counts });
        this.displayNamespace.emit('map_data', { walls: this.walls, bombSites: this.currentMapData.bombSites || [] });

        setTimeout(() => {
          this.startRound();
          this.displayNamespace.emit('game_starting');
        }, MAP_REVEAL_DELAY_MS);
      }
    };
    emitCountdown(COUNTDOWN_SEC);
  }

  onHostStartGame(socketId) {
    if (this.roundState !== 'LOBBY') return;
    if (socketId !== this.hostId) return;
    this.startGameWithVote();
  }

  onHostUpdateSettings(socketId, data) {
    if (this.roundState !== 'LOBBY') return;
    if (socketId !== this.hostId) return;
    this.updateSettings(data);
  }

  /**
   * Met à jour les paramètres de gameplay depuis le lobby (display).
   * data peut contenir: roundsToWin, roundDuration, buyPhaseDuration, bombTimer,
   * startingMoney, moneyWin, moneyLoss, moneyKill, enablePowerUps.
   */
  updateSettings(data) {
    if (this.roundState !== 'LOBBY') return;
    if (!data || typeof data !== 'object') return;
    const s = this.settings;
    if (Number.isFinite(data.roundsToWin) && data.roundsToWin >= 1 && data.roundsToWin <= 15) {
      s.roundsToWin = Math.floor(data.roundsToWin);
    }
    if (Number.isFinite(data.roundDuration) && data.roundDuration >= 30 && data.roundDuration <= 300) {
      s.roundDuration = Math.floor(data.roundDuration);
    }
    if (Number.isFinite(data.buyPhaseDuration) && data.buyPhaseDuration >= 0 && data.buyPhaseDuration <= 60) {
      s.buyPhaseDuration = Math.floor(data.buyPhaseDuration);
    }
    if (Number.isFinite(data.bombTimer) && data.bombTimer >= 10 && data.bombTimer <= 90) {
      s.bombTimer = Math.floor(data.bombTimer);
      if (this.bomb) this.bomb.timer = s.bombTimer;
    }
    if (Number.isFinite(data.startingMoney) && data.startingMoney >= 0 && data.startingMoney <= 16000) {
      s.startingMoney = Math.floor(data.startingMoney);
    }
    if (Number.isFinite(data.moneyWin)) s.moneyWin = Math.floor(data.moneyWin);
    if (Number.isFinite(data.moneyLoss)) s.moneyLoss = Math.floor(data.moneyLoss);
    if (Number.isFinite(data.moneyKill)) s.moneyKill = Math.floor(data.moneyKill);
    if (typeof data.enablePowerUps === 'boolean') s.enablePowerUps = data.enablePowerUps;
    if (typeof data.mode === 'string' && (data.mode === 'SND' || data.mode === 'DM')) {
      s.mode = data.mode;
    }

    this.broadcastState();
  }

  onDisplayDisconnect(socket) {
    this.displayConnected = false;
    if (socket && this.displayHostId === socket.id) {
      this.displayHostId = null;
      console.log('[GameService] Display hôte déconnecté — contrôle libéré');
    }
  }

  /**
   * Force le retour immédiat au lobby (host display ou host mobile).
   * Utilisé via le bouton "QUITTER LA PARTIE".
   */
  forceBackToLobby(requesterId = null) {
    if (this.roundState === 'LOBBY') return;
    console.log(`[GameService] Force retour lobby demandé par: ${requesterId || 'système'}`);
    // Annuler tous les timeouts en cours (compte à rebours + respawns)
    if (this._countdownTimeout) { clearTimeout(this._countdownTimeout); this._countdownTimeout = null; }
    for (const h of this._respawnTimeouts) clearTimeout(h);
    this._respawnTimeouts.clear();
    this.streakDogs = [];
    this.streakDrone = null;
    this.pendingBombardment = null;
    this.heroZones = [];
    this.narutoClones = [];
    this.killuaTrails = [];
    this.projectileService.clear();
    this.backToLobby();
  }

  /**
   * Vérifie si la partie doit être auto-annulée (0 joueurs pendant la partie).
   * Appelé à chaque déconnexion de joueur.
   */
  _checkAutoReset() {
    if (this.roundState === 'LOBBY' || this.roundState === 'MATCH_OVER') return;
    const players = this.playerService.getAll();
    if (players.length === 0) {
      console.log('[GameService] Tous les joueurs ont quitté – retour automatique au lobby dans 5s');
      if (this._autoResetTimeout) clearTimeout(this._autoResetTimeout);
      this._autoResetTimeout = setTimeout(() => {
        if (this.playerService.getAll().length === 0 && this.roundState !== 'LOBBY') {
          this.forceBackToLobby('auto-reset');
        }
        this._autoResetTimeout = null;
      }, 5000);
    }
  }

  onPlayerJoin(socket, { name, team }) {
    const validTeam = team === 'ATT' ? 'ATT' : 'DEF';
    // Sanitisation anti-XSS : suppression des caractères HTML, limite 24 caractères
    const safeName = (typeof name === 'string' ? name : '')
      .replace(/[<>"'&]/g, '')
      .trim()
      .slice(0, 24) || 'Joueur';
    const player = this.playerService.add(socket.id, safeName, validTeam);

    if (!player) {
      socket.emit('ui_update', { error: 'Serveur plein' });
      return;
    }

    // Premier joueur mobile connecté devient host si aucun host défini
    if (!this.hostId) {
      this.hostId = socket.id;
    }

    // Argent initial selon les paramètres (en lobby, argent de départ)
    if (this.roundState === 'LOBBY') {
      player.money = this.settings.startingMoney ?? 2500;
    }

    const teamPlayers = this.playerService.getAll().filter(p => p.team === validTeam);
    const idx = teamPlayers.indexOf(player);
    const spawnPoints = validTeam === 'DEF'
      ? (this.currentMapData.spawnCTPoints || [this.currentMapData.spawnCT])
      : (this.currentMapData.spawnTPoints || [this.currentMapData.spawnT]);
    const pt = spawnPoints[idx % spawnPoints.length];
    player.x = pt.x;
    player.y = pt.y;
    player.rot = validTeam === 'DEF' ? 0 : Math.PI;

    socket.join('game');
    player.health = player.maxHealth;
    socket.emit('ui_update', {
      money: player.money, ammo: player.ammo, ammoReserve: player.ammoReserve, isDead: false, currentWeapon: player.currentWeapon, roundState: this.roundState,
      killstreak: 0, streakAvailable: this.getStreakAvailable(player), health: player.health, maxHealth: player.maxHealth
    });
    // Envoyer le roster héros actuel au joueur qui vient de rejoindre
    socket.emit('sync_roster', { lockedHeroes: this.lockedHeroes });
  }

  onHeroSelect(socketId, { heroId }) {
    if (this.roundState !== 'BUY_PHASE') return;
    if (!heroId) return;
    const player = this.playerService.get(socketId);
    if (!player || player.isDead) return;
    const hero = getHero(heroId);
    if (!hero) return;
    // Déjà pris pour cette manche ?
    if (this.lockedHeroes[heroId]) return;
    // Pas assez de points (on réutilise l'argent comme "points héros")
    if (player.money < hero.cost) return;

    player.money -= hero.cost;
    player.heroId = hero.id;
    player.heroPowerUsed  = false;
    player.heroPowerBUsed = false;
    this.lockedHeroes[hero.id] = player.id;

    // Toji : passif permanent — vitesse double dès la sélection
    if (hero.id === 'toji') {
      player.baseSpeed = 200 * TOJI_SPEED_MULT;
      player.speed = player.baseSpeed;
    }

    const socket = this.mobileNamespace.sockets.get(socketId);
    if (socket) {
      socket.emit('ui_update', {
        money: player.money,
        ammo: player.ammo,
        ammoReserve: player.ammoReserve,
        isDead: player.isDead,
        currentWeapon: player.currentWeapon
      });
    }

    this.syncHeroRoster();
  }

  onInputMove(socketId, data) {
    if (this.roundState !== 'ACTION_PHASE') return;
    if (!data || typeof data !== 'object') return;
    const player = this.playerService.get(socketId);
    const now = Date.now();
    if (!player) return;
    if (player.frozenUntil > now) return;
    if (player.stunUntil > now) {
      this.playerService.updateInputMove(socketId, { angle: 0, force: 0 });
      return;
    }
    let angle = Number(data.angle);
    const force = Math.max(0, Math.min(1, Number(data.force) || 0));
    // Itachi Tsukuyomi — contrôles inversés
    if (player.reversedUntil > now) angle = angle + Math.PI;
    this.playerService.updateInputMove(socketId, { angle: isNaN(angle) ? 0 : angle, force });
  }

  onInputAim(socketId, { angle }) {
    const player = this.playerService.get(socketId);
    if (!player || player.isDead) return;
    const now = Date.now();
    if (player.frozenUntil && player.frozenUntil > now) return;
    player.rot = angle;
  }

  onInputAction(socketId, { type, data }) {
    const player = this.playerService.get(socketId);
    if (!player || player.isDead) return;
    if (type !== 'RELOAD' && this.roundState !== 'ACTION_PHASE') return; // PLANT/DEFUSE/SHOOT uniquement en ACTION_PHASE
    const now = Date.now();
    if (player.frozenUntil > now) return;

    const socket = this.mobileNamespace.sockets.get(socketId);
    if (!socket) return;

    const weapon = getWeapon(player.currentWeapon);

    switch (type) {
      case 'SHOOT': {
        // Silence (Luffy A) — impossible de tirer
        if (player.silencedUntil > now) break;
        if (now - (player.lastShotAt || 0) < weapon.fireCooldownMs) break;
        player.lastShotAt = now;

        if (player.ammo > 0) {
          const hasMultishot = player.multishotUntil && player.multishotUntil > now;
          const hasRicochet = player.ricochetUntil && player.ricochetUntil > now;
          if (hasMultishot || hasRicochet) {
            // Tir arcade : cône de balles
            const baseAngle = player.rot;
            const spread = hasRicochet ? 0.5 : 0.18;
            const count = hasRicochet ? 5 : 3;
            for (let i = 0; i < count; i++) {
              const t = count === 1 ? 0 : (i / (count - 1) - 0.5);
              const a = baseAngle + t * spread;
              this.projectileService.create(player.id, player.x, player.y, a, player.team, weapon);
            }
          } else {
            this.projectileService.create(player.id, player.x, player.y, player.rot, player.team, weapon);
          }
          player.ammo--;
          this.displayNamespace.emit('sound_event', { type: 'shoot', x: player.x, y: player.y });
          socket.emit('ui_update', { money: player.money, ammo: player.ammo, ammoReserve: player.ammoReserve, isDead: player.isDead, currentWeapon: player.currentWeapon });
          socket.emit('haptic', { duration: 50 });
        }
        break;
      }
      case 'RELOAD':
        if (player.ammoReserve > 0 && player.ammo < weapon.magSize) {
          const need = weapon.magSize - player.ammo;
          const reload = Math.min(need, player.ammoReserve);
          player.ammo += reload;
          player.ammoReserve -= reload;
          socket.emit('ui_update', { money: player.money, ammo: player.ammo, ammoReserve: player.ammoReserve, isDead: player.isDead, currentWeapon: player.currentWeapon });
        }
        break;
      case 'PLANT':
        if (player.team === 'ATT' && !this.bomb?.planted) {
          for (const site of (this.currentMapData.bombSites || [])) {
            const dx = player.x - site.x;
            const dy = player.y - site.y;
            if (Math.sqrt(dx * dx + dy * dy) < site.radius) {
              this.bomb = { planted: true, siteId: site.id, x: player.x, y: player.y, timer: this.settings.bombTimer ?? BOMB_TIMER, planterName: player.name };
              socket.emit('haptic', { duration: 80 });
              if (this.stats) this.stats.addPlant(player.name);
              break;
            }
          }
        }
        break;
      case 'DEFUSE':
        if (player.team === 'DEF' && this.bomb?.planted) {
          const dx = player.x - this.bomb.x;
          const dy = player.y - this.bomb.y;
          if (Math.sqrt(dx * dx + dy * dy) < DEFUSE_RADIUS) this.defuseBomb(player);
        }
        break;
      case 'HERO_POWER':
        this.activateHeroPower(player, 'A');
        break;
      case 'HERO_POWER_B':
        this.activateHeroPower(player, 'B');
        break;
      default:
        break;
    }
  }

  sendContextToMobile(socketId) {
    const player = this.playerService.get(socketId);
    if (!player) return;
    const ctx = this.getPlayerContext(player);
    const socket = this.mobileNamespace.sockets.get(socketId);
    if (socket) socket.emit('context_update', ctx);
  }

  getPlayerContext(player) {
    const weapon = getWeapon(player.currentWeapon);
    const needReload = player.ammo < weapon.magSize && player.ammoReserve > 0;
    let canPlant = false;
    if (player.team === 'ATT' && !this.bomb?.planted && this.roundState === 'ACTION_PHASE') {
      for (const site of (this.currentMapData.bombSites || [])) {
        const dx = player.x - site.x;
        const dy = player.y - site.y;
        if (Math.sqrt(dx * dx + dy * dy) < site.radius) {
          canPlant = true;
          break;
        }
      }
    }
    let canDefuse = false;
    if (player.team === 'DEF' && this.bomb?.planted) {
      const dx = player.x - this.bomb.x;
      const dy = player.y - this.bomb.y;
      canDefuse = Math.sqrt(dx * dx + dy * dy) < DEFUSE_RADIUS;
    }
    return { canPlant, canDefuse, needReload };
  }

  onShopBuy(socketId, { weaponId }) {
    if (this.roundState !== 'BUY_PHASE') return;
    const player = this.playerService.get(socketId);
    if (!player) return;
    if (!weaponId || !WEAPONS[weaponId]) return;
    const weapon = WEAPONS[weaponId];
    const socket = this.mobileNamespace.sockets.get(socketId);

    if (player.currentWeapon === weaponId) {
      // Revendre : récupérer l'argent, repasser au pistolet
      player.money += weapon.price;
      const pistol = WEAPONS.PISTOL;
      player.currentWeapon = pistol.id;
      player.ammo = pistol.magSize;
      player.ammoReserve = pistol.reserveMax;
      if (socket) {
        socket.emit('ui_update', { money: player.money, ammo: player.ammo, ammoReserve: player.ammoReserve, currentWeapon: player.currentWeapon });
      }
      return;
    }

    if (weapon.price > player.money) return;
    player.money -= weapon.price;
    player.currentWeapon = weapon.id;
    player.ammo = weapon.magSize;
    player.ammoReserve = Math.min(player.ammoReserve, weapon.reserveMax);
    if (socket) {
      socket.emit('ui_update', { money: player.money, ammo: player.ammo, ammoReserve: player.ammoReserve, currentWeapon: player.currentWeapon });
    }
  }

  onPlayerDisconnect(socketId) {
    const wasHost = this.hostId === socketId;

    // Libérer le héros verrouillé par ce joueur
    let heroReleased = false;
    for (const heroId of Object.keys(this.lockedHeroes)) {
      if (this.lockedHeroes[heroId] === socketId) {
        delete this.lockedHeroes[heroId];
        heroReleased = true;
      }
    }

    // Retirer son vote de carte pour ne pas polluer les comptages
    this.votes.delete(socketId);

    this.playerService.remove(socketId);

    if (wasHost) {
      const remaining = this.playerService.getAll();
      this.hostId = remaining.length ? remaining[0].id : null;
      if (this.hostId) {
        console.log('[GameService] Nouveau host mobile:', this.hostId);
      }
    }

    // Toujours notifier tous les clients : le joueur doit disparaître immédiatement
    this.broadcastState();
    if (heroReleased) this.syncHeroRoster();

    this._checkAutoReset();
  }

  tick(dt) {
    if (this.roundState === 'LOBBY' || this.roundState === 'MATCH_OVER') return;

    if (this.roundState === 'BUY_PHASE') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) {
        this.roundState = 'ACTION_PHASE';
        this.roundTime = this.settings.roundDuration ?? ROUND_DURATION;
        this.emitGamePhaseToMobiles();
      }
      return;
    }

    if (this.roundState === 'ROUND_END') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) this.startRound();
      return;
    }

    if (this.roundState !== 'ACTION_PHASE') return;

    this.roundTime -= dt;
    if (this.roundTime <= 0) {
      if (this.settings.mode === 'DM') {
        const attKills = this.roundKills.ATT || 0;
        const defKills = this.roundKills.DEF || 0;
        const winner = attKills >= defKills ? 'ATT' : 'DEF';
        this.endRound(winner);
      } else {
        this.endRound('DEF');
      }
      return; // Empêche l'évaluation des autres conditions dans le même tick
    }

    if (this.bomb?.planted) {
      this.bomb.timer -= dt;
      if (this.bomb.timer <= 0) {
        this.endRound('ATT');
        return;
      }
    }

    const allPlayers = this.playerService.getAll();
    const now = Date.now();
    for (const player of allPlayers) {
      // Power-up vitesse : ajuste la speed utilisée par la physique
      if (player.speedBoostUntil && player.speedBoostUntil > now) {
        player.speed = player.baseSpeed * 1.5;
      } else {
        player.speed = player.baseSpeed;
      }
      // Expiration du bouclier dans le temps
      if (player.shieldUntil && player.shieldUntil <= now) {
        player.shieldHealth = 0;
      }
      this.playerService.updatePosition(player, dt, this.walls);
    }

    const streakTargets = [
      ...this.streakDogs.map(d => ({ id: d.id, x: d.x, y: d.y, radius: 14 })),
      ...(this.streakDrone ? [{ id: this.streakDrone.id, x: this.streakDrone.x, y: this.streakDrone.y, radius: STREAK_DRONE_RADIUS }] : [])
    ];
    this.projectileService.tick(
      dt,
      this.walls,
      (target, damage, killerId, weapon) => this.onProjectileHit(target, damage, killerId, weapon),
      (type, x, y) => this.emitSound(type, x, y),
      { streakTargets, onHitStreak: (id, damage, ownerId, weaponName) => this.onStreakHit(id, damage, ownerId, weaponName) }
    );

    // Gestion des power-ups (apparition / disparition + ramassage)
    if (this.powerUpManager && this.settings.enablePowerUps) {
      this.powerUpManager.tick(dt);
      this.handlePowerUpPickups();
    }
    this.tickHeroZones(dt);
    this.tickNarutoClones(dt);
    this.tickKilluaTrails();
    this.tickGiantExpiry();
    this.tickStreakDogs(dt);
    this.tickStreakDrone(dt);

    if (this.settings.mode !== 'DM' && allPlayers.length > 0) {
      const defAlive = this.playerService.getAliveByTeam('DEF').length;
      const attAlive = this.playerService.getAliveByTeam('ATT').length;
      if (defAlive === 0) { this.endRound('ATT'); return; }
      if (attAlive === 0 && !this.bomb?.planted) { this.endRound('DEF'); return; }
    }
  }

  onProjectileHit(target, damage, killerId, weaponName = 'Rifle') {
    const now = Date.now();
    // Killua Godspeed — invincible
    if (target.invincibleUntil > now) return;
    const killer = this.playerService.get(killerId);
    let finalDamage = damage;
    // Boost de dégâts
    if (killer && killer.damageBoostUntil && killer.damageBoostUntil > now) {
      finalDamage = Math.floor(damage * 1.5);
    }

    // Bouclier : absorbe une partie des dégâts avant la vie
    let remaining = finalDamage;
    if (target.shieldHealth && target.shieldUntil && target.shieldUntil > now) {
      const absorbed = Math.min(remaining, target.shieldHealth);
      target.shieldHealth -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      target.health = Math.max(0, (target.health || PLAYER_MAX_HEALTH) - remaining);
    }
    if (target.health <= 0) {
      target.isDead = true;
      target.killstreak = 0;
      target.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
      // Compter les kills par manche pour le mode Deathmatch
      if (this.settings.mode === 'DM' && killer && killer.team) {
        this.roundKills[killer.team] = (this.roundKills[killer.team] || 0) + 1;
      }
    }

    const killerName = killer?.name || 'Player';
    const victimName = target.name || 'Player';
    if (target.health <= 0) {
      if (this.stats) this.stats.recordKill(killerName, victimName);
      if (killer) {
        killer.killstreak = (killer.killstreak || 0) + 1;
        killer.money += this.settings.moneyKill ?? MONEY_KILL;
        const killerSocket = this.mobileNamespace.sockets.get(killerId);
        if (killerSocket) killerSocket.emit('ui_update', {
          money: killer.money, ammo: killer.ammo, ammoReserve: killer.ammoReserve, isDead: killer.isDead,
          killstreak: killer.killstreak,
          streakAvailable: this.getStreakAvailable(killer)
        });
      }
      if (this.settings.mode === 'DM' && target.health <= 0) {
        this.scheduleRespawn(target.id);
      }
      this.killFeed.unshift({ killer: killerName, victim: victimName, weapon: weaponName });
      if (this.killFeed.length > 5) this.killFeed.pop();
      this.displayNamespace.emit('kill_feed', { killer: killerName, victim: victimName, weapon: weaponName });
      this.displayNamespace.emit('sound_event', { type: 'explosion', x: target.x, y: target.y });
    }
    const socket = this.mobileNamespace.sockets.get(target.id);
    if (socket) {
      socket.emit('ui_update', {
        money: target.money, ammo: target.ammo, ammoReserve: target.ammoReserve, isDead: target.isDead, killstreak: target.isDead ? 0 : target.killstreak,
        health: target.health, maxHealth: target.maxHealth
      });
    }
  }

  onStreakHit(streakId, damage, ownerId, weaponName) {
    const mini = this.streakDogs.find(d => d.id === streakId);
    if (mini) {
      mini.health = (mini.health ?? STREAK_MINI_DRONE_HP) - damage;
      if (mini.health <= 0) {
        this.streakDogs.splice(this.streakDogs.indexOf(mini), 1);
        const killer = this.playerService.get(ownerId);
        const killerName = killer?.name || 'Player';
        this.killFeed.unshift({ killer: killerName, victim: 'Drone', weapon: weaponName });
        if (this.killFeed.length > 5) this.killFeed.pop();
        this.displayNamespace.emit('kill_feed', { killer: killerName, victim: 'Drone', weapon: weaponName });
        this.displayNamespace.emit('sound_event', { type: 'explosion', x: mini.x, y: mini.y });
      }
      return;
    }
    if (this.streakDrone && this.streakDrone.id === streakId) {
      this.streakDrone.health = (this.streakDrone.health ?? STREAK_DRONE_HP) - damage;
      if (this.streakDrone.health <= 0) {
        const killer = this.playerService.get(ownerId);
        const killerName = killer?.name || 'Player';
        this.killFeed.unshift({ killer: killerName, victim: 'Drone tueur', weapon: weaponName });
        if (this.killFeed.length > 5) this.killFeed.pop();
        this.displayNamespace.emit('kill_feed', { killer: killerName, victim: 'Drone tueur', weapon: weaponName });
        this.displayNamespace.emit('streak_drone_ended', { id: this.streakDrone.id });
        this.displayNamespace.emit('sound_event', { type: 'explosion', x: this.streakDrone.x, y: this.streakDrone.y });
        this.streakDrone = null;
      }
    }
  }

  emitSound(type, x, y) {
    this.displayNamespace.emit('sound_event', { type, x, y });
  }

  getStreakAvailable(player) {
    const k = player.killstreak || 0;
    const u = player.streakUsed || {};
    return {
      BOMBARDMENT: k >= KILLSTREAK_BOMBARDMENT && !u.BOMBARDMENT,
      DOGS: k >= KILLSTREAK_DOGS && !u.DOGS,
      DRONE: k >= KILLSTREAK_DRONE && !u.DRONE
    };
  }

  getBombardmentTarget(zone) {
    const sites = this.currentMapData.bombSites || [];
    if (zone === 'A') {
      const a = sites.find(s => s.id === 'A');
      return a ? { x: a.x, y: a.y } : { x: 960, y: 400 };
    }
    if (zone === 'B') {
      const b = sites.find(s => s.id === 'B');
      return b ? { x: b.x, y: b.y } : { x: 960, y: 680 };
    }
    return { x: 960, y: 540 }; // MID
  }

  onStreakActivate(socketId, { streakType, zone }) {
    if (this.roundState !== 'ACTION_PHASE') return;
    const player = this.playerService.get(socketId);
    if (!player || player.isDead) return;
    const avail = this.getStreakAvailable(player);
    if (!avail[streakType]) return;

    if (streakType === 'BOMBARDMENT') {
      const target = this.getBombardmentTarget(zone || 'MID');
      player.streakUsed.BOMBARDMENT = true;
      this.pendingBombardment = {
        x: target.x, y: target.y, ownerId: player.id, ownerTeam: player.team,
        impactAt: Date.now() + BOMBARDMENT_DELAY_MS
      };
      this.displayNamespace.emit('streak_bombardment_start', {
        x: target.x, y: target.y, impactInMs: BOMBARDMENT_DELAY_MS
      });
      setTimeout(() => this.applyBombardmentDamage(target.x, target.y), BOMBARDMENT_DELAY_MS);
      const socket = this.mobileNamespace.sockets.get(socketId);
      if (socket) socket.emit('ui_update', { killstreak: player.killstreak, streakAvailable: this.getStreakAvailable(player) });
      return;
    }

    if (streakType === 'DOGS') {
      player.streakUsed.DOGS = true;
      const now = Date.now();
      for (let i = 0; i < STREAK_DOGS_COUNT; i++) {
        const offset = (i - 1) * 40;
        this.streakDogs.push({
          id: `drone_${++this._streakEntityId}`,
          x: player.x + offset,
          y: player.y - 30,
          ownerId: player.id,
          ownerTeam: player.team,
          health: STREAK_MINI_DRONE_HP,
          lastBiteAt: 0,
          spawnAt: now
        });
      }
      this.displayNamespace.emit('streak_dogs_spawn', { dogs: this.streakDogs.map(d => ({ id: d.id, x: d.x, y: d.y, ownerTeam: d.ownerTeam, health: d.health })) });
      const socket = this.mobileNamespace.sockets.get(socketId);
      if (socket) socket.emit('ui_update', { killstreak: player.killstreak, streakAvailable: this.getStreakAvailable(player) });
      return;
    }

    if (streakType === 'DRONE') {
      if (this.streakDrone) return;
      player.streakUsed.DRONE = true;
      const now = Date.now();
      this.streakDrone = {
        id: `drone_killer_${++this._streakEntityId}`,
        x: player.x,
        y: player.y - 80,
        ownerId: player.id,
        ownerTeam: player.team,
        health: STREAK_DRONE_HP,
        targetId: null,
        lastShotAt: 0,
        spawnAt: now
      };
      this.displayNamespace.emit('streak_drone_spawn', { drone: { id: this.streakDrone.id, x: this.streakDrone.x, y: this.streakDrone.y, ownerTeam: this.streakDrone.ownerTeam, health: this.streakDrone.health } });
      const socket = this.mobileNamespace.sockets.get(socketId);
      if (socket) socket.emit('ui_update', { killstreak: player.killstreak, streakAvailable: this.getStreakAvailable(player) });
    }
  }

  applyBombardmentDamage(x, y) {
    this.pendingBombardment = null;
    if (this.roundState !== 'ACTION_PHASE') return;
    this.displayNamespace.emit('streak_bombardment_impact', { x, y });
    this.displayNamespace.emit('sound_event', { type: 'explosion', x, y });
    const players = this.playerService.getAll();
    const now = Date.now();
    for (const p of players) {
      if (p.isDead) continue;
      const dist = Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2);
      if (dist < BOMBARDMENT_RADIUS) {
        let remaining = BOMBARDMENT_DAMAGE;
        if (p.shieldHealth && p.shieldUntil && p.shieldUntil > now) {
          const absorbed = Math.min(remaining, p.shieldHealth);
          p.shieldHealth -= absorbed;
          remaining -= absorbed;
        }
        if (remaining > 0) {
          p.health = Math.max(0, (p.health ?? PLAYER_MAX_HEALTH) - remaining);
        }
        if (p.health <= 0) {
          p.isDead = true;
          p.killstreak = 0;
          p.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
          this.killFeed.unshift({ killer: 'Bombardement', victim: p.name, weapon: 'Missile' });
          if (this.killFeed.length > 5) this.killFeed.pop();
          this.displayNamespace.emit('kill_feed', { killer: 'Bombardement', victim: p.name, weapon: 'Missile' });
        }
        const socket = this.mobileNamespace.sockets.get(p.id);
        if (socket) socket.emit('ui_update', { money: p.money, ammo: p.ammo, ammoReserve: p.ammoReserve, isDead: p.isDead, killstreak: 0, health: p.health, maxHealth: p.maxHealth });
      }
    }
    this.broadcastState();
  }

  defuseBomb(player) {
    if (!this.bomb?.planted) return;
    this.displayNamespace.emit('sound_event', { type: 'defuse', x: this.bomb.x, y: this.bomb.y });
    if (this.stats) this.stats.addDefuse(player.name);
    this.endRound('DEF');
  }

  scheduleRespawn(playerId, delayMs = 2000) {
    const handle = setTimeout(() => {
      this._respawnTimeouts.delete(handle);
      if (this.roundState !== 'ACTION_PHASE' || !this.currentMapData) return;
      const player = this.playerService.get(playerId);
      if (!player || !player.isDead) return;
      const spawnPoints = player.team === 'DEF'
        ? (this.currentMapData.spawnCTPoints || [this.currentMapData.spawnCT])
        : (this.currentMapData.spawnTPoints || [this.currentMapData.spawnT]);
      const idx = this.playerService.getAll().filter(p => p.team === player.team).indexOf(player);
      const pt = spawnPoints[Math.max(0, idx) % spawnPoints.length];
      player.x = pt.x;
      player.y = pt.y;
      player.isDead = false;
      player.health = player.maxHealth;
      const socket = this.mobileNamespace.sockets.get(player.id);
      if (socket) {
        socket.emit('ui_update', {
          money: player.money,
          ammo: player.ammo,
          ammoReserve: player.ammoReserve,
          isDead: false,
          currentWeapon: player.currentWeapon,
          killstreak: player.killstreak,
          health: player.health,
          maxHealth: player.maxHealth
        });
      }
      this.broadcastState();
    }, delayMs);
    this._respawnTimeouts.add(handle);
  }

  handlePowerUpPickups() {
    if (!this.powerUpManager || !this.powerUpManager.powerUps.length) return;
    const players = this.playerService.getAll().filter((p) => !p.isDead);
    if (!players.length) return;
    const now = Date.now();
    // Snapshot avant modifications + Set des IDs déjà ramassés ce tick (anti double-pickup)
    const powerUps = this.powerUpManager.powerUps.slice();
    const removedIds = new Set();
    for (const player of players) {
      const hasMagnet = player.magnetUntil && player.magnetUntil > now;
      const radiusSq = hasMagnet ? 90 * 90 : 50 * 50;
      for (const pu of powerUps) {
        if (removedIds.has(pu.id)) continue;
        const dx = pu.x - player.x;
        const dy = pu.y - player.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= radiusSq) {
          this.applyPowerUpEffect(player, pu, now);
          this.powerUpManager.removePowerUpById(pu.id);
          removedIds.add(pu.id);
          break;
        }
      }
    }
  }

  applyPowerUpEffect(player, powerUp, now) {
    const durationMs = (powerUp.effectDurationSec ?? 10) * 1000;
    switch (powerUp.type) {
      case 'heal':
        // Soin immédiat : +40 HP, plafonné à la vie max
        player.health = Math.min((player.health || 0) + 40, player.maxHealth);
        break;
      case 'speed':
        player.speedBoostUntil = now + durationMs;
        break;
      case 'damage':
        player.damageBoostUntil = now + durationMs;
        break;
      case 'shield': {
        player.shieldUntil = now + durationMs;
        const baseShield = 50;
        player.shieldHealth = Math.min((player.shieldHealth || 0) + baseShield, baseShield * 2);
        break;
      }
      case 'multishot':
        player.multishotUntil = now + durationMs;
        break;
      case 'ricochet':
        player.ricochetUntil = now + durationMs;
        break;
      case 'ghost':
        // Intangibilité : les projectiles ennemis traversent le joueur
        player.ghostUntil = now + durationMs;
        break;
      case 'magnet':
        player.magnetUntil = now + durationMs;
        break;
      default:
        break;
    }
    const socket = this.mobileNamespace.sockets.get(player.id);
    if (socket) {
      socket.emit('ui_update', {
        money: player.money,
        ammo: player.ammo,
        ammoReserve: player.ammoReserve,
        isDead: player.isDead,
        killstreak: player.killstreak,
        health: player.health,
        maxHealth: player.maxHealth,
        // Notification du power-up ramassé (pour l'UI mobile)
        powerUpCollected: powerUp.type
      });
    }
    // Feedback visuel/audio sur le display
    this.displayNamespace.emit('sound_event', {
      type: 'powerup_collect',
      x: player.x,
      y: player.y,
      powerUpType: powerUp.type
    });
  }

  endRound(winner) {
    this.scores[winner] = (this.scores[winner] || 0) + 1;
    const all = this.playerService.getAll();
    if (this.stats) {
      const byTeam = { ATT: [], DEF: [] };
      for (const p of all) {
        if (p.team === 'ATT') byTeam.ATT.push(p.name);
        else byTeam.DEF.push(p.name);
      }
      this.stats.recordRoundResult(winner, byTeam);
    }
    this.bomb = null;
    this.projectileService.clear();

    // Distribution d'argent : gagnants/perdants (paramétrable)
    for (const player of all) {
      const won = player.team === winner;
      player.money += won ? (this.settings.moneyWin ?? MONEY_WIN) : (this.settings.moneyLoss ?? MONEY_LOSS);
    }

    // Victoire BO paramétrable
    const roundsToWin = this.settings.roundsToWin ?? ROUNDS_TO_WIN;
    if (this.scores.ATT === roundsToWin || this.scores.DEF === roundsToWin) {
      this.roundState = 'MATCH_OVER';
      this.displayNamespace.emit('match_end', { winner: this.scores.ATT === roundsToWin ? 'ATT' : 'DEF', scores: this.scores });
      this.broadcastState();
      setTimeout(() => this.backToLobby(), MATCH_OVER_DELAY_MS);
      return;
    }

    this.roundState = 'ROUND_END';
    this.roundKills = { ATT: 0, DEF: 0 };
    this.phaseTime = ROUND_END_DURATION;
    this.lockedHeroes = {};
    this.heroZones = [];
    this.narutoClones = [];
    this.killuaTrails = [];
    this.respawnAllPlayers();
    this.syncHeroRoster();
    this.emitGamePhaseToMobiles();
    this.broadcastState();
  }

  backToLobby() {
    this.roundState = 'LOBBY';
    this.scores = { DEF: 0, ATT: 0 };
    this.streakDogs = [];
    this.streakDrone = null;
    this.pendingBombardment = null;
    this.lockedHeroes = {};
    const all = this.playerService.getAll();
    for (const p of all) {
      p.money = this.settings.startingMoney ?? 2500;
      p.currentWeapon = 'PISTOL';
      const w = getWeapon(p.currentWeapon);
      p.ammo = w.magSize;
      p.ammoReserve = w.reserveMax;
      p.health = p.maxHealth;
      p.killstreak = 0;
      p.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
      p.speedBoostUntil = 0;
      p.damageBoostUntil = 0;
      p.shieldUntil = 0;
      p.shieldHealth = 0;
      p.multishotUntil = 0;
      p.ricochetUntil = 0;
      p.ghostUntil = 0;
      p.magnetUntil = 0;
      p.heroId = null;
      p.heroPowerUsed  = false;
      p.heroPowerBUsed = false;
      p.frozenUntil    = 0;
      p.stunUntil      = 0;
      p.silencedUntil  = 0;
      p.reversedUntil  = 0;
      p.invincibleUntil = 0;
      p.giantUntil     = 0;
      p.baseSpeed      = 200;
      p.speed          = 200;
      p.radius         = p.baseRadius ?? 16;
      const socket = this.mobileNamespace.sockets.get(p.id);
      if (socket) socket.emit('ui_update', { money: p.money, ammo: p.ammo, ammoReserve: p.ammoReserve, isDead: false, currentWeapon: p.currentWeapon, roundState: 'LOBBY', killstreak: 0, streakAvailable: this.getStreakAvailable(p), health: p.health, maxHealth: p.maxHealth });
    }
    this.displayNamespace.emit('back_to_lobby');
    this.broadcastState();
  }

  respawnAllPlayers() {
    this.streakDogs = [];
    this.streakDrone = null;
    this.pendingBombardment = null;
    if (this.powerUpManager) {
      this.powerUpManager.setMap(this.currentMapData);
    }
    const all = this.playerService.getAll();
    const spawnCTPoints = this.currentMapData.spawnCTPoints || [this.currentMapData.spawnCT];
    const spawnTPoints = this.currentMapData.spawnTPoints || [this.currentMapData.spawnT];
    for (const player of all) {
      player.isDead = false;
      player.health = player.maxHealth;
      player.killstreak = 0;
      player.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
      player.speedBoostUntil = 0;
      player.damageBoostUntil = 0;
      player.shieldUntil = 0;
      player.shieldHealth = 0;
      player.multishotUntil = 0;
      player.ricochetUntil = 0;
      player.ghostUntil = 0;
      player.magnetUntil    = 0;
      player.heroId         = null;
      player.heroPowerUsed  = false;
      player.heroPowerBUsed = false;
      player.frozenUntil    = 0;
      player.stunUntil      = 0;
      player.silencedUntil  = 0;
      player.reversedUntil  = 0;
      player.invincibleUntil = 0;
      player.giantUntil     = 0;
      player.baseSpeed      = 200;
      player.speed          = 200;
      player.radius         = player.baseRadius ?? 16;
      const points = player.team === 'DEF' ? spawnCTPoints : spawnTPoints;
      const teamPlayers = all.filter(p => p.team === player.team);
      const idx = teamPlayers.indexOf(player);
      const pt = points[idx % points.length];
      player.x = pt.x;
      player.y = pt.y;
      const socket = this.mobileNamespace.sockets.get(player.id);
      if (socket) socket.emit('ui_update', {
        money: player.money, ammo: player.ammo, ammoReserve: player.ammoReserve, isDead: false, currentWeapon: player.currentWeapon,
        killstreak: 0, streakAvailable: this.getStreakAvailable(player), health: player.health, maxHealth: player.maxHealth
      });
    }
  }

  emitGamePhaseToMobiles() {
    const payload = { roundState: this.roundState, phaseTime: Math.ceil(this.phaseTime), roundTime: Math.ceil(this.roundTime) };
    this.mobileNamespace.emit('game_phase', payload);
  }

  startRound() {
    this.roundState = 'BUY_PHASE';
    this.phaseTime = this.settings.buyPhaseDuration ?? BUY_PHASE_DURATION;
    this.bomb = null;
    this.lockedHeroes = {};
    this.heroZones = [];
    this.narutoClones = [];
    this.killuaTrails = [];
    this.respawnAllPlayers();
    this.emitGamePhaseToMobiles();
    // Notifier tous les mobiles que le roster est réinitialisé
    this.syncHeroRoster();
  }

  tickStreakDogs(dt) {
    const now = Date.now();
    const toRemove = [];
    for (const dog of this.streakDogs) {
      if (now - dog.spawnAt > STREAK_DOGS_LIFETIME_SEC * 1000) {
        toRemove.push(dog);
        continue;
      }
      const enemies = this.playerService.getAliveByTeam(dog.ownerTeam === 'DEF' ? 'ATT' : 'DEF');
      let nearest = null;
      let nearestDist = Infinity;
      for (const e of enemies) {
        const d = Math.hypot(e.x - dog.x, e.y - dog.y);
        if (d < nearestDist) { nearestDist = d; nearest = e; }
      }
      if (nearest) {
        const dx = nearest.x - dog.x;
        const dy = nearest.y - dog.y;
        const dist = Math.hypot(dx, dy) || 1;
        const move = Math.min(STREAK_DOGS_SPEED * dt, dist);
        dog.x += (dx / dist) * move;
        dog.y += (dy / dist) * move;
        if (nearestDist < 28 && now - dog.lastBiteAt >= STREAK_DOGS_BITE_COOLDOWN_MS) {
          dog.lastBiteAt = now;
          let remaining = STREAK_DOGS_DAMAGE;
          if (nearest.shieldHealth && nearest.shieldUntil && nearest.shieldUntil > now) {
            const absorbed = Math.min(remaining, nearest.shieldHealth);
            nearest.shieldHealth -= absorbed;
            remaining -= absorbed;
          }
          if (remaining > 0) {
            nearest.health = Math.max(0, (nearest.health ?? PLAYER_MAX_HEALTH) - remaining);
          }
          if (nearest.health <= 0) {
            nearest.isDead = true;
            nearest.killstreak = 0;
            nearest.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
            const owner = this.playerService.get(dog.ownerId);
            const ownerName = owner?.name || 'Drone';
            if (this.stats && owner) this.stats.recordKill(ownerName, nearest.name);
            if (owner) {
              owner.killstreak = (owner.killstreak || 0) + 1;
              owner.money += this.settings.moneyKill ?? MONEY_KILL;
              const ownerSocket = this.mobileNamespace.sockets.get(dog.ownerId);
              if (ownerSocket) ownerSocket.emit('ui_update', { money: owner.money, ammo: owner.ammo, ammoReserve: owner.ammoReserve, isDead: owner.isDead, killstreak: owner.killstreak, streakAvailable: this.getStreakAvailable(owner) });
            }
            this.killFeed.unshift({ killer: ownerName, victim: nearest.name, weapon: 'Drone' });
            if (this.killFeed.length > 5) this.killFeed.pop();
            this.displayNamespace.emit('kill_feed', { killer: ownerName, victim: nearest.name, weapon: 'Drone' });
            this.displayNamespace.emit('sound_event', { type: 'explosion', x: nearest.x, y: nearest.y });
          }
          const socket = this.mobileNamespace.sockets.get(nearest.id);
          if (socket) socket.emit('ui_update', { money: nearest.money, ammo: nearest.ammo, ammoReserve: nearest.ammoReserve, isDead: nearest.isDead, killstreak: nearest.isDead ? 0 : nearest.killstreak, health: nearest.health, maxHealth: nearest.maxHealth });
        }
      }
    }
    if (toRemove.length > 0) {
      const removeSet = new Set(toRemove);
      this.streakDogs = this.streakDogs.filter(d => !removeSet.has(d));
    }
  }

  tickStreakDrone(dt) {
    if (!this.streakDrone) return;
    const d = this.streakDrone;
    const now = Date.now();
    if (now - d.spawnAt > STREAK_DRONE_LIFETIME_SEC * 1000) {
      this.displayNamespace.emit('streak_drone_ended', { id: d.id });
      this.streakDrone = null;
      return;
    }
    const enemies = this.playerService.getAliveByTeam(d.ownerTeam === 'DEF' ? 'ATT' : 'DEF');
    let target = d.targetId ? this.playerService.get(d.targetId) : null;
    if (!target || target.isDead) {
      let nearestDist = Infinity;
      for (const e of enemies) {
        const dist = Math.hypot(e.x - d.x, e.y - d.y);
        if (dist < nearestDist) { nearestDist = dist; target = e; }
      }
      d.targetId = target ? target.id : null;
    }
    if (target) {
      const dx = target.x - d.x;
      const dy = target.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const move = Math.min(STREAK_DRONE_SPEED * dt, dist - 60);
      if (move > 0) {
        d.x += (dx / dist) * move;
        d.y += (dy / dist) * move;
      }
      if (dist < 200 && now - d.lastShotAt >= STREAK_DRONE_FIRE_COOLDOWN_MS) {
        d.lastShotAt = now;
        let remaining = STREAK_DRONE_DAMAGE;
        if (target.shieldHealth && target.shieldUntil && target.shieldUntil > now) {
          const absorbed = Math.min(remaining, target.shieldHealth);
          target.shieldHealth -= absorbed;
          remaining -= absorbed;
        }
        if (remaining > 0) {
          target.health = Math.max(0, (target.health ?? PLAYER_MAX_HEALTH) - remaining);
        }
        if (target.health <= 0) {
          target.isDead = true;
          target.killstreak = 0;
          target.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
          const owner = this.playerService.get(d.ownerId);
          const ownerName = owner?.name || 'Drone tueur';
          if (this.stats && owner) this.stats.recordKill(ownerName, target.name);
          if (owner) {
            owner.killstreak = (owner.killstreak || 0) + 1;
            owner.money += this.settings.moneyKill ?? MONEY_KILL;
            const ownerSocket = this.mobileNamespace.sockets.get(d.ownerId);
            if (ownerSocket) ownerSocket.emit('ui_update', { money: owner.money, ammo: owner.ammo, ammoReserve: owner.ammoReserve, isDead: owner.isDead, killstreak: owner.killstreak, streakAvailable: this.getStreakAvailable(owner) });
          }
          this.killFeed.unshift({ killer: ownerName, victim: target.name, weapon: 'Laser' });
          if (this.killFeed.length > 5) this.killFeed.pop();
          this.displayNamespace.emit('kill_feed', { killer: ownerName, victim: target.name, weapon: 'Laser' });
        }
        this.displayNamespace.emit('sound_event', { type: 'shoot', x: d.x, y: d.y });
        const socket = this.mobileNamespace.sockets.get(target.id);
        if (socket) socket.emit('ui_update', { money: target.money, ammo: target.ammo, ammoReserve: target.ammoReserve, isDead: target.isDead, killstreak: target.isDead ? 0 : target.killstreak, health: target.health, maxHealth: target.maxHealth });
        if (target.health <= 0) d.targetId = null;
      }
    }
  }

  buildState() {
    const projectiles = this.projectileService.getAll().map(p => ({
      id: p.id, x: p.x, y: p.y, angle: p.angle
    }));
    const players = this.playerService.getAll().map(p => ({
      id: p.id,
      name: p.name,
      x: p.x,
      y: p.y,
      rot: p.rot,
      team: p.team,
      isDead: p.isDead,
      weapon: p.currentWeapon,
      health: p.health ?? p.maxHealth,
      maxHealth: p.maxHealth,
      heroId: p.heroId || null
    }));
    const state = {
      players,
      projectiles,
      bomb: this.bomb,
      roundState: this.roundState,
      phaseTime: Math.ceil(this.phaseTime),
      roundTime: Math.ceil(this.roundTime),
      scores: this.scores,
      streakDogs: this.streakDogs.map(d => ({ id: d.id, x: d.x, y: d.y, ownerTeam: d.ownerTeam, health: d.health, maxHealth: STREAK_MINI_DRONE_HP })),
      streakDrone: this.streakDrone ? { id: this.streakDrone.id, x: this.streakDrone.x, y: this.streakDrone.y, ownerTeam: this.streakDrone.ownerTeam, health: this.streakDrone.health, maxHealth: STREAK_DRONE_HP } : null,
      pendingBombardment: this.pendingBombardment ? { x: this.pendingBombardment.x, y: this.pendingBombardment.y } : null,
      narutoClones: this.narutoClones.map(c => ({ id: c.id, x: c.x, y: c.y, ownerTeam: c.ownerTeam, health: c.health })),
      killuaTrails: this.killuaTrails.map(t => ({ id: t.id, x: t.x, y: t.y }))
    };
    if (this.roundState === 'LOBBY') {
      state.voteCounts = this.getVoteCounts();
      state.maps = MAP_LIST.map(m => ({ id: m.id, name: m.name }));
      state.hostId = this.hostId;
      state.settings = {
        mode: this.settings.mode,
        roundsToWin: this.settings.roundsToWin,
        roundDuration: this.settings.roundDuration,
        buyPhaseDuration: this.settings.buyPhaseDuration,
        bombTimer: this.settings.bombTimer,
        startingMoney: this.settings.startingMoney,
        enablePowerUps: this.settings.enablePowerUps
      };
    }
    return state;
  }

  broadcastState() {
    const fullState = this.buildState();
    if (this.displayConnected) {
      this.displayNamespace.emit('state_update', fullState);
    }
    // Mini état lobby pour les mobiles
    const lobbyPayload = {
      roundState: fullState.roundState,
      voteCounts: fullState.voteCounts,
      maps: fullState.maps,
      hostId: this.hostId,
      settings: fullState.settings,
      lockedHeroes: this.lockedHeroes,
      playerCount: this.playerService.getAll().length
    };
    this.mobileNamespace.emit('lobby_state', lobbyPayload);
  }

  syncHeroRoster() {
    this.mobileNamespace.emit('sync_roster', { lockedHeroes: this.lockedHeroes });
  }

  activateHeroPower(player, variant = 'A') {
    if (!player || player.isDead || !player.heroId) return;
    const now = Date.now();
    const enemyTeam = player.team === 'DEF' ? 'ATT' : 'DEF';
    const enemies = this.playerService.getAliveByTeam(enemyTeam);

    // ── Garde : pouvoir déjà utilisé ? ─────────────────────────────────────
    if (variant === 'A' && player.heroPowerUsed) return;
    if (variant === 'B' && player.heroPowerBUsed) return;

    switch (player.heroId) {

      // ── GOJO ─────────────────────────────────────────────────────────────
      case 'gojo': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          for (const e of enemies) e.frozenUntil = Math.max(e.frozenUntil, now + GOJO_FREEZE_DURATION_MS);
          this.displayNamespace.emit('hero_freeze', { durationMs: GOJO_FREEZE_DURATION_MS });
          this.displayNamespace.emit('sound_event', { type: 'powerup_collect', x: player.x, y: player.y });
        } else {
          // Violet Creux — orbe one-shot perçant
          player.heroPowerBUsed = true;
          const fakeWeapon = {
            damage: GOJO_VIOLET_DAMAGE,
            speed: GOJO_VIOLET_SPEED,
            projectileRadius: GOJO_VIOLET_RADIUS,
            pellets: 1,
            name: 'VioletCreux'
          };
          this.projectileService.create(player.id, player.x, player.y, player.rot, player.team, fakeWeapon);
          this.displayNamespace.emit('hero_violet', { x: player.x, y: player.y, angle: player.rot });
          this.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      // ── SUKUNA ───────────────────────────────────────────────────────────
      case 'sukuna': {
        if (variant !== 'A') break;
        player.heroPowerUsed = true;
        const durationMs = SUKUNA_ZONE_DURATION_SEC * 1000;
        this.heroZones.push({
          id: `sukuna_${++this._heroEntityId}`,
          ownerId: player.id, team: player.team,
          x: player.x, y: player.y,
          radius: SUKUNA_ZONE_RADIUS,
          expiresAt: now + durationMs,
          type: 'sukuna'
        });
        this.displayNamespace.emit('hero_zone', { type: 'sukuna', x: player.x, y: player.y, radius: SUKUNA_ZONE_RADIUS, durationMs });
        this.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        break;
      }

      // ── TOJI — passif, pas de pouvoir actif (A inutile) ──────────────────
      case 'toji':
        break;

      // ── JOTARO ───────────────────────────────────────────────────────────
      case 'jotaro': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          // Dash vers l'avant
          const newX = player.x + Math.cos(player.rot) * JOTARO_DASH_DIST;
          const newY = player.y + Math.sin(player.rot) * JOTARO_DASH_DIST;
          player.x = Math.max(0, Math.min(1920, newX));
          player.y = Math.max(0, Math.min(1080, newY));
          // Stun des ennemis proches à la destination
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < JOTARO_STUN_RADIUS) {
              e.stunUntil = Math.max(e.stunUntil, now + JOTARO_STUN_DURATION_MS);
            }
          }
          this.displayNamespace.emit('hero_dash', { x: player.x, y: player.y, ownerTeam: player.team });
        } else {
          // Za Warudo local — gel des ennemis dans un rayon
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < JOTARO_WARUDO_RADIUS) {
              e.frozenUntil = Math.max(e.frozenUntil, now + JOTARO_WARUDO_DURATION_MS);
            }
          }
          this.displayNamespace.emit('hero_warudo_local', { x: player.x, y: player.y, radius: JOTARO_WARUDO_RADIUS, durationMs: JOTARO_WARUDO_DURATION_MS });
        }
        break;
      }

      // ── DIO ───────────────────────────────────────────────────────────────
      case 'dio': {
        if (variant !== 'A') break;
        player.heroPowerUsed = true;
        // Gel global
        for (const e of enemies) e.frozenUntil = Math.max(e.frozenUntil, now + DIO_WARUDO_DURATION_MS);
        this.displayNamespace.emit('hero_freeze', { durationMs: DIO_WARUDO_DURATION_MS, color: 0xffee58 });
        // 15 couteaux en arc 120°
        const arcSpread = (2 * Math.PI) / 3; // 120°
        for (let i = 0; i < DIO_KNIFE_COUNT; i++) {
          const t = DIO_KNIFE_COUNT === 1 ? 0 : (i / (DIO_KNIFE_COUNT - 1) - 0.5);
          const a = player.rot + t * arcSpread;
          this.projectileService.create(player.id, player.x, player.y, a, player.team, {
            damage: 40, speed: 700, projectileRadius: 8, pellets: 1, name: 'Couteau'
          });
        }
        this.displayNamespace.emit('hero_dio_knives', { x: player.x, y: player.y, angle: player.rot });
        break;
      }

      // ── NARUTO ────────────────────────────────────────────────────────────
      case 'naruto': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          // 2 clones IA
          for (let i = 0; i < NARUTO_CLONE_COUNT; i++) {
            const offAngle = player.rot + (i === 0 ? -0.5 : 0.5);
            this.narutoClones.push({
              id: `clone_${++this._heroEntityId}`,
              x: player.x + Math.cos(offAngle) * 30,
              y: player.y + Math.sin(offAngle) * 30,
              ownerId: player.id, ownerTeam: player.team,
              spawnAt: now, health: 50, exploded: false
            });
          }
          this.displayNamespace.emit('hero_clones_spawn', { x: player.x, y: player.y, count: NARUTO_CLONE_COUNT, ownerTeam: player.team });
        } else {
          // Rasengan — projectile lent knockback
          player.heroPowerBUsed = true;
          this.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: NARUTO_RASENGAN_DAMAGE, speed: NARUTO_RASENGAN_SPEED,
            projectileRadius: NARUTO_RASENGAN_RADIUS, pellets: 1, name: 'Rasengan'
          });
          this.displayNamespace.emit('hero_rasengan', { x: player.x, y: player.y, angle: player.rot });
        }
        break;
      }

      // ── ITACHI ────────────────────────────────────────────────────────────
      case 'itachi': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          const durationMs = ITACHI_FLAME_DURATION_SEC * 1000;
          // 3 zones en ligne
          for (let i = 0; i < ITACHI_FLAME_COUNT; i++) {
            const dist = 80 + i * 120;
            this.heroZones.push({
              id: `flame_${++this._heroEntityId}`,
              ownerId: player.id, team: player.team,
              x: player.x + Math.cos(player.rot) * dist,
              y: player.y + Math.sin(player.rot) * dist,
              radius: ITACHI_FLAME_RADIUS,
              expiresAt: now + durationMs,
              type: 'itachi_flame'
            });
          }
          this.displayNamespace.emit('hero_flames', {
            x: player.x, y: player.y, angle: player.rot,
            count: ITACHI_FLAME_COUNT, radius: ITACHI_FLAME_RADIUS, durationMs
          });
        } else {
          // Tsukuyomi — contrôles inversés
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < ITACHI_REVERSE_RADIUS) {
              e.reversedUntil = Math.max(e.reversedUntil, now + ITACHI_REVERSE_DURATION_MS);
            }
          }
          this.displayNamespace.emit('hero_tsukuyomi', { x: player.x, y: player.y, radius: ITACHI_REVERSE_RADIUS, durationMs: ITACHI_REVERSE_DURATION_MS });
        }
        break;
      }

      // ── GOKU ──────────────────────────────────────────────────────────────
      case 'goku': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          // Kamehameha — rayon qui touche tous les ennemis sur la trajectoire
          const dir = { x: Math.cos(player.rot), y: Math.sin(player.rot) };
          const hit = [];
          for (const e of enemies) {
            const ex = e.x - player.x;
            const ey = e.y - player.y;
            const proj = ex * dir.x + ey * dir.y;
            if (proj < 0) continue;
            const perpDist = Math.abs(ex * dir.y - ey * dir.x);
            if (perpDist < GOKU_LASER_WIDTH) hit.push(e);
          }
          for (const e of hit) this.onProjectileHit(e, GOKU_LASER_DAMAGE, player.id, 'Kamehameha');
          this.displayNamespace.emit('hero_laser', { x: player.x, y: player.y, angle: player.rot, width: GOKU_LASER_WIDTH, ownerTeam: player.team });
          this.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          // Téléportation instantanée
          player.heroPowerBUsed = true;
          let nearest = null, nearestDist = Infinity;
          for (const e of enemies) {
            const d = Math.hypot(e.x - player.x, e.y - player.y);
            if (d < nearestDist) { nearestDist = d; nearest = e; }
          }
          if (nearest) {
            const offsetAngle = Math.random() * Math.PI * 2;
            player.x = nearest.x + Math.cos(offsetAngle) * 50;
            player.y = nearest.y + Math.sin(offsetAngle) * 50;
          }
          this.displayNamespace.emit('hero_teleport', { x: player.x, y: player.y, ownerTeam: player.team });
        }
        break;
      }

      // ── KILLUA ────────────────────────────────────────────────────────────
      case 'killua': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          player.invincibleUntil = now + KILLUA_GODSPEED_DURATION_MS;
          this.displayNamespace.emit('hero_godspeed', { id: player.id, durationMs: KILLUA_GODSPEED_DURATION_MS, ownerTeam: player.team });
        } else {
          // Palm Électrique — AoE stun
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < KILLUA_PALM_RADIUS) {
              this.onProjectileHit(e, KILLUA_PALM_DAMAGE, player.id, 'ElectricPalm');
              e.stunUntil = Math.max(e.stunUntil, now + KILLUA_PALM_STUN_MS);
            }
          }
          this.displayNamespace.emit('hero_palm', { x: player.x, y: player.y, radius: KILLUA_PALM_RADIUS });
          this.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      // ── LUFFY ─────────────────────────────────────────────────────────────
      case 'luffy': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < LUFFY_EMP_RADIUS) {
              e.silencedUntil = Math.max(e.silencedUntil, now + LUFFY_EMP_DURATION_MS);
            }
          }
          this.displayNamespace.emit('hero_emp', { x: player.x, y: player.y, radius: LUFFY_EMP_RADIUS, durationMs: LUFFY_EMP_DURATION_MS });
        } else {
          // Gear 5 — rayon élargi pendant 6s
          player.heroPowerBUsed = true;
          player.giantUntil = now + LUFFY_GEAR5_DURATION_MS;
          player.radius = (player.baseRadius ?? 16) * LUFFY_GEAR5_RADIUS_MULT;
          this.displayNamespace.emit('hero_gear5', { id: player.id, durationMs: LUFFY_GEAR5_DURATION_MS, ownerTeam: player.team });
        }
        break;
      }

      default: break;
    }
  }

  /** Expiration Gear 5 (Luffy B) */
  tickGiantExpiry() {
    const now = Date.now();
    for (const p of this.playerService.getAll()) {
      if (p.giantUntil > 0 && p.giantUntil <= now) {
        p.giantUntil = 0;
        p.radius = p.baseRadius ?? 16;
      }
    }
  }

  /** Tick IA des clones Naruto */
  tickNarutoClones(dt) {
    if (!this.narutoClones.length) return;
    const now = Date.now();
    const toRemove = [];
    for (const clone of this.narutoClones) {
      if (now - clone.spawnAt > NARUTO_CLONE_LIFETIME_SEC * 1000 || clone.exploded) {
        toRemove.push(clone);
        continue;
      }
      const enemies = this.playerService.getAliveByTeam(clone.ownerTeam === 'DEF' ? 'ATT' : 'DEF');
      let nearest = null, nearestDist = Infinity;
      for (const e of enemies) {
        const d = Math.hypot(e.x - clone.x, e.y - clone.y);
        if (d < nearestDist) { nearestDist = d; nearest = e; }
      }
      if (nearest) {
        const dx = nearest.x - clone.x;
        const dy = nearest.y - clone.y;
        const dist = Math.hypot(dx, dy) || 1;
        const move = Math.min(NARUTO_CLONE_SPEED * dt, dist);
        clone.x += (dx / dist) * move;
        clone.y += (dy / dist) * move;
        if (nearestDist < NARUTO_CLONE_EXPLODE_RADIUS) {
          // Explosion au contact
          clone.exploded = true;
          const owner = this.playerService.get(clone.ownerId);
          if (owner) this.onProjectileHit(nearest, NARUTO_CLONE_EXPLODE_DAMAGE, clone.ownerId, 'CloneExplosion');
          this.displayNamespace.emit('sound_event', { type: 'explosion', x: clone.x, y: clone.y });
          toRemove.push(clone);
        }
      }
    }
    if (toRemove.length) {
      const removeSet = new Set(toRemove);
      this.narutoClones = this.narutoClones.filter(c => !removeSet.has(c));
    }
  }

  /** Tick traînées électriques Killua */
  tickKilluaTrails() {
    const now = Date.now();
    // Placer une nouvelle trace si le joueur est en Godspeed
    for (const p of this.playerService.getAll()) {
      if (p.invincibleUntil > now && (p.vx !== 0 || p.vy !== 0)) {
        if (!p._lastTrailAt || now - p._lastTrailAt > 200) {
          p._lastTrailAt = now;
          this.killuaTrails.push({
            id: `trail_${++this._heroEntityId}`,
            x: p.x, y: p.y,
            ownerId: p.id, ownerTeam: p.team,
            expiresAt: now + KILLUA_TRAIL_LIFETIME_MS
          });
        }
      }
    }
    // Dégâts des trails sur ennemis qui marchent dessus
    const alive = this.playerService.getAll().filter(p => !p.isDead);
    const expiredTrails = [];
    for (const trail of this.killuaTrails) {
      if (now >= trail.expiresAt) { expiredTrails.push(trail); continue; }
      for (const p of alive) {
        if (p.team === trail.ownerTeam) continue;
        if (Math.hypot(p.x - trail.x, p.y - trail.y) < KILLUA_TRAIL_RADIUS + p.radius) {
          this.onProjectileHit(p, KILLUA_TRAIL_DAMAGE, trail.ownerId, 'ElectricTrail');
        }
      }
    }
    if (expiredTrails.length) {
      const rm = new Set(expiredTrails);
      this.killuaTrails = this.killuaTrails.filter(t => !rm.has(t));
    }
  }

  tickHeroZones(dt) {
    if (!this.heroZones.length) return;
    const now = Date.now();
    const stillActive = [];
    for (const zone of this.heroZones) {
      if (now >= zone.expiresAt) continue;
      const owner = this.playerService.get(zone.ownerId);
      if (!owner) { stillActive.push(zone); continue; }
      const enemies = this.playerService.getAliveByTeam(zone.team === 'DEF' ? 'ATT' : 'DEF');
      const dps = zone.type === 'itachi_flame' ? ITACHI_FLAME_DPS : SUKUNA_ZONE_DPS;
      const weaponName = zone.type === 'itachi_flame' ? 'Amaterasu' : 'SukunaZone';
      const damage = dps * dt;
      for (const target of enemies) {
        if (Math.hypot(target.x - zone.x, target.y - zone.y) <= zone.radius) {
          this.onProjectileHit(target, damage, owner.id, weaponName);
        }
      }
      stillActive.push(zone);
    }
    this.heroZones = stillActive;
  }
}
