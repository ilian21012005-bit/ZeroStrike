/**
 * HeroService — Gestion des pouvoirs de héros (activation + ticks IA).
 *
 * Extrait de GameService pour réduire la taille du God Class.
 * Reçoit une référence au GameService (gs) pour accéder aux dépendances partagées.
 */
import { resolveMoveThroughWalls } from '../utils/physics.js';
import {
  GOJO_FREEZE_DURATION_MS, GOJO_VIOLET_DAMAGE, GOJO_VIOLET_RADIUS, GOJO_VIOLET_SPEED,
  SUKUNA_ZONE_RADIUS, SUKUNA_ZONE_DURATION_SEC, SUKUNA_ZONE_DPS,
  SUKUNA_DISMANTLE_COUNT, SUKUNA_DISMANTLE_DAMAGE, SUKUNA_DISMANTLE_SPEED, SUKUNA_DISMANTLE_SPREAD,
  TOJI_BURST_DURATION_MS, TOJI_WEAPON_DAMAGE, TOJI_WEAPON_SPEED, TOJI_WEAPON_RADIUS,
  JOTARO_DASH_DIST, JOTARO_STUN_RADIUS, JOTARO_STUN_DURATION_MS,
  JOTARO_WARUDO_RADIUS, JOTARO_WARUDO_DURATION_MS,
  DIO_WARUDO_DURATION_MS, DIO_KNIFE_COUNT,
  DIO_ROADROLLER_RADIUS, DIO_ROADROLLER_DAMAGE, DIO_ROADROLLER_STUN_MS,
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
  MEGUMI_SHADOW_RADIUS, MEGUMI_SHADOW_DURATION_SEC, MEGUMI_SHADOW_DPS,
  MEGUMI_DOG_DAMAGE, MEGUMI_DOG_SPEED, MEGUMI_DOG_RADIUS,
  MAHITO_ZONE_RADIUS, MAHITO_ZONE_DURATION_SEC, MAHITO_ZONE_DPS,
  MAHITO_TOUCH_DAMAGE, MAHITO_TOUCH_SPEED, MAHITO_TOUCH_RADIUS,
  JOGO_ZONE_RADIUS, JOGO_ZONE_DURATION_SEC, JOGO_ZONE_DPS,
  JOGO_METEOR_DAMAGE, JOGO_METEOR_SPEED, JOGO_METEOR_RADIUS,
  HAKARI_ZONE_RADIUS, HAKARI_ZONE_DURATION_SEC, HAKARI_ZONE_DPS, HAKARI_JACKPOT_DURATION_MS,
  HIGURUMA_ZONE_RADIUS, HIGURUMA_ZONE_DURATION_SEC, HIGURUMA_SILENCE_DURATION_MS,
  HIGURUMA_EXEC_RADIUS, HIGURUMA_EXEC_DAMAGE,
  YUTA_ZONE_RADIUS, YUTA_ZONE_DURATION_SEC, YUTA_ZONE_DPS,
  YUTA_RIKA_DAMAGE, YUTA_RIKA_SPEED, YUTA_RIKA_RADIUS,
  TANJIRO_SUN_DAMAGE, TANJIRO_SUN_WIDTH,
  TANJIRO_WATER_DAMAGE, TANJIRO_WATER_SPEED, TANJIRO_WATER_RADIUS,
  ZORO_DASH_DIST, ZORO_DASH_DAMAGE, ZORO_DASH_RADIUS,
  ZORO_ONI_DAMAGE, ZORO_ONI_SPEED, ZORO_ONI_RADIUS,
  ICHIGO_GETSUGA_DAMAGE, ICHIGO_GETSUGA_SPEED, ICHIGO_GETSUGA_RADIUS,
  ICHIGO_BANKAI_DURATION_MS, ICHIGO_BANKAI_SPEED_MULT,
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
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'gojo', line1: '0.2', line2: 'UNLIMITED VOID', color: 0x4fc3f7 });
          for (const e of enemies) e.frozenUntil = Math.max(e.frozenUntil, now + GOJO_FREEZE_DURATION_MS);
          this.gs.displayNamespace.emit('hero_freeze', { durationMs: GOJO_FREEZE_DURATION_MS });
          this.gs.displayNamespace.emit('sound_event', { type: 'powerup_collect', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: GOJO_VIOLET_DAMAGE, speed: GOJO_VIOLET_SPEED,
            projectileRadius: GOJO_VIOLET_RADIUS, pellets: 1, id: 'HERO_VIOLET', name: 'VioletCreux'
          });
          this.gs.displayNamespace.emit('hero_violet', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'sukuna': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'sukuna', line1: 'MALEVOLENT', line2: 'SHRINE', color: 0xf06292 });
          const durationMs = SUKUNA_ZONE_DURATION_SEC * 1000;
          this.heroZones.push({
            id: `sukuna_${++this._entityId}`, ownerId: player.id, team: player.team,
            x: player.x, y: player.y, radius: SUKUNA_ZONE_RADIUS,
            expiresAt: now + durationMs, type: 'sukuna'
          });
          this.gs.displayNamespace.emit('hero_zone', { type: 'sukuna', x: player.x, y: player.y, radius: SUKUNA_ZONE_RADIUS, durationMs });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          const spread = SUKUNA_DISMANTLE_SPREAD;
          for (let i = 0; i < SUKUNA_DISMANTLE_COUNT; i++) {
            const t = SUKUNA_DISMANTLE_COUNT === 1 ? 0 : (i / (SUKUNA_DISMANTLE_COUNT - 1) - 0.5);
            this.gs.projectileService.create(player.id, player.x, player.y, player.rot + t * spread, player.team, {
              damage: SUKUNA_DISMANTLE_DAMAGE, speed: SUKUNA_DISMANTLE_SPEED,
              projectileRadius: 12, pellets: 1, id: 'HERO_DISMANTLE', name: 'Dismantle'
            });
          }
          this.gs.displayNamespace.emit('hero_dismantle', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'toji': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'toji', line1: 'RESTRICTION', line2: 'CÉLESTE', color: 0xa5d6a7 });
          player.tojiBurstUntil = now + TOJI_BURST_DURATION_MS;
          this.gs.displayNamespace.emit('hero_toji_burst', { id: player.id, durationMs: TOJI_BURST_DURATION_MS, ownerTeam: player.team });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: TOJI_WEAPON_DAMAGE, speed: TOJI_WEAPON_SPEED,
            projectileRadius: TOJI_WEAPON_RADIUS, pellets: 1, id: 'HERO_TOJI', name: 'PlayfulCloud'
          });
          this.gs.displayNamespace.emit('hero_toji_weapon', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'jotaro': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'jotaro', line1: 'ZA WARUDO', line2: 'LOCAL', color: 0x90caf9 });
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < JOTARO_WARUDO_RADIUS)
              e.frozenUntil = Math.max(e.frozenUntil, now + JOTARO_WARUDO_DURATION_MS);
          }
          this.gs.displayNamespace.emit('hero_warudo_local', { x: player.x, y: player.y, radius: JOTARO_WARUDO_RADIUS, durationMs: JOTARO_WARUDO_DURATION_MS });
        } else {
          player.heroPowerBUsed = true;
          const rawX = Math.max(0, Math.min(1920, player.x + Math.cos(player.rot) * JOTARO_DASH_DIST));
          const rawY = Math.max(0, Math.min(1080, player.y + Math.sin(player.rot) * JOTARO_DASH_DIST));
          const walls = this.gs.walls || [];
          const resolved = resolveMoveThroughWalls(player.x, player.y, rawX, rawY, player.radius, walls);
          player.x = resolved.x;
          player.y = resolved.y;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < JOTARO_STUN_RADIUS)
              e.stunUntil = Math.max(e.stunUntil, now + JOTARO_STUN_DURATION_MS);
          }
          this.gs.displayNamespace.emit('hero_dash', { x: player.x, y: player.y, ownerTeam: player.team });
        }
        break;
      }

      case 'dio': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'dio', line1: 'ZA WARUDO', line2: '', color: 0xffee58 });
          for (const e of enemies) e.frozenUntil = Math.max(e.frozenUntil, now + DIO_WARUDO_DURATION_MS);
          this.gs.displayNamespace.emit('hero_freeze', { durationMs: DIO_WARUDO_DURATION_MS, color: 0xffee58 });
          const arcSpread = (2 * Math.PI) / 3;
          for (let i = 0; i < DIO_KNIFE_COUNT; i++) {
            const t = DIO_KNIFE_COUNT === 1 ? 0 : (i / (DIO_KNIFE_COUNT - 1) - 0.5);
            this.gs.projectileService.create(player.id, player.x, player.y, player.rot + t * arcSpread, player.team, {
              damage: 40, speed: 700, projectileRadius: 8, pellets: 1, id: 'HERO_DIO_KNIFE', name: 'Couteau'
            });
          }
          this.gs.displayNamespace.emit('hero_dio_knives', { x: player.x, y: player.y, angle: player.rot });
        } else {
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < DIO_ROADROLLER_RADIUS) {
              this.gs.onProjectileHit(e, DIO_ROADROLLER_DAMAGE, player.id, 'RoadRoller');
              e.stunUntil = Math.max(e.stunUntil, now + DIO_ROADROLLER_STUN_MS);
            }
          }
          this.gs.displayNamespace.emit('hero_roadroller', { x: player.x, y: player.y, radius: DIO_ROADROLLER_RADIUS });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'naruto': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'naruto', line1: 'MULTI', line2: 'CLONAGE', color: 0xffb74d });
          for (let i = 0; i < NARUTO_CLONE_COUNT; i++) {
            const t = NARUTO_CLONE_COUNT === 1 ? 0 : (i / (NARUTO_CLONE_COUNT - 1) - 0.5);
            const offAngle = player.rot + t * 1.0;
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
            projectileRadius: NARUTO_RASENGAN_RADIUS, pellets: 1, id: 'HERO_RASENGAN', name: 'Rasengan'
          });
          this.gs.displayNamespace.emit('hero_rasengan', { x: player.x, y: player.y, angle: player.rot });
        }
        break;
      }

      case 'itachi': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'itachi', line1: 'TSUKUYOMI', line2: '', color: 0xce93d8 });
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < ITACHI_REVERSE_RADIUS)
              e.reversedUntil = Math.max(e.reversedUntil, now + ITACHI_REVERSE_DURATION_MS);
          }
          this.gs.displayNamespace.emit('hero_tsukuyomi', { x: player.x, y: player.y, radius: ITACHI_REVERSE_RADIUS, durationMs: ITACHI_REVERSE_DURATION_MS });
        } else {
          player.heroPowerBUsed = true;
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
        }
        break;
      }

      case 'goku': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'goku', line1: 'KAMEHAMEHA', line2: '', color: 0xff8a65 });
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
            const tpX = Math.max(0, Math.min(1920, nearest.x + Math.cos(offsetAngle) * 50));
            const tpY = Math.max(0, Math.min(1080, nearest.y + Math.sin(offsetAngle) * 50));
            const walls = this.gs.walls || [];
            const resolved = resolveMoveThroughWalls(player.x, player.y, tpX, tpY, player.radius, walls);
            player.x = resolved.x;
            player.y = resolved.y;
          }
          this.gs.displayNamespace.emit('hero_teleport', { x: player.x, y: player.y, ownerTeam: player.team });
        }
        break;
      }

      case 'killua': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'killua', line1: 'GODSPEED', line2: '', color: 0x81d4fa });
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

      case 'megumi': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'megumi', line1: 'CHIMERA SHADOW', line2: 'GARDEN', color: 0x5c6bc0 });
          const durationMs = MEGUMI_SHADOW_DURATION_SEC * 1000;
          this.heroZones.push({
            id: `megumi_${++this._entityId}`, ownerId: player.id, team: player.team,
            x: player.x, y: player.y, radius: MEGUMI_SHADOW_RADIUS,
            expiresAt: now + durationMs, type: 'megumi_shadow'
          });
          this.gs.displayNamespace.emit('hero_zone', { type: 'megumi_shadow', x: player.x, y: player.y, radius: MEGUMI_SHADOW_RADIUS, durationMs });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: MEGUMI_DOG_DAMAGE, speed: MEGUMI_DOG_SPEED,
            projectileRadius: MEGUMI_DOG_RADIUS, pellets: 1, id: 'HERO_MEGUMI_DOG', name: 'DivineDog'
          });
          this.gs.displayNamespace.emit('hero_megumi_dog', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'mahito': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'mahito', line1: 'SELF-EMBODIMENT', line2: 'OF PERFECTION', color: 0x8d6e63 });
          const durationMs = MAHITO_ZONE_DURATION_SEC * 1000;
          this.heroZones.push({
            id: `mahito_${++this._entityId}`, ownerId: player.id, team: player.team,
            x: player.x, y: player.y, radius: MAHITO_ZONE_RADIUS,
            expiresAt: now + durationMs, type: 'mahito_zone'
          });
          this.gs.displayNamespace.emit('hero_zone', { type: 'mahito_zone', x: player.x, y: player.y, radius: MAHITO_ZONE_RADIUS, durationMs });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: MAHITO_TOUCH_DAMAGE, speed: MAHITO_TOUCH_SPEED,
            projectileRadius: MAHITO_TOUCH_RADIUS, pellets: 1, id: 'HERO_MAHITO', name: 'IdleTransfiguration'
          });
          this.gs.displayNamespace.emit('hero_mahito_touch', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'jogo': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'jogo', line1: 'COFFIN OF THE', line2: 'IRON MOUNTAIN', color: 0xff9800 });
          const durationMs = JOGO_ZONE_DURATION_SEC * 1000;
          this.heroZones.push({
            id: `jogo_${++this._entityId}`, ownerId: player.id, team: player.team,
            x: player.x, y: player.y, radius: JOGO_ZONE_RADIUS,
            expiresAt: now + durationMs, type: 'jogo_zone'
          });
          this.gs.displayNamespace.emit('hero_zone', { type: 'jogo_zone', x: player.x, y: player.y, radius: JOGO_ZONE_RADIUS, durationMs });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: JOGO_METEOR_DAMAGE, speed: JOGO_METEOR_SPEED,
            projectileRadius: JOGO_METEOR_RADIUS, pellets: 1, id: 'HERO_JOGO', name: 'Meteor'
          });
          this.gs.displayNamespace.emit('hero_jogo_meteor', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'hakari': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'hakari', line1: 'IDLE DEATH', line2: 'GAMBLE', color: 0xfdd835 });
          const durationMs = HAKARI_ZONE_DURATION_SEC * 1000;
          this.heroZones.push({
            id: `hakari_${++this._entityId}`, ownerId: player.id, team: player.team,
            x: player.x, y: player.y, radius: HAKARI_ZONE_RADIUS,
            expiresAt: now + durationMs, type: 'hakari_zone'
          });
          this.gs.displayNamespace.emit('hero_zone', { type: 'hakari_zone', x: player.x, y: player.y, radius: HAKARI_ZONE_RADIUS, durationMs });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          player.invincibleUntil = Math.max(player.invincibleUntil, now + HAKARI_JACKPOT_DURATION_MS);
          this.gs.displayNamespace.emit('hero_hakari_jackpot', { id: player.id, durationMs: HAKARI_JACKPOT_DURATION_MS, ownerTeam: player.team });
        }
        break;
      }

      case 'higuruma': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'higuruma', line1: 'DEADLY', line2: 'SENTENCING', color: 0x795548 });
          const durationMs = HIGURUMA_ZONE_DURATION_SEC * 1000;
          this.heroZones.push({
            id: `higuruma_${++this._entityId}`, ownerId: player.id, team: player.team,
            x: player.x, y: player.y, radius: HIGURUMA_ZONE_RADIUS,
            expiresAt: now + durationMs, type: 'higuruma_zone'
          });
          this.gs.displayNamespace.emit('hero_zone', { type: 'higuruma_zone', x: player.x, y: player.y, radius: HIGURUMA_ZONE_RADIUS, durationMs });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < HIGURUMA_EXEC_RADIUS)
              this.gs.onProjectileHit(e, HIGURUMA_EXEC_DAMAGE, player.id, 'JudgemanExecution');
          }
          this.gs.displayNamespace.emit('hero_higuruma_exec', { x: player.x, y: player.y, radius: HIGURUMA_EXEC_RADIUS });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'yuta': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'yuta', line1: 'AUTHENTIC MUTUAL', line2: 'LOVE', color: 0x9e9e9e });
          const durationMs = YUTA_ZONE_DURATION_SEC * 1000;
          this.heroZones.push({
            id: `yuta_${++this._entityId}`, ownerId: player.id, team: player.team,
            x: player.x, y: player.y, radius: YUTA_ZONE_RADIUS,
            expiresAt: now + durationMs, type: 'yuta_zone'
          });
          this.gs.displayNamespace.emit('hero_zone', { type: 'yuta_zone', x: player.x, y: player.y, radius: YUTA_ZONE_RADIUS, durationMs });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: YUTA_RIKA_DAMAGE, speed: YUTA_RIKA_SPEED,
            projectileRadius: YUTA_RIKA_RADIUS, pellets: 1, id: 'HERO_RIKA', name: 'Rika'
          });
          this.gs.displayNamespace.emit('hero_yuta_rika', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'tanjiro': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'tanjiro', line1: 'SUN', line2: 'BREATHING', color: 0xff6f00 });
          const dir = { x: Math.cos(player.rot), y: Math.sin(player.rot) };
          for (const e of enemies) {
            const ex = e.x - player.x, ey = e.y - player.y;
            const proj = ex * dir.x + ey * dir.y;
            if (proj >= 0 && Math.abs(ex * dir.y - ey * dir.x) < TANJIRO_SUN_WIDTH)
              this.gs.onProjectileHit(e, TANJIRO_SUN_DAMAGE, player.id, 'SunBreathing');
          }
          this.gs.displayNamespace.emit('hero_tanjiro_sun', { x: player.x, y: player.y, angle: player.rot, width: TANJIRO_SUN_WIDTH, ownerTeam: player.team });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: TANJIRO_WATER_DAMAGE, speed: TANJIRO_WATER_SPEED,
            projectileRadius: TANJIRO_WATER_RADIUS, pellets: 1, id: 'HERO_TANJIRO_WATER', name: 'WaterBreathing'
          });
          this.gs.displayNamespace.emit('hero_tanjiro_water', { x: player.x, y: player.y, angle: player.rot });
        }
        break;
      }

      case 'zoro': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'zoro', line1: 'THREE', line2: 'THOUSAND WORLDS', color: 0x4caf50 });
          const rawZoroX = Math.max(0, Math.min(1920, player.x + Math.cos(player.rot) * ZORO_DASH_DIST));
          const rawZoroY = Math.max(0, Math.min(1080, player.y + Math.sin(player.rot) * ZORO_DASH_DIST));
          const zoroWalls = this.gs.walls || [];
          const zoroResolved = resolveMoveThroughWalls(player.x, player.y, rawZoroX, rawZoroY, player.radius, zoroWalls);
          player.x = zoroResolved.x;
          player.y = zoroResolved.y;
          for (const e of enemies) {
            if (Math.hypot(e.x - player.x, e.y - player.y) < ZORO_DASH_RADIUS)
              this.gs.onProjectileHit(e, ZORO_DASH_DAMAGE, player.id, 'ThreeThousandWorlds');
          }
          this.gs.displayNamespace.emit('hero_zoro_dash', { x: player.x, y: player.y, ownerTeam: player.team });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: ZORO_ONI_DAMAGE, speed: ZORO_ONI_SPEED,
            projectileRadius: ZORO_ONI_RADIUS, pellets: 1, id: 'HERO_ZORO_ONI', name: 'OniGiri'
          });
          this.gs.displayNamespace.emit('hero_zoro_oni', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'ichigo': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'ichigo', line1: 'BANKAI', line2: '', color: 0x9c27b0 });
          player.ichigoBankaiUntil = now + ICHIGO_BANKAI_DURATION_MS;
          this.gs.displayNamespace.emit('hero_ichigo_bankai', { id: player.id, durationMs: ICHIGO_BANKAI_DURATION_MS, ownerTeam: player.team });
        } else {
          player.heroPowerBUsed = true;
          this.gs.projectileService.create(player.id, player.x, player.y, player.rot, player.team, {
            damage: ICHIGO_GETSUGA_DAMAGE, speed: ICHIGO_GETSUGA_SPEED,
            projectileRadius: ICHIGO_GETSUGA_RADIUS, pellets: 1, id: 'HERO_GETSUGA', name: 'GetsugaTensho'
          });
          this.gs.displayNamespace.emit('hero_ichigo_getsuga', { x: player.x, y: player.y, angle: player.rot });
          this.gs.displayNamespace.emit('sound_event', { type: 'explosion', x: player.x, y: player.y });
        }
        break;
      }

      case 'luffy': {
        if (variant === 'A') {
          player.heroPowerUsed = true;
          this.gs.displayNamespace.emit('hero_ability_display', { heroId: 'luffy', line1: 'HAKI', line2: 'ROYAL', color: 0xffab91 });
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
            expiresAt: now + KILLUA_TRAIL_LIFETIME_MS,
            hitPlayers: new Set()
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
        if (p.isDead) continue;
        if (trail.hitPlayers.has(p.id)) continue;
        if (Math.hypot(p.x - trail.x, p.y - trail.y) < KILLUA_TRAIL_RADIUS + p.radius) {
          trail.hitPlayers.add(p.id);
          this.gs.onProjectileHit(p, KILLUA_TRAIL_DAMAGE, trail.ownerId, 'ElectricTrail');
        }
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
      if (zone.type === 'higuruma_zone') {
        for (const target of enemies) {
          if (Math.hypot(target.x - zone.x, target.y - zone.y) <= zone.radius)
            target.silencedUntil = Math.max(target.silencedUntil, now + HIGURUMA_SILENCE_DURATION_MS);
        }
      } else {
        let dps = SUKUNA_ZONE_DPS;
        let weaponName = 'SukunaZone';
        if (zone.type === 'itachi_flame') { dps = ITACHI_FLAME_DPS; weaponName = 'Amaterasu'; }
        else if (zone.type === 'megumi_shadow') { dps = MEGUMI_SHADOW_DPS; weaponName = 'ChimeraShadow'; }
        else if (zone.type === 'mahito_zone') { dps = MAHITO_ZONE_DPS; weaponName = 'SelfEmbodiment'; }
        else if (zone.type === 'jogo_zone') { dps = JOGO_ZONE_DPS; weaponName = 'CoffinIron'; }
        else if (zone.type === 'hakari_zone') { dps = HAKARI_ZONE_DPS; weaponName = 'IdleDeathGamble'; }
        else if (zone.type === 'yuta_zone') { dps = YUTA_ZONE_DPS; weaponName = 'YutaDomain'; }
        for (const target of enemies) {
          if (Math.hypot(target.x - zone.x, target.y - zone.y) <= zone.radius)
            this.gs.onProjectileHit(target, dps * dt, owner.id, weaponName);
        }
      }
      stillActive.push(zone);
    }
    this.heroZones = stillActive;
  }
}
