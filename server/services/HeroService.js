/**
 * HeroService — Gestion des pouvoirs de héros (activation + ticks IA).
 *
 * Extrait de GameService pour réduire la taille du God Class.
 * Reçoit une référence au GameService (gs) pour accéder aux dépendances partagées.
 */
import {
  GOJO_FREEZE_DURATION_MS, GOJO_VIOLET_DAMAGE, GOJO_VIOLET_RADIUS, GOJO_VIOLET_SPEED,
  SUKUNA_ZONE_RADIUS, SUKUNA_ZONE_DURATION_SEC, SUKUNA_ZONE_DPS,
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
  LUFFY_GEAR5_DURATION_MS, LUFFY_GEAR5_RADIUS_MULT,
  SUKUNA_ZONE_DPS as _sukuna
} from '../config/constants.js';

export class HeroService {
  /** @param {import('./GameService.js').GameService} gs */
  constructor(gs) {
    this.gs = gs;
    this.heroZones     = []; // { id, ownerId, team, x, y, radius, expiresAt, type }
    this.narutoClones  = []; // { id, x, y, ownerId, ownerTeam, spawnAt, health, exploded }
    this.killuaTrails  = []; // { id, x, y, ownerId, ownerTeam, expiresAt }
    this._entityId     = 0;
  }

  /** Remet à zéro toutes les entités héros (fin de round, retour lobby). */
  reset() {
    this.heroZones    = [];
    this.narutoClones = [];
    this.killuaTrails = [];
  }

  activateHeroPower(player, variant = 'A') {
    if (!player || player.isDead || !player.heroId) return;
    const now = Date.now();
    const enemyTeam = player.team === 'DEF' ? 'ATT' : 'DEF';
    const enemies = this.gs.playerService.getAliveByTeam(enemyTeam);

    if (variant === 'A' && player.heroPowerUsed)  return;
    if (variant === 'B' && player.heroPowerBUsed) return;

    switch (player.heroId) {

      case 'gojo': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          for (const e of enemies) e.frozenUntil = Math.max(e.frozenUntil, now + GOJO_FREEZE_DURATION_MS);
          this.gs.displayNamespace.emit('hero_freeze', { durationMs: GOJO_FREEZE_DURATION_MS });
          this.gs.displayNamespace.emit('sound_event', { type: 'powerup_collect', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: GOJO_VIOLET_DAMAGE, speed: GOJO_VIOLET_SPEED,
            projectileRadius: GOJO_VIOLET_RADIUS, pellets: 1, name: 'VioletCreux'
          });
          this.gs.displayNamespace.emit('hero_violet', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'sukuna': {
        if (variant !== 'A') break;
        player.heroPowerUsed = true;
        const durationMs = SUKUNA_ZONE_DURATION_SEC * 1000;
        this.heroZones.push({
          id: `sukuna_${++this._entityId}`, ownerId: player.id, team: player.team,
          x: player.x, y: player.y, radius: SUKUNA_ZONE_RADIUS,
          expiresAt: now + durationMs, type: 'sukuna'
        });
        this.gs.displayNamespace.emit('hero_zone', { type: 'sukuna', x: player.x, y: player.y, radius: SUKUNA_ZONE_RADIUS, durationMs });
        this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        break;
      }

      case 'toji': break;

      case 'jotaro': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          player.x = Math.max(0, Math.min(1920, player.x + Math.cos(player.rot) * JOTARO_DASH_DIST));
          player.y = Math.max(0, Math.min(1080, player.y + Math.sin(player.rot) * JOTARO_DASH_DIST));
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < JOTARO_STUN_RADIUS)
              e.stunUntil = Math.max(e.stunUntil, now + JOTARO_STUN_DURATION_MS);
          }
          this.gs.displayNamespace.emit('hero_dash', { x: player.x, y: player.y, ownerTeam: player.team });
        } else {
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < JOTARO_WARUDO_RADIUS)
              e.frozenUntil = Math.max(e.frozenUntil, now + JOTARO_WARUDO_DURATION_MS);
          }
          this.gs.displayNamespace.emit('hero_warudo_local', { x: player.x, y: player.y, radius: JOTARO_WARUDO_RADIUS, durationMs: JOTARO_WARUDO_DURATION_MS });
        }
        break;
      }

      case 'dio': {
        if (variant !== 'A') break;
        player.heroPowerUsed = true;
        for (const e of enemies) e.frozenUntil = Math.max(e.frozenUntil, now + DIO_WARUDO_DURATION_MS);
        this.gs.displayNamespace.emit('hero_freeze', { durationMs: DIO_WARUDO_DURATION_MS, color: 0xffee58 });
        const arcSpread = (2 * Math.PI) / 3;
        for (let i = 0; i < DIO_KNIFE_COUNT; i++) {
          const t = DIO_KNIFE_COUNT === 1 ? 0 : (i / (DIO_KNIFE_COUNT - 1) - 0.5);
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot + t * arcSpread, player.team, {
            damage: 40, speed: 700, projectileRadius: 8, pellets: 1, name: 'Couteau'
          });
        }
        this.gs.displayNamespace.emit('hero_dio_knives', { x: player.x, y: player.y, angle: player.rot });
        break;
      }

      case 'naruto': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          for (let i = 0; i < NARUTO_CLONE_COUNT; i++) {
            const offAngle = player.rot + (i === 0 ? -0.5 : 0.5);
            this.narutoClones.push({
              id: `clone_${++this._entityId}`,
              x: player.x + Math.cos(offAngle) * 30,
              y: player.y + Math.sin(offAngle) * 30,
              ownerId: player.id, ownerTeam: player.team,
              spawnAt: now, health: 50, exploded: false
            });
          }
          this.gs.displayNamespace.emit('hero_clones_spawn', { x: player.x, y: player.y, count: NARUTO_CLONE_COUNT, ownerTeam: player.team });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: NARUTO_RASENGAN_DAMAGE, speed: NARUTO_RASENGAN_SPEED,
            projectileRadius: NARUTO_RASENGAN_RADIUS, pellets: 1, name: 'Rasengan'
          });
          this.gs.displayNamespace.emit('hero_rasengan', { x: player.x, y: player.y, angle: player.rot });
        }
        break;
      }

      case 'itachi': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          const durationMs = ITACHI_FLAME_DURATION_SEC * 1000;
          for (let i = 0; i < ITACHI_FLAME_COUNT; i++) {
            const dist = 80 + i * 120;
            this.heroZones.push({
              id: `flame_${++this._entityId}`, ownerId: player.id, team: player.team,
              x: player.x + Math.cos(player.rot) * dist,
              y: player.y + Math.sin(player.rot) * dist,
              radius: ITACHI_FLAME_RADIUS, expiresAt: now + durationMs, type: 'itachi_flame'
            });
          }
          this.gs.displayNamespace.emit('hero_flames', {
            x: player.x, y: player.y, angle: player.rot,
            count: ITACHI_FLAME_COUNT, radius: ITACHI_FLAME_RADIUS, durationMs
          });
        } else {
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < ITACHI_REVERSE_RADIUS)
              e.reversedUntil = Math.max(e.reversedUntil, now + ITACHI_REVERSE_DURATION_MS);
          }
          this.gs.displayNamespace.emit('hero_tsukuyomi', { x: player.x, y: player.y, radius: ITACHI_REVERSE_RADIUS, durationMs: ITACHI_REVERSE_DURATION_MS });
        }
        break;
      }

      case 'goku': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          const dir = { x: Math.cos(player.rot), y: Math.sin(player.rot) };
          for (const e of enemies) {
            const ex = e.x - player.x, ey = e.y - player.y;
            const proj = ex * dir.x + ey * dir.y;
            if (proj >= 0 && Math.abs(ex * dir.y - ey * dir.x) < GOKU_LASER_WIDTH)
              this.gs.onProjectileHit(e, GOKU_LASER_DAMAGE, player.id, 'Kamehameha');
          }
          this.gs.displayNamespace.emit('hero_laser', { x: player.x, y: player.y, angle: player.rot, width: GOKU_LASER_WIDTH, ownerTeam: player.team });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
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
          this.gs.displayNamespace.emit('hero_teleport', { x: player.x, y: player.y, ownerTeam: player.team });
        }
        break;
      }

      case 'killua': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          player.invincibleUntil = now + KILLUA_GODSPEED_DURATION_MS;
          this.gs.displayNamespace.emit('hero_godspeed', { id: player.id, durationMs: KILLUA_GODSPEED_DURATION_MS, ownerTeam: player.team });
        } else {
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < KILLUA_PALM_RADIUS) {
              this.gs.onProjectileHit(e, KILLUA_PALM_DAMAGE, player.id, 'ElectricPalm');
              e.stunUntil = Math.max(e.stunUntil, now + KILLUA_PALM_STUN_MS);
            }
          }
          this.gs.displayNamespace.emit('hero_palm', { x: player.x, y: player.y, radius: KILLUA_PALM_RADIUS });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'luffy': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < LUFFY_EMP_RADIUS)
              e.silencedUntil = Math.max(e.silencedUntil, now + LUFFY_EMP_DURATION_MS);
          }
          this.gs.displayNamespace.emit('hero_emp', { x: player.x, y: player.y, radius: LUFFY_EMP_RADIUS, durationMs: LUFFY_EMP_DURATION_MS });
        } else {
          player.heroPowerBUsed = true;
          player.giantUntil = now + LUFFY_GEAR5_DURATION_MS;
          player.radius = (player.baseRadius ?? 16) * LUFFY_GEAR5_RADIUS_MULT;
          this.gs.displayNamespace.emit('hero_gear5', { id: player.id, durationMs: LUFFY_GEAR5_DURATION_MS, ownerTeam: player.team });
        }
        break;
      }

      default: break;
    }
  }

  /** Appelé à chaque tick — délègue aux sous-ticks. */
  tick(dt) {
    this._tickZones(dt);
    this._tickNarutoClones(dt);
    this._tickKilluaTrails();
    this._tickGiantExpiry();
  }

  _tickGiantExpiry() {
    const now = Date.now();
    for (const p of this.gs.playerService.getAll()) {
      if (p.giantUntil > 0 && p.giantUntil <= now) {
        p.giantUntil = 0;
        p.radius = p.baseRadius ?? 16;
      }
    }
  }

  _tickNarutoClones(dt) {
    if (!this.narutoClones.length) return;
    const now = Date.now();
    const toRemove = [];
    for (const clone of this.narutoClones) {
      if (now - clone.spawnAt > NARUTO_CLONE_LIFETIME_SEC * 1000 || clone.exploded) {
        toRemove.push(clone); continue;
      }
      const enemies = this.gs.playerService.getAliveByTeam(clone.ownerTeam === 'DEF' ? 'ATT' : 'DEF');
      let nearest = null, nearestDist = Infinity;
      for (const e of enemies) {
        const d = Math.hypot(e.x - clone.x, e.y - clone.y);
        if (d < nearestDist) { nearestDist = d; nearest = e; }
      }
      if (nearest) {
        const dx = nearest.x - clone.x, dy = nearest.y - clone.y;
        const dist = Math.hypot(dx, dy) || 1;
        clone.x += (dx / dist) * Math.min(NARUTO_CLONE_SPEED * dt, dist);
        clone.y += (dy / dist) * Math.min(NARUTO_CLONE_SPEED * dt, dist);
        if (nearestDist < NARUTO_CLONE_EXPLODE_RADIUS) {
          clone.exploded = true;
          const owner = this.gs.playerService.get(clone.ownerId);
          if (owner) this.gs.onProjectileHit(nearest, NARUTO_CLONE_EXPLODE_DAMAGE, clone.ownerId, 'CloneExplosion');
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: clone.x, y: clone.y });
          toRemove.push(clone);
        }
      }
    }
    if (toRemove.length) {
      const rm = new Set(toRemove);
      this.narutoClones = this.narutoClones.filter(c => !rm.has(c));
    }
  }

  _tickKilluaTrails() {
    const now = Date.now();
    for (const p of this.gs.playerService.getAll()) {
      if (p.invincibleUntil > now && (p.vx !== 0 || p.vy !== 0)) {
        if (!p._lastTrailAt || now - p._lastTrailAt > 200) {
          p._lastTrailAt = now;
          this.killuaTrails.push({
            id: `trail_${++this._entityId}`,
            x: p.x, y: p.y, ownerId: p.id, ownerTeam: p.team,
            expiresAt: now + KILLUA_TRAIL_LIFETIME_MS
          });
        }
      }
    }
    const alive = this.gs.playerService.getAll().filter(p => !p.isDead);
    const expiredTrails = [];
    for (const trail of this.killuaTrails) {
      if (now >= trail.expiresAt) { expiredTrails.push(trail); continue; }
      for (const p of alive) {
        if (p.team === trail.ownerTeam) continue;
        if (Math.hypot(p.x - trail.x, p.y - trail.y) < KILLUA_TRAIL_RADIUS + p.radius)
          this.gs.onProjectileHit(p, KILLUA_TRAIL_DAMAGE, trail.ownerId, 'ElectricTrail');
      }
    }
    if (expiredTrails.length) {
      const rm = new Set(expiredTrails);
      this.killuaTrails = this.killuaTrails.filter(t => !rm.has(t));
    }
  }

  _tickZones(dt) {
    if (!this.heroZones.length) return;
    const now = Date.now();
    const stillActive = [];
    for (const zone of this.heroZones) {
      if (now >= zone.expiresAt) continue;
      const owner = this.gs.playerService.get(zone.ownerId);
      if (!owner) { stillActive.push(zone); continue; }
      const enemies = this.gs.playerService.getAliveByTeam(zone.team === 'DEF' ? 'ATT' : 'DEF');
      const dps = zone.type === 'itachi_flame' ? ITACHI_FLAME_DPS : SUKUNA_ZONE_DPS;
      const weaponName = zone.type === 'itachi_flame' ? 'Amaterasu' : 'SukunaZone';
      for (const target of enemies) {
        if (Math.hypot(target.x - zone.x, target.y - zone.y) <= zone.radius)
          this.gs.onProjectileHit(target, dps * dt, owner.id, weaponName);
      }
      stillActive.push(zone);
    }
    this.heroZones = stillActive;
  }
}
