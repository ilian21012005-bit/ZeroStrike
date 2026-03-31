/**
 * Effets de combat : sons, explosions, killstreaks (bombardement, drone), power-ups.
 */
import * as AudioManager from '../../utils/AudioManager.js';
import { GAME_WIDTH, GAME_HEIGHT } from '../../config/constants.js';
import { isReduceFx, shake, particleQty } from './reduceFx.js';

/** Recul visuel (rad) — cumul plafonné pour le full-auto */
const SHOOT_KICK_RAD = {
  PISTOL: 0.068,
  SMG: 0.036,
  RIFLE: 0.08,
  SNIPER: 0.15,
  SHOTGUN: 0.108,
  STREAK_DRONE: 0.042
};

const MUZZLE_SCALE = {
  PISTOL: 1.12,
  SMG: 0.92,
  RIFLE: 1.2,
  SNIPER: 1.7,
  SHOTGUN: 1.42,
  STREAK_DRONE: 1.0
};

function applyShootRecoil(scene, x, y, weaponId) {
  const id = weaponId && SHOOT_KICK_RAD[weaponId] !== undefined ? weaponId : 'RIFLE';
  const amt = SHOOT_KICK_RAD[id] ?? 0.07;
  let best = null;
  let bestD = Infinity;
  for (const [, entry] of scene.players) {
    if (!entry.sprite) continue;
    const d = Phaser.Math.Distance.Between(entry.sprite.x, entry.sprite.y, x, y);
    if (d < bestD && d < 56) {
      bestD = d;
      best = entry;
    }
  }
  if (!best) return;
  const next = (best.shootKickOffset || 0) - amt;
  best.shootKickOffset = Math.max(next, -0.2);
}

export function registerExplosionAnim(scene) {
  if (!scene.textures.exists('explosion_frame_1')) return;
  if (scene.anims.exists('boom')) return;
  scene.anims.create({
    key: 'boom',
    frames: [1, 2, 3, 4, 5].map(i => ({ key: `explosion_frame_${i}` })),
    frameRate: 14,
    repeat: 0
  });
}

export function onStreakBombardmentStart(scene, { x, y, impactInMs }) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  if (scene.streakBombardmentZone) scene.streakBombardmentZone.destroy();
  if (scene.streakPlane) scene.streakPlane.destroy();
  scene.streakBombardmentZone = add(scene.add.circle(x, y, 120, 0xff0000, 0.4)).setStrokeStyle(4, 0xff4444, 0.8).setDepth(12);
  scene.tweens.add({
    targets: scene.streakBombardmentZone,
    alpha: { from: 0.4, to: 0.7 },
    duration: 400,
    yoyo: true,
    repeat: Math.floor(impactInMs / 400)
  });
  scene.streakPlane = add(scene.add.rectangle(-60, y - 140, 100, 24, 0x444466)).setDepth(13);
  scene.tweens.add({
    targets: scene.streakPlane,
    x: GAME_WIDTH + 80,
    duration: impactInMs,
    ease: 'Linear',
    onComplete: () => {
      if (scene.streakPlane) { scene.streakPlane.destroy(); scene.streakPlane = null; }
    }
  });
}

export function onStreakBombardmentImpact(scene, { x, y }) {
  if (scene.streakBombardmentZone) { scene.streakBombardmentZone.destroy(); scene.streakBombardmentZone = null; }
  if (scene.streakPlane) { scene.streakPlane.destroy(); scene.streakPlane = null; }
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const q = particleQty(scene, 24);
  if (q > 0) {
    const emitter = add(scene.add.particles(x, y, 'explosion_particle', {
      speed: { min: 80, max: 220 },
      scale: { start: 1.2, end: 0 },
      lifespan: 600,
      quantity: q
    }));
    scene.time.delayedCall(650, () => emitter.destroy());
  }
  shake(scene, 250, 0.015);
}

export function onStreakDroneEnded(scene) {
  const entry = scene.streakDrone;
  if (entry) {
    if (entry.sprite) entry.sprite.destroy();
    if (entry.healthBar) entry.healthBar.destroy();
  }
  scene.streakDrone = null;
}

/**
 * @param {import('phaser').Scene} scene
 * @param {{ type: string; x: number; y: number; weaponId?: string; powerUpType?: string }} payload
 */
export function onSoundEvent(scene, payload) {
  if (!payload || typeof payload !== 'object' || payload.type == null) return;
  const { type, x, y, weaponId } = payload;
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const red = isReduceFx(scene);
  if (type === 'shoot') {
    try {
      if (weaponId) AudioManager.playWeaponShoot(weaponId);
      else AudioManager.playShoot();
    } catch (_) {}
    if (weaponId) applyShootRecoil(scene, x, y, weaponId);
    if (!red) {
      const scaleBase = (weaponId && MUZZLE_SCALE[weaponId]) ? MUZZLE_SCALE[weaponId] : 1.2;
      const flash = add(scene.add.image(x, y, 'muzzle_flash').setDepth(11).setScale(scaleBase));
      scene.tweens.add({ targets: flash, alpha: 0, scale: scaleBase * 1.45, duration: 85 });
      scene.time.delayedCall(100, () => flash.destroy());
    }
  } else if (type === 'reload') {
    try {
      AudioManager.playWeaponReload(weaponId || 'RIFLE');
    } catch (_) {}
  } else if (type === 'explosion') {
    try { AudioManager.playExplosion(); } catch (_) {}
    shake(scene, 200, 0.018);
    if (scene.anims.exists('boom') && !red) {
      const expl = add(scene.add.sprite(x, y, 'explosion_frame_1').setDepth(20).setScale(2.5));
      expl.play('boom');
      expl.once('animationcomplete', () => expl.destroy());
    } else {
      const q = particleQty(scene, 12);
      if (q > 0) {
        const emitter = add(scene.add.particles(x, y, 'explosion_particle', {
          speed: { min: 50, max: 150 }, scale: { start: 1, end: 0 }, lifespan: 400, quantity: q
        }));
        scene.time.delayedCall(450, () => emitter.destroy());
      }
    }
    if (!red) {
      const ring = add(scene.add.circle(x, y, 10, 0xff8800, 0.9).setDepth(19));
      scene.tweens.add({ targets: ring, scaleX: 8, scaleY: 8, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
    }
  } else if (type === 'impact') {
    const q0 = particleQty(scene, 4);
    if (q0 > 0) {
      const baseEmitter = add(scene.add.particles(x, y, 'projectile', {
        speed: { min: 30, max: 80 },
        scale: { start: 0.5, end: 0 },
        lifespan: 200,
        quantity: q0
      }));
      scene.time.delayedCall(250, () => baseEmitter.destroy());
    }

    const mapData = scene.registry.get('mapData');
    const walls = (mapData && mapData.walls) ? mapData.walls : [];
    let nearest = null;
    let nearestDistSq = Infinity;
    for (const w of walls) {
      if (w.kind && w.kind !== 'bordure') continue;
      const cx = w.x + w.width / 2;
      const cy = w.y + w.height / 2;
      const dx = cx - x;
      const dy = cy - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < nearestDistSq) {
        nearestDistSq = d2;
        nearest = { x: cx, y: cy };
      }
    }
    if (nearest && nearestDistSq <= 60 * 60) {
      const ex = nearest.x;
      const ey = nearest.y;
      const qb = particleQty(scene, 12);
      if (qb > 0) {
        const burst = add(scene.add.particles(ex, ey, 'projectile', {
          speed: { min: 80, max: 200 },
          scale: { start: 0.8, end: 0 },
          lifespan: 320,
          quantity: qb,
          angle: { min: 0, max: 360 }
        }));
        scene.time.delayedCall(350, () => burst.destroy());
      }
    }
  } else if (type === 'powerup_collect') {
    try { AudioManager.playPowerup(); } catch (_) {}
    if (!red) {
      const ring = add(scene.add.circle(x, y, 24, 0xffffff, 0.2).setDepth(12));
      ring.setStrokeStyle(3, 0xffff66, 0.9);
      scene.tweens.add({ targets: ring, alpha: 0, scale: 1.8, duration: 260 });
      scene.time.delayedCall(270, () => ring.destroy());
      const cam = scene.cameras.main;
      const baseZoom = cam.zoom;
      cam.zoomTo(baseZoom * 1.03, 160, 'Sine.easeOut', true, (_, progress) => {
        if (progress === 1) cam.zoomTo(baseZoom, 220, 'Sine.easeIn', true);
      });
    }
  } else if (type === 'defuse') {
    try { AudioManager.playDefuse(); } catch (_) {}
    if (!red) {
      const flash = add(scene.add.circle(x, y, 20, 0x00ffff, 0.4).setDepth(14));
      scene.tweens.add({ targets: flash, alpha: 0, scale: 1.5, duration: 250 });
      scene.time.delayedCall(260, () => flash.destroy());
    }
  }
}

/**
 * Chiffres flottants + léger impact caméra quand des dégâts touchent un joueur (lisibilité LAN).
 */
export function onDamageIndicator(scene, data) {
  if (!data) return;
  const { x, y, hp = 0, shield = 0, isKill = false } = data;
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const red = isReduceFx(scene);
  try { AudioManager.playHitFeedback(!!isKill); } catch (_) {}

  const parts = [];
  if (hp > 0) {
    const t = add(scene.add.text(x, y - 36, `−${hp}`, {
      fontSize: isKill ? '28px' : '19px',
      fontFamily: 'monospace',
      color: isKill ? '#ff3322' : '#ffaa55',
      stroke: '#000000',
      strokeThickness: 5
    }).setOrigin(0.5, 0.5).setDepth(26));
    parts.push(t);
  }
  if (shield > 0) {
    const t = add(scene.add.text(x, y - (hp > 0 ? 58 : 36), `−${shield} 🛡`, {
      fontSize: '17px',
      fontFamily: 'monospace',
      color: '#66ddff',
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5, 0.5).setDepth(25));
    parts.push(t);
  }
  if (!parts.length) return;

  if (!red) {
    shake(scene, isKill ? 130 : 72, isKill ? 0.014 : 0.007);
  }
  parts.forEach((text, i) => {
    scene.tweens.add({
      targets: text,
      y: text.y - 38 - i * 10,
      alpha: 0,
      duration: 480 + i * 60,
      ease: 'Cubic.easeOut',
      onComplete: () => text.destroy()
    });
  });
}

/**
 * Affiche un power-up sur la carte (sprite animé type arcade).
 * data: { id, x, y, type, effectDurationSec }
 */
export function spawnPowerUp(scene, data) {
  if (!data || !data.id) return;
  if (scene.powerUps.has(data.id)) return;
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const colorByType = {
    heal: 0x55ff88,
    speed: 0x00ffff,
    damage: 0xff3344,
    shield: 0x4488ff,
    multishot: 0xffaa00,
    ricochet: 0xff6600,
    ghost: 0xccccff,
    magnet: 0xff55ff
  };
  const c = colorByType[data.type] ?? 0xffff66;
  const sprite = add(scene.add.circle(data.x, data.y, 16, c, 0.85).setDepth(8));
  sprite.setStrokeStyle(3, 0xffffff, 0.9);

  const iconByType = { heal: '❤', speed: '⚡', damage: '🔥', shield: '🛡', multishot: '✦', ricochet: '⟳', ghost: '👻', magnet: '⊕' };
  const icon = iconByType[data.type] || '?';
  const label = add(scene.add.text(data.x, data.y - 26, icon, {
    fontSize: '11px', color: '#ffffff', stroke: '#000000', strokeThickness: 2
  }).setOrigin(0.5, 0.5).setDepth(9));

  if (!isReduceFx(scene)) {
    scene.tweens.add({
      targets: [sprite, label],
      scale: { from: 0.85, to: 1.15 },
      alpha: { from: 0.8, to: 1 },
      duration: 600,
      yoyo: true,
      repeat: -1
    });
  }
  scene.powerUps.set(data.id, {
    id: data.id,
    type: data.type,
    sprite,
    label,
    effectDurationSec: data.effectDurationSec ?? 10,
    collected: false
  });
}

export function despawnPowerUp(scene, data) {
  if (!data || !data.id) return;
  const entry = scene.powerUps.get(data.id);
  if (!entry) return;
  const targets = [entry.sprite, entry.label].filter(Boolean);
  if (targets.length) {
    scene.tweens.killTweensOf(targets);
    scene.tweens.add({
      targets,
      alpha: 0,
      scale: 0.2,
      duration: 200,
      onComplete: () => targets.forEach(t => t?.destroy())
    });
  }
  scene.powerUps.delete(data.id);
}
