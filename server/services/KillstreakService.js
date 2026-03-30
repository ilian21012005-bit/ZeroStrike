/**
 * KillstreakService — Gestion des killstreaks (mini-drones, drone tueur, bombardement).
 *
 * Extrait de GameService pour réduire la taille du God Class.
 * Reçoit une référence au GameService (gs) pour accéder aux dépendances partagées
 * (playerService, displayNamespace, stats, settings, killFeed...).
 */
import {
  KILLSTREAK_BOMBARDMENT, KILLSTREAK_DOGS, KILLSTREAK_DRONE,
  BOMBARDMENT_RADIUS, BOMBARDMENT_DAMAGE, BOMBARDMENT_DELAY_MS,
  STREAK_DOGS_COUNT, STREAK_DOGS_SPEED, STREAK_DOGS_DAMAGE,
  STREAK_DOGS_BITE_COOLDOWN_MS, STREAK_DOGS_LIFETIME_SEC,
  STREAK_MINI_DRONE_HP, STREAK_DRONE_SPEED, STREAK_DRONE_DAMAGE,
  STREAK_DRONE_FIRE_COOLDOWN_MS, STREAK_DRONE_LIFETIME_SEC,
  STREAK_DRONE_RADIUS, STREAK_DRONE_HP,
  PLAYER_MAX_HEALTH, MONEY_KILL
} from '../config/constants.js';

export class KillstreakService {
  /** @param {import('./GameService.js').GameService} gs */
  constructor(gs) {
    this.gs = gs;
    this.streakDogs      = [];   // { id, x, y, ownerId, ownerTeam, health, lastBiteAt, spawnAt }
    this.streakDrone     = null; // { id, x, y, ownerId, ownerTeam, health, targetId, lastShotAt, spawnAt }
    this.pendingBombardment = null; // { x, y, ownerId, ownerTeam, impactAt }
    this._entityId       = 0;
  }

  /** Remet à zéro toutes les entités streak (fin de round, retour lobby, forceBackToLobby). */
  reset() {
    this.streakDogs = [];
    this.streakDrone = null;
    this.pendingBombardment = null;
  }

  getStreakAvailable(player) {
    const k = player.killstreak || 0;
    const u = player.streakUsed || {};
    return {
      BOMBARDMENT: k >= KILLSTREAK_BOMBARDMENT && !u.BOMBARDMENT,
      DOGS:        k >= KILLSTREAK_DOGS        && !u.DOGS,
      DRONE:       k >= KILLSTREAK_DRONE       && !u.DRONE
    };
  }

  getBombardmentTarget(zone) {
    const sites = this.gs.currentMapData.bombSites || [];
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
    if (this.gs.roundState !== 'ACTION_PHASE') return;
    const player = this.gs.playerService.get(socketId);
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
      this.gs.displayNamespace.emit('streak_bombardment_start', {
        x: target.x, y: target.y, impactInMs: BOMBARDMENT_DELAY_MS
      });
      setTimeout(() => this.applyBombardmentDamage(target.x, target.y), BOMBARDMENT_DELAY_MS);
      this.gs._emitPlayerUpdate(player);
      return;
    }

    if (streakType === 'DOGS') {
      player.streakUsed.DOGS = true;
      const now = Date.now();
      for (let i = 0; i < STREAK_DOGS_COUNT; i++) {
        const offset = (i - 1) * 40;
        this.streakDogs.push({
          id: `drone_${++this._entityId}`,
          x: player.x + offset,
          y: player.y - 30,
          ownerId: player.id,
          ownerTeam: player.team,
          health: STREAK_MINI_DRONE_HP,
          lastBiteAt: 0,
          spawnAt: now
        });
      }
      this.gs.displayNamespace.emit('streak_dogs_spawn', {
        dogs: this.streakDogs.map(d => ({ id: d.id, x: d.x, y: d.y, ownerTeam: d.ownerTeam, health: d.health }))
      });
      this.gs._emitPlayerUpdate(player);
      return;
    }

    if (streakType === 'DRONE') {
      if (this.streakDrone) return;
      player.streakUsed.DRONE = true;
      const now = Date.now();
      this.streakDrone = {
        id: `drone_killer_${++this._entityId}`,
        x: player.x,
        y: player.y - 80,
        ownerId: player.id,
        ownerTeam: player.team,
        health: STREAK_DRONE_HP,
        targetId: null,
        lastShotAt: 0,
        spawnAt: now
      };
      this.gs.displayNamespace.emit('streak_drone_spawn', {
        drone: { id: this.streakDrone.id, x: this.streakDrone.x, y: this.streakDrone.y, ownerTeam: this.streakDrone.ownerTeam, health: this.streakDrone.health }
      });
      this.gs._emitPlayerUpdate(player);
    }
  }

  onStreakHit(streakId, damage, ownerId, weaponName) {
    const mini = this.streakDogs.find(d => d.id === streakId);
    if (mini) {
      mini.health = (mini.health ?? STREAK_MINI_DRONE_HP) - damage;
      if (mini.health <= 0) {
        this.streakDogs.splice(this.streakDogs.indexOf(mini), 1);
        const killer = this.gs.playerService.get(ownerId);
        const killerName = killer?.name || 'Player';
        this.gs.killFeed.unshift({ killer: killerName, victim: 'Drone', weapon: weaponName });
        if (this.gs.killFeed.length > 5) this.gs.killFeed.pop();
        this.gs.displayNamespace.emit('kill_feed', { killer: killerName, victim: 'Drone', weapon: weaponName });
        this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: mini.x, y: mini.y });
      }
      return;
    }
    if (this.streakDrone && this.streakDrone.id === streakId) {
      this.streakDrone.health = (this.streakDrone.health ?? STREAK_DRONE_HP) - damage;
      if (this.streakDrone.health <= 0) {
        const killer = this.gs.playerService.get(ownerId);
        const killerName = killer?.name || 'Player';
        this.gs.killFeed.unshift({ killer: killerName, victim: 'Drone tueur', weapon: weaponName });
        if (this.gs.killFeed.length > 5) this.gs.killFeed.pop();
        this.gs.displayNamespace.emit('kill_feed', { killer: killerName, victim: 'Drone tueur', weapon: weaponName });
        this.gs.displayNamespace.emit('streak_drone_ended', { id: this.streakDrone.id });
        this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: this.streakDrone.x, y: this.streakDrone.y });
        this.streakDrone = null;
      }
    }
  }

  applyBombardmentDamage(x, y) {
    const bombardmentOwnerId = this.pendingBombardment?.ownerId ?? null;
    this.pendingBombardment = null;
    if (this.gs.roundState !== 'ACTION_PHASE') return;
    this.gs.displayNamespace.emit('streak_bombardment_impact', { x, y });
    this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x, y });
    const players = this.gs.playerService.getAll().slice();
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
        if (remaining > 0) p.health = Math.max(0, (p.health ?? PLAYER_MAX_HEALTH) - remaining);
        if (p.health <= 0) {
          p.isDead = true;
          p.sprayAccumRad = 0;
          p.killstreak = 0;
          p.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
          this.gs.killFeed.unshift({ killer: 'Bombardement', victim: p.name, weapon: 'Missile' });
          if (this.gs.killFeed.length > 5) this.gs.killFeed.pop();
          this.gs.displayNamespace.emit('kill_feed', { killer: 'Bombardement', victim: p.name, weapon: 'Missile' });

          // Mode DM : comptabiliser le frag et planifier le respawn
          if (this.gs.settings.mode === 'DM') {
            const owner = this.gs.playerService.get(bombardmentOwnerId);
            const ownerTeam = owner?.team;
            if (ownerTeam) {
              this.gs.roundKills[ownerTeam] = (this.gs.roundKills[ownerTeam] || 0) + 1;
              const dmLimit = this.gs.settings.dmKillLimit ?? 0;
              if (dmLimit > 0 && this.gs.roundKills[ownerTeam] >= dmLimit) {
                this.gs._emitPlayerUpdate(p);
                this.gs.markDirty();
                this.gs.endRound(ownerTeam);
                return;
              }
            }
            this.gs.scheduleRespawn(p.id);
          }
        }
        this.gs._emitPlayerUpdate(p);
      }
    }
    this.gs.markDirty();
  }

  /** Appelé à chaque tick — délègue aux sous-ticks. */
  tick(dt) {
    this._tickDogs(dt);
    this._tickDrone(dt);
  }

  _tickDogs(dt) {
    const now = Date.now();
    const toRemove = [];
    for (const dog of this.streakDogs) {
      if (now - dog.spawnAt > STREAK_DOGS_LIFETIME_SEC * 1000) {
        toRemove.push(dog);
        continue;
      }
      const enemies = this.gs.playerService.getAliveByTeam(dog.ownerTeam === 'DEF' ? 'ATT' : 'DEF');
      let nearest = null, nearestDist = Infinity;
      for (const e of enemies) {
        const d = Math.hypot(e.x - dog.x, e.y - dog.y);
        if (d < nearestDist) { nearestDist = d; nearest = e; }
      }
      if (nearest) {
        const dx = nearest.x - dog.x;
        const dy = nearest.y - dog.y;
        const dist = Math.hypot(dx, dy) || 1;
        dog.x += (dx / dist) * Math.min(STREAK_DOGS_SPEED * dt, dist);
        dog.y += (dy / dist) * Math.min(STREAK_DOGS_SPEED * dt, dist);
        if (nearestDist < 28 && now - dog.lastBiteAt >= STREAK_DOGS_BITE_COOLDOWN_MS) {
          dog.lastBiteAt = now;
          let remaining = STREAK_DOGS_DAMAGE;
          if (nearest.shieldHealth && nearest.shieldUntil && nearest.shieldUntil > now) {
            const absorbed = Math.min(remaining, nearest.shieldHealth);
            nearest.shieldHealth -= absorbed;
            remaining -= absorbed;
          }
          if (remaining > 0) nearest.health = Math.max(0, (nearest.health ?? PLAYER_MAX_HEALTH) - remaining);
          if (nearest.health <= 0) {
            nearest.isDead = true;
            nearest.sprayAccumRad = 0;
            nearest.killstreak = 0;
            nearest.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
            const owner = this.gs.playerService.get(dog.ownerId);
            const ownerName = owner?.name || 'Drone';
            if (this.gs.stats && owner) this.gs.stats.recordKill(ownerName, nearest.name);
            if (owner) {
              owner.killstreak = (owner.killstreak || 0) + 1;
              owner.money += this.gs.settings.moneyKill ?? MONEY_KILL;
              this.gs._emitPlayerUpdate(owner);
            }
            this.gs.killFeed.unshift({ killer: ownerName, victim: nearest.name, weapon: 'Drone' });
            if (this.gs.killFeed.length > 5) this.gs.killFeed.pop();
            this.gs.displayNamespace.emit('kill_feed', { killer: ownerName, victim: nearest.name, weapon: 'Drone' });
            this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: nearest.x, y: nearest.y });

            // Mode DM : comptabiliser le frag, vérifier kill limit, planifier le respawn
            if (this.gs.settings.mode === 'DM') {
              if (owner?.team) {
                this.gs.roundKills[owner.team] = (this.gs.roundKills[owner.team] || 0) + 1;
                const dmLimit = this.gs.settings.dmKillLimit ?? 0;
                if (dmLimit > 0 && this.gs.roundKills[owner.team] >= dmLimit) {
                  this.gs._emitPlayerUpdate(nearest);
                  this.gs.endRound(owner.team);
                  return;
                }
              }
              this.gs.scheduleRespawn(nearest.id);
            }
          }
          this.gs._emitPlayerUpdate(nearest);
        }
      }
    }
    if (toRemove.length) {
      const rm = new Set(toRemove);
      this.streakDogs = this.streakDogs.filter(d => !rm.has(d));
    }
  }

  _tickDrone(dt) {
    if (!this.streakDrone) return;
    const d = this.streakDrone;
    const now = Date.now();
    if (now - d.spawnAt > STREAK_DRONE_LIFETIME_SEC * 1000) {
      this.gs.displayNamespace.emit('streak_drone_ended', { id: d.id });
      this.streakDrone = null;
      return;
    }
    const enemies = this.gs.playerService.getAliveByTeam(d.ownerTeam === 'DEF' ? 'ATT' : 'DEF');
    let target = d.targetId ? this.gs.playerService.get(d.targetId) : null;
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
      if (move > 0) { d.x += (dx / dist) * move; d.y += (dy / dist) * move; }
      if (dist < 200 && now - d.lastShotAt >= STREAK_DRONE_FIRE_COOLDOWN_MS) {
        d.lastShotAt = now;
        let remaining = STREAK_DRONE_DAMAGE;
        if (target.shieldHealth && target.shieldUntil && target.shieldUntil > now) {
          const absorbed = Math.min(remaining, target.shieldHealth);
          target.shieldHealth -= absorbed;
          remaining -= absorbed;
        }
        if (remaining > 0) target.health = Math.max(0, (target.health ?? PLAYER_MAX_HEALTH) - remaining);
        if (target.health <= 0) {
          target.isDead = true;
          target.sprayAccumRad = 0;
          target.killstreak = 0;
          target.streakUsed = { BOMBARDMENT: false, DOGS: false, DRONE: false };
          const owner = this.gs.playerService.get(d.ownerId);
          const ownerName = owner?.name || 'Drone tueur';
          if (this.gs.stats && owner) this.gs.stats.recordKill(ownerName, target.name);
          if (owner) {
            owner.killstreak = (owner.killstreak || 0) + 1;
            owner.money += this.gs.settings.moneyKill ?? MONEY_KILL;
            this.gs._emitPlayerUpdate(owner);
          }
          this.gs.killFeed.unshift({ killer: ownerName, victim: target.name, weapon: 'Laser' });
          if (this.gs.killFeed.length > 5) this.gs.killFeed.pop();
          this.gs.displayNamespace.emit('kill_feed', { killer: ownerName, victim: target.name, weapon: 'Laser' });

          // Mode DM : comptabiliser le frag, vérifier kill limit, planifier le respawn
          if (this.gs.settings.mode === 'DM') {
            if (owner?.team) {
              this.gs.roundKills[owner.team] = (this.gs.roundKills[owner.team] || 0) + 1;
              const dmLimit = this.gs.settings.dmKillLimit ?? 0;
              if (dmLimit > 0 && this.gs.roundKills[owner.team] >= dmLimit) {
                this.gs.displayNamespace.emit('sound_event', { type: 'shoot', x: d.x, y: d.y, weaponId: 'STREAK_DRONE' });
                this.gs._emitPlayerUpdate(target);
                this.gs.endRound(owner.team);
                return;
              }
            }
            this.gs.scheduleRespawn(target.id);
          }
        }
        this.gs.displayNamespace.emit('sound_event', { type: 'shoot', x: d.x, y: d.y, weaponId: 'STREAK_DRONE' });
        this.gs._emitPlayerUpdate(target);
        if (target.health <= 0) d.targetId = null;
      }
    }
  }
}
