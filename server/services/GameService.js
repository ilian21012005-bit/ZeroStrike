/**
 * Service : logique de partie (rounds, bombe, scores, kill feed, broadcast état)
 * Orchestre PlayerService et ProjectileService + stats (classement SQLite)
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
  GOJO_FREEZE_DURATION_MS,
  SUKUNA_ZONE_RADIUS,
  SUKUNA_ZONE_DURATION_SEC,
  SUKUNA_ZONE_DPS
} from '../config/constants.js';
import { circleCollision } from '../utils/physics.js';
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
      startingMoney: 800,
      moneyWin: MONEY_WIN,
      moneyLoss: MONEY_LOSS,
      moneyKill: MONEY_KILL,
      enablePowerUps: true
    };

    // Stats de manche (pour le mode Deathmatch)
    this.roundKills = { ATT: 0, DEF: 0 };
    this.hostId = null;
    /** Héros verrouillés pour la manche courante : heroId -> playerId */
    this.lockedHeroes = {};
    /** Zones de héros (ex. Sukuna) actives : DoT de zone */
    this.heroZones = [];
  }

  async init() {
    this.currentMapData = await getMapData(this.currentMapId);
    this.walls = this.currentMapData.walls || [];
    this.powerUpManager = new PowerUpManager(this.displayNamespace, this.currentMapData);
    this.roundKills = { ATT: 0, DEF: 0 };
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
        hypothesisId: 'H3',
        location: 'server/services/GameService.js:71-76',
        message: 'game_init',
        data: {
          currentMapId: this.currentMapId,
          hasMapData: !!this.currentMapData,
          wallsCount: this.walls.length,
          hasPowerUpManager: !!this.powerUpManager
        },
        timestamp: Date.now()
      })
    }).catch(() => {});
    // #endregion
  }

  onDisplayConnect(socket) {
    this.displayConnected = true;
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
        this.currentMapData = await getMapData(chosenId);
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

  onDisplayDisconnect() {
    this.displayConnected = false;
  }

  onPlayerJoin(socket, { name, team }) {
    const validTeam = team === 'ATT' ? 'ATT' : 'DEF';
    const player = this.playerService.add(socket.id, name || 'Joueur', validTeam);

    if (!player) {
      socket.emit('ui_update', { error: 'Serveur plein' });
      return;
    }

    // Premier joueur mobile connecté devient host si aucun host défini
    if (!this.hostId) {
      this.hostId = socket.id;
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
    player.heroPowerUsed = false;
    this.lockedHeroes[hero.id] = player.id;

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
    if (this.roundState !== 'ACTION_PHASE') return; // joueurs figés en BUY_PHASE / ROUND_END
    if (!data || typeof data !== 'object') return;
    const player = this.playerService.get(socketId);
    const now = Date.now();
    if (player && player.frozenUntil && player.frozenUntil > now) return;
    const angle = Number(data.angle);
    const force = Math.max(0, Math.min(1, Number(data.force) || 0));
    this.playerService.updateInputMove(socketId, { angle: isNaN(angle) ? 0 : angle, force });
  }

  onInputAim(socketId, { angle }) {
    const player = this.playerService.get(socketId);
    if (player && !player.isDead) player.rot = angle;
  }

  onInputAction(socketId, { type, data }) {
    const player = this.playerService.get(socketId);
    if (!player || player.isDead) return;
    if (type !== 'RELOAD' && this.roundState !== 'ACTION_PHASE') return; // PLANT/DEFUSE/SHOOT uniquement en ACTION_PHASE
    const now = Date.now();
    if (player.frozenUntil && player.frozenUntil > now) return;

    const socket = this.mobileNamespace.sockets.get(socketId);
    if (!socket) return;

    const weapon = getWeapon(player.currentWeapon);

    switch (type) {
      case 'SHOOT': {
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
              this.bomb = { planted: true, siteId: site.id, x: player.x, y: player.y, timer: BOMB_TIMER, planterName: player.name };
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
        this.activateHeroPower(player);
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
    this.playerService.remove(socketId);
    if (wasHost) {
      const remaining = this.playerService.getAll();
      this.hostId = remaining.length ? remaining[0].id : null;
    }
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
    }

    if (this.bomb?.planted) {
      this.bomb.timer -= dt;
      if (this.bomb.timer <= 0) this.endRound('ATT');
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
    this.tickStreakDogs(dt);
    this.tickStreakDrone(dt);

    const playersList = allPlayers;
    if (this.settings.mode !== 'DM' && playersList.length > 0) {
      const defAlive = this.playerService.getAliveByTeam('DEF').length;
      const attAlive = this.playerService.getAliveByTeam('ATT').length;
      if (defAlive === 0) this.endRound('ATT');
      if (attAlive === 0 && !this.bomb?.planted) this.endRound('DEF');
    }
  }

  onProjectileHit(target, damage, killerId, weaponName = 'Rifle') {
    const now = Date.now();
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
    setTimeout(() => {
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
  }

  handlePowerUpPickups() {
    if (!this.powerUpManager || !this.powerUpManager.powerUps.length) return;
    const players = this.playerService.getAll().filter((p) => !p.isDead);
    if (!players.length) return;
    const now = Date.now();
    for (const player of players) {
      const hasMagnet = player.magnetUntil && player.magnetUntil > now;
      const radiusSq = hasMagnet ? 90 * 90 : 40 * 40;
      for (const pu of [...this.powerUpManager.powerUps]) {
        const dx = pu.x - player.x;
        const dy = pu.y - player.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= radiusSq) {
          this.applyPowerUpEffect(player, pu, now);
          this.powerUpManager.removePowerUpById(pu.id);
          break;
        }
      }
    }
  }

  applyPowerUpEffect(player, powerUp, now) {
    const durationMs = (powerUp.effectDurationSec ?? 10) * 1000;
    switch (powerUp.type) {
      case 'speed':
        player.speedBoostUntil = now + durationMs;
        break;
      case 'damage':
        player.damageBoostUntil = now + durationMs;
        break;
      case 'shield': {
        player.shieldUntil = now + durationMs;
        // Shield se cumule jusqu'à un certain max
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
        maxHealth: player.maxHealth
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
      this.displayNamespace.emit('match_end', { winner: this.scores.ATT === ROUNDS_TO_WIN ? 'ATT' : 'DEF', scores: this.scores });
      this.broadcastState();
      setTimeout(() => this.backToLobby(), MATCH_OVER_DELAY_MS);
      return;
    }

    this.roundState = 'ROUND_END';
    this.roundKills = { ATT: 0, DEF: 0 };
    this.phaseTime = ROUND_END_DURATION;
    this.lockedHeroes = {};
    this.respawnAllPlayers();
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
      p.money = this.settings.startingMoney ?? 800;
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
      player.magnetUntil = 0;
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
    this.respawnAllPlayers();
    this.emitGamePhaseToMobiles();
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
    for (const dog of toRemove) this.streakDogs.splice(this.streakDogs.indexOf(dog), 1);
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
      pendingBombardment: this.pendingBombardment ? { x: this.pendingBombardment.x, y: this.pendingBombardment.y } : null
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
      lockedHeroes: this.lockedHeroes
    };
    this.mobileNamespace.emit('lobby_state', lobbyPayload);
    this.syncHeroRoster();
  }

  syncHeroRoster() {
    this.mobileNamespace.emit('sync_roster', { lockedHeroes: this.lockedHeroes });
  }

  activateHeroPower(player) {
    if (!player || player.isDead || !player.heroId || player.heroPowerUsed) return;
    const now = Date.now();
    if (player.heroId === 'gojo') {
      player.heroPowerUsed = true;
      const enemies = this.playerService.getAliveByTeam(player.team === 'DEF' ? 'ATT' : 'DEF');
      for (const e of enemies) {
        e.frozenUntil = Math.max(e.frozenUntil || 0, now + GOJO_FREEZE_DURATION_MS);
      }
      this.displayNamespace.emit('hero_freeze', { durationMs: GOJO_FREEZE_DURATION_MS });
      this.displayNamespace.emit('sound_event', { type: 'powerup_collect', x: player.x, y: player.y });
    } else if (player.heroId === 'sukuna') {
      player.heroPowerUsed = true;
      const id = `sukuna_${Date.now()}`;
      const durationMs = SUKUNA_ZONE_DURATION_SEC * 1000;
      this.heroZones.push({
        id,
        ownerId: player.id,
        team: player.team,
        x: player.x,
        y: player.y,
        radius: SUKUNA_ZONE_RADIUS,
        expiresAt: now + durationMs
      });
      this.displayNamespace.emit('hero_zone', {
        type: 'sukuna',
        x: player.x,
        y: player.y,
        radius: SUKUNA_ZONE_RADIUS,
        durationMs
      });
      this.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
    }
  }

  tickHeroZones(dt) {
    if (!this.heroZones.length) return;
    const now = Date.now();
    const stillActive = [];
    for (const zone of this.heroZones) {
      if (now >= zone.expiresAt) continue;
      const owner = this.playerService.get(zone.ownerId);
      if (!owner) continue;
      const enemies = this.playerService.getAliveByTeam(zone.team === 'DEF' ? 'ATT' : 'DEF');
      const damage = SUKUNA_ZONE_DPS * dt;
      for (const target of enemies) {
        const dx = target.x - zone.x;
        const dy = target.y - zone.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= zone.radius) {
          this.onProjectileHit(target, damage, owner.id, 'SukunaZone');
        }
      }
      stillActive.push(zone);
    }
    this.heroZones = stillActive;
  }
}
