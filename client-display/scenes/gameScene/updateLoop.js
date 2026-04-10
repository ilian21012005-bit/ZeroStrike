/**
 * Boucle update : interpolation des sprites, animations, particules, collisions power-up (visuel).
 */
import { LERP_FACTOR } from './constants.js';
import { isReduceFx } from './reduceFx.js';
import { updateHeroSpriteFrame } from './heroSprites.js';

export function gameSceneUpdate(scene) {
  for (const [, entry] of scene.players) {
    const sprite = entry.sprite;
    const prevX = sprite.x;
    const prevY = sprite.y;
    sprite.x += (entry.targetX - sprite.x) * LERP_FACTOR;
    sprite.y += (entry.targetY - sprite.y) * LERP_FACTOR;

    const aimBase = entry.targetRot + (entry.shootKickOffset || 0);

    entry.glow.setPosition(sprite.x, sprite.y);
    if (entry.shadow) entry.shadow.setPosition(sprite.x + 3, sprite.y + 5);
    if (entry.healthBar) {
      const barLift = entry.usesHero ? 36 : 28;
      entry.healthBar.setPosition(sprite.x, sprite.y - barLift);
    }

    const speed = Math.hypot(sprite.x - prevX, sprite.y - prevY);
    const moving = speed > 0.3;

    if (entry.heroId && entry.usesHero) {
      const nowMs = scene.game.loop.time;
      updateHeroSpriteFrame(scene, entry, aimBase, moving, nowMs);
    } else if (entry.usesKenney && !entry.heroId) {
      const nowMs = scene.game.loop.time;
      const WALK_MS = 180;

      if (moving) {
        entry.stepPhase += speed * 0.32;
        const tilt = Math.sin(entry.stepPhase) * 0.05;
        const scaleB = 1 + Math.abs(Math.sin(entry.stepPhase)) * 0.045;
        sprite.rotation = aimBase + tilt;
        sprite.setScale(scaleB);

        const offset = (entry.slot * 83) % WALK_MS;
        const walkFrame = Math.floor((nowMs + offset) / WALK_MS) % 2 === 0 ? 'gun' : 'hold';
        const shootPoseActive = entry._shootUntil && nowMs < entry._shootUntil;
        if (!shootPoseActive && entry._poseState !== walkFrame) {
          entry._poseState = walkFrame;
          const texKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_${walkFrame}`;
          if (scene.textures.exists(texKey)) {
            sprite.setTexture(texKey);
            sprite.setDisplaySize(52, 52);
          }
        }
      } else {
        sprite.rotation = aimBase;
        sprite.setScale(1);
        const specialActive = (entry._shootUntil && nowMs < entry._shootUntil) ||
          (entry._reloadUntil && nowMs < entry._reloadUntil);
        if (!specialActive && entry._poseState !== 'gun') {
          entry._poseState = 'gun';
          const texKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_gun`;
          if (scene.textures.exists(texKey)) {
            sprite.setTexture(texKey);
            sprite.setDisplaySize(52, 52);
          }
        }
      }
    } else {
      /* Top-down procédural ou héros sans textures chargées */
      sprite.rotation = Phaser.Math.Angle.RotateTo(sprite.rotation, aimBase, 0.12);
    }

    if (entry.weaponLine) {
      entry.weaponLine.setPosition(sprite.x, sprite.y);
      entry.weaponLine.setRotation(aimBase);
    }

    if (!isReduceFx(scene)) {
      let emitter = scene.playerDustEmitters.get(entry);
      if (!emitter) {
        emitter = scene.add.particles(sprite.x, sprite.y + 18, 'projectile', {
          speed: { min: 10, max: 35 },
          scale: { start: 0.25, end: 0 },
          alpha: { start: 0.4, end: 0 },
          lifespan: 260,
          quantity: 1,
          frequency: 80,
          tint: 0xaaaaaa
        });
        emitter.setDepth(5);
        scene.rootScale.add(emitter);
        scene.playerDustEmitters.set(entry, emitter);
      }
      emitter.setPosition(sprite.x, sprite.y + 18);
      if (moving && !emitter.emitting) emitter.start();
      else if (!moving && emitter.emitting) emitter.stop();
    }

    if (entry.shootKickOffset) {
      entry.shootKickOffset *= 0.78;
      if (Math.abs(entry.shootKickOffset) < 0.002) entry.shootKickOffset = 0;
    }
  }
  for (const [, entry] of scene.streakDogs) {
    if (entry.sprite && entry.targetX !== undefined) {
      entry.sprite.x += (entry.targetX - entry.sprite.x) * LERP_FACTOR;
      entry.sprite.y += (entry.targetY - entry.sprite.y) * LERP_FACTOR;
      if (entry.healthBar) entry.healthBar.setPosition(entry.sprite.x, entry.sprite.y - 20);
    }
  }
  if (scene.streakDrone?.sprite && scene.streakDrone.targetX !== undefined) {
    scene.streakDrone.sprite.x += (scene.streakDrone.targetX - scene.streakDrone.sprite.x) * LERP_FACTOR;
    scene.streakDrone.sprite.y += (scene.streakDrone.targetY - scene.streakDrone.sprite.y) * LERP_FACTOR;
    if (scene.streakDrone.healthBar) {
      scene.streakDrone.healthBar.setPosition(scene.streakDrone.sprite.x, scene.streakDrone.sprite.y - 22);
    }
  }

  for (const [, pEntry] of scene.players) {
    if (!pEntry.sprite || pEntry.sprite.alpha <= 0) continue;
    const px = pEntry.sprite.x;
    const py = pEntry.sprite.y;
    for (const [id, pu] of scene.powerUps) {
      if (pu.collected || !pu.sprite) continue;
      const dx = pu.sprite.x - px;
      const dy = pu.sprite.y - py;
      const distSq = dx * dx + dy * dy;
      if (distSq < 40 * 40) {
        pu.collected = true;
        scene.tweens.add({
          targets: pu.sprite,
          alpha: 0,
          scale: 1.8,
          duration: 220,
          onComplete: () => pu.sprite.destroy()
        });
        scene.powerUps.delete(id);
        const colorByType = {
          speed: 0x00ff88,
          damage: 0xff3366,
          shield: 0x66ccff
        };
        const glowColor = colorByType[pu.type] ?? 0xffff66;
        if (pEntry.glow) {
          pEntry.glow.setFillStyle(glowColor, 0.45);
          scene.tweens.add({
            targets: pEntry.glow,
            alpha: { from: 0.8, to: 0.35 },
            duration: 1500,
            yoyo: false
          });
        }
      }
    }
  }
}
