/**
 * Service : gestion des projectiles (création, trajectoire, collisions)
 * Utilise le modèle Projectile et la physique (utils). Support multi-plombs (SHOTGUN).
 */
import { circleCollision, segmentRectCollision } from '../utils/physics.js';
import { Projectile } from '../models/Projectile.js';

const PELLET_SPREAD_RAD = 0.12; // écart angulaire max par plomb (rad)

export class ProjectileService {
  constructor(playerService) {
    this.projectiles = [];
    this.playerService = playerService;
    this.nextId = 0;
  }

  /**
   * @param {string} ownerId
   * @param {number} x
   * @param {number} y
   * @param {number} angle
   * @param {string} team
   * @param {{ damage: number, speed: number, projectileRadius: number, pellets: number, name?: string }} weapon
   * @returns {Projectile[]}
   */
  create(ownerId, x, y, angle, team, weapon) {
    const pellets = weapon.pellets ?? 1;
    const weaponName = weapon.name || weapon.id || 'Rifle';
    const list = [];
    for (let i = 0; i < pellets; i++) {
      const spread = pellets > 1 ? (Math.random() * 2 - 1) * PELLET_SPREAD_RAD : 0;
      const id = `proj_${this.nextId++}`;
      const speed = weapon.speed ?? weapon.projectileSpeed ?? 800;
      const proj = new Projectile(
        id, ownerId, x, y, angle + spread, team,
        weapon.damage, speed, weapon.projectileRadius, weaponName
      );
      this.projectiles.push(proj);
      list.push(proj);
    }
    return list;
  }

  /**
   * @param {{ streakTargets?: Array<{id: string, x: number, y: number, radius: number}>, onHitStreak?: (id: string, damage: number, ownerId: string, weaponName: string) => void }} options
   */
  tick(dt, walls, onHit, onSound, options = {}) {
    const { streakTargets = [], onHitStreak } = options;
    const toRemove = [];

    for (const proj of this.projectiles) {
      const dx = Math.cos(proj.angle) * proj.speed * dt;
      const dy = Math.sin(proj.angle) * proj.speed * dt;
      const newX = proj.x + dx;
      const newY = proj.y + dy;

      for (const wall of walls) {
        if (segmentRectCollision(proj.x, proj.y, newX, newY, wall)) {
          toRemove.push(proj);
          if (onSound) onSound('impact', proj.x, proj.y);
          break;
        }
      }

      if (toRemove.includes(proj)) continue;

      const players = this.playerService.getAll();
      for (const player of players) {
        if (player.id === proj.ownerId || player.isDead || player.team === proj.team) continue;
        if (circleCollision({ x: newX, y: newY, radius: proj.radius }, { x: player.x, y: player.y, radius: player.radius })) {
          toRemove.push(proj);
          const weaponName = proj.weaponName || 'Rifle';
          if (onHit) onHit(player, proj.damage, proj.ownerId, weaponName);
          break;
        }
      }

      if (toRemove.includes(proj)) continue;

      for (const target of streakTargets) {
        if (circleCollision({ x: newX, y: newY, radius: proj.radius }, { x: target.x, y: target.y, radius: target.radius })) {
          toRemove.push(proj);
          if (onHitStreak) onHitStreak(target.id, proj.damage, proj.ownerId, proj.weaponName || 'Rifle');
          if (onSound) onSound('impact', newX, newY);
          break;
        }
      }

      proj.x = newX;
      proj.y = newY;
    }

    for (const proj of toRemove) {
      const idx = this.projectiles.indexOf(proj);
      if (idx > -1) this.projectiles.splice(idx, 1);
    }
  }

  getAll() {
    return [...this.projectiles];
  }

  clear() {
    this.projectiles = [];
  }
}
