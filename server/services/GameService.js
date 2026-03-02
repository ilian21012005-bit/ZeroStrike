/**
 * Service : logique de partie (rounds, bombe, scores, kill feed, broadcast état)
 * Orchestre PlayerService et ProjectileService + stats (classement SQLite)
 */
import { PlayerService } from './PlayerService.js';
import { ProjectileService } from './ProjectileService.js';
import { getMapData, MAP_LIST } from '../models/Map.js';
import { getWeapon, WEAPONS } from '../models/Weapon.js';
import {
  ROUND_DURATION, BUY_PHASE_DURATION, ROUND_END_DURATION,
  BOMB_TIMER, DEFUSE_RADIUS, MONEY_WIN, MONEY_LOSS, MONEY_KILL, ROUNDS_TO_WIN,
  KILLSTREAK_BOMBARDMENT, KILLSTREAK_DOGS, KILLSTREAK_DRONE,
  BOMBARDMENT_RADIUS, BOMBARDMENT_DAMAGE, BOMBARDMENT_DELAY_MS,
  STREAK_DOGS_COUNT, STREAK_DOGS_SPEED, STREAK_DOGS_DAMAGE, STREAK_DOGS_BITE_COOLDOWN_MS, STREAK_DOGS_LIFETIME_SEC,
  STREAK_MINI_DRONE_HP, STREAK_DRONE_SPEED, STREAK_DRONE_DAMAGE, STREAK_DRONE_FIRE_COOLDOWN_MS, STREAK_DRONE_LIFETIME_SEC, STREAK_DRONE_RADIUS, STREAK_DRONE_HP,
  PLAYER_MAX_HEALTH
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
    this.currentMapData = getMapData(this.currentMapId);
    this.walls = this.currentMapData.walls || [];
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

  startGameWithVote() {
    if (this.roundState !== 'LOBBY') return;
    if (this._countdownTimeout) return;

    const emitCountdown = (n) => {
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

  onInputMove(socketId, data) {
    if (this.roundState !== 'ACTION_PHASE') return; // joueurs figés en BUY_PHASE / ROUND_END
    if (!data || typeof data !== 'object') return;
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

    const socket = this.mobileNamespace.sockets.get(socketId);
    if (!socket) return;

    const weapon = getWeapon(player.currentWeapon);

    switch (type) {
      case 'SHOOT': {
        const now = Date.now();
        if (now - (player.lastShotAt || 0) < weapon.fireCooldownMs) break;
        player.lastShotAt = now;

        if (player.ammo > 0) {
          this.projectileService.create(player.id, player.x, player.y, player.rot, player.team, weapon);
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
    this.playerService.remove(socketId);
  }

  tick(dt) {
    if (this.roundState === 'LOBBY' || this.roundState === 'MATCH_OVER') return;

    if (this.roundState === 'BUY_PHASE') {
      this.phaseTime -= dt;
      if (this.phaseTime <= 0) {
        this.roundState = 'ACTION_PHASE';
        this.roundTime = ROUND_DURATION;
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
    if (this.roundTime <= 0) this.endRound('DEF');

    if (this.bomb?.planted) {
      this.bomb.timer -= dt;
      if (this.bomb.timer <= 0) this.endRound('ATT');
    }

    for (const player of this.playerService.getAll()) {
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

    this.tickStreakDogs(dt);
    this.tickStreakDrone(dt);

    const playersList = this.playerService.getAll();
    if (playersList.length > 0) {
      const defAlive = this.playerService.getAliveByTeam('DEF').length;
      const attAlive = this.playerService.getAliveByTeam('ATT').length;
      if (defAlive === 0) this.endRound('ATT');
      if (attAlive === 0 && !this.bomb?.planted) this.endRound('DEF');
    }
  }

  onProjectileHit(target, damage, killerId, weaponName = 'Rifle') {
    target.health = Math.max(0, (target.health || PLAYER_MAX_HEALTH) - damage);
    if (target.health <= 0) {
      target.isDead = true;
      target.killstreak = 0;
      target.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
    }

    const killer = this.playerService.get(killerId);
    const killerName = killer?.name || 'Player';
    const victimName = target.name || 'Player';
    if (target.health <= 0) {
      if (this.stats) this.stats.recordKill(killerName, victimName);
      if (killer) {
        killer.killstreak = (killer.killstreak || 0) + 1;
        killer.money += MONEY_KILL;
        const killerSocket = this.mobileNamespace.sockets.get(killerId);
        if (killerSocket) killerSocket.emit('ui_update', {
          money: killer.money, ammo: killer.ammo, ammoReserve: killer.ammoReserve, isDead: killer.isDead,
          killstreak: killer.killstreak,
          streakAvailable: this.getStreakAvailable(killer)
        });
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
    for (const p of players) {
      if (p.isDead) continue;
      const dist = Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2);
      if (dist < BOMBARDMENT_RADIUS) {
        p.health = Math.max(0, (p.health ?? PLAYER_MAX_HEALTH) - BOMBARDMENT_DAMAGE);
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

    // Distribution d'argent : gagnants +3000$, perdants +1500$
    for (const player of all) {
      const won = player.team === winner;
      player.money += won ? MONEY_WIN : MONEY_LOSS;
    }

    // Best of 5 : premier à 3 manches
    if (this.scores.ATT === ROUNDS_TO_WIN || this.scores.DEF === ROUNDS_TO_WIN) {
      this.roundState = 'MATCH_OVER';
      this.displayNamespace.emit('match_end', { winner: this.scores.ATT === ROUNDS_TO_WIN ? 'ATT' : 'DEF', scores: this.scores });
      this.broadcastState();
      setTimeout(() => this.backToLobby(), MATCH_OVER_DELAY_MS);
      return;
    }

    this.roundState = 'ROUND_END';
    this.phaseTime = ROUND_END_DURATION;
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
    const all = this.playerService.getAll();
    for (const p of all) {
      p.money = 800;
      p.currentWeapon = 'PISTOL';
      const w = getWeapon(p.currentWeapon);
      p.ammo = w.magSize;
      p.ammoReserve = w.reserveMax;
      p.health = p.maxHealth;
      p.killstreak = 0;
      p.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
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
    const all = this.playerService.getAll();
    const spawnCTPoints = this.currentMapData.spawnCTPoints || [this.currentMapData.spawnCT];
    const spawnTPoints = this.currentMapData.spawnTPoints || [this.currentMapData.spawnT];
    for (const player of all) {
      player.isDead = false;
      player.health = player.maxHealth;
      player.killstreak = 0;
      player.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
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
    this.phaseTime = BUY_PHASE_DURATION;
    this.bomb = null;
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
          nearest.health = Math.max(0, (nearest.health ?? PLAYER_MAX_HEALTH) - STREAK_DOGS_DAMAGE);
          if (nearest.health <= 0) {
            nearest.isDead = true;
            nearest.killstreak = 0;
            nearest.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
            const owner = this.playerService.get(dog.ownerId);
            const ownerName = owner?.name || 'Drone';
            if (this.stats && owner) this.stats.recordKill(ownerName, nearest.name);
            if (owner) {
              owner.killstreak = (owner.killstreak || 0) + 1;
              owner.money += MONEY_KILL;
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
        target.health = Math.max(0, (target.health ?? PLAYER_MAX_HEALTH) - STREAK_DRONE_DAMAGE);
        if (target.health <= 0) {
          target.isDead = true;
          target.killstreak = 0;
          target.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
          const owner = this.playerService.get(d.ownerId);
          const ownerName = owner?.name || 'Drone tueur';
          if (this.stats && owner) this.stats.recordKill(ownerName, target.name);
          if (owner) {
            owner.killstreak = (owner.killstreak || 0) + 1;
            owner.money += MONEY_KILL;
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
    const state = {
      players: this.playerService.getAll().map(p => ({
        id: p.id, name: p.name, x: p.x, y: p.y, rot: p.rot, team: p.team, isDead: p.isDead, weapon: p.currentWeapon,
        health: p.health ?? p.maxHealth, maxHealth: p.maxHealth
      })),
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
    }
    return state;
  }

  broadcastState() {
    if (this.displayConnected) {
      this.displayNamespace.emit('state_update', this.buildState());
    }
  }
}
