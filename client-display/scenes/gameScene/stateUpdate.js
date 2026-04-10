/**
 * Synchronisation de l'état serveur → entités affichées (joueurs, projectiles, bombe, streaks).
 */
import { GAME_WIDTH, GAME_HEIGHT } from '../../config/constants.js';
import { drawGun } from './weaponGraphics.js';
import { charSlot } from './helpers.js';
import { getPhaseLabel } from './hud.js';
import { formatGameModeHudLine } from '../../../shared/gamePresets.js';
import { isReduceFx } from './reduceFx.js';
import { UITheme } from '../../config/uiTheme.js';
import { applyHeroDisplaySize } from './heroSprites.js';

/** Intervalle entre particules de traînée (ms) — plus bas = traînée plus dense (pas de shotgun : 5 plombs) */
const TRAIL_EMIT_MS = {
  PISTOL: 70,
  SMG: 38,
  RIFLE: 58,
  SNIPER: 92
};

/** Au-delà de ce nombre de projectiles en vol, on éclaircit les traînées (LAN chargé) */
const TRAIL_LAN_BUSY = 30;
/** Au-delà : on coupe SMG / pistolet (gros volume de balles), on garde fusil / sniper lisibles */
const TRAIL_LAN_DROP_SMG_PISTOL = 46;

/**
 * Traînée légère (blend ADD) derrière le projectile — désactivée si « réduire les effets ».
 * @param {number} projectileCount — projectiles présents dans l’état (adapte la charge GPU)
 */
function createProjectileTrail(scene, x, y, angleRad, tint, wid, projectileCount = 0) {
  if (isReduceFx(scene)) return null;
  // Shotgun : 5 plombs × traînée = trop d’émetteurs ; la teinte / taille du sprite suffisent
  if (wid === 'SHOTGUN') return null;

  let emitMs = TRAIL_EMIT_MS[wid] ?? 62;
  if (projectileCount > TRAIL_LAN_BUSY) {
    emitMs = Math.min(240, Math.floor(emitMs * (1.75 + (projectileCount - TRAIL_LAN_BUSY) * 0.02)));
  }
  if (projectileCount > TRAIL_LAN_DROP_SMG_PISTOL && (wid === 'SMG' || wid === 'PISTOL')) {
    return null;
  }

  const backDeg = Phaser.Math.RadToDeg(angleRad) + 180;
  const speed =
    wid === 'SNIPER'
      ? { min: 35, max: 90 }
      : wid === 'SMG'
        ? { min: 12, max: 48 }
        : { min: 18, max: 62 };
  const life = wid === 'SNIPER' ? 210 : wid === 'SMG' ? 105 : 145;
  const scale0 = wid === 'SMG' ? 0.32 : 0.36;

  const emitter = scene.add.particles(x, y, 'projectile', {
    angle: { min: backDeg - 38, max: backDeg + 38 },
    speed,
    scale: { start: scale0, end: 0 },
    alpha: { start: 0.38, end: 0 },
    lifespan: life,
    frequency: emitMs,
    quantity: 1,
    tint,
    blendMode: Phaser.BlendModes.ADD,
    emitting: true
  });
  emitter.setDepth(4);
  scene.rootScale.add(emitter);
  return emitter;
}

/** Teinte & taille des balles selon l’arme (identité visuelle sur le projecteur) */
const PROJ_TINT = {
  PISTOL: 0xece8e4,
  SMG: 0xc8c4c0,
  RIFLE: 0xd07050,
  SNIPER: 0xa8a8b0,
  SHOTGUN: 0xd9481c
};
const PROJ_SCALE = {
  PISTOL: 1,
  SMG: 0.86,
  RIFLE: 1,
  SNIPER: 1.14,
  SHOTGUN: 0.68
};

export function onStateUpdate(scene, state) {
  scene.scoreDef.setText(String(state.scores?.DEF || 0));
  scene.scoreAtt.setText(String(state.scores?.ATT || 0));
  scene.roundText.setText(getPhaseLabel(state));
  if (scene.gameModeHud && state.settings) {
    scene.gameModeHud.setText(formatGameModeHudLine(state.settings));
  }
  const showTimer = state.roundState === 'ACTION_PHASE';
  scene.timerText.setVisible(showTimer);
  if (showTimer) scene.timerText.setText(`${state.roundTime}s`);

  for (const p of state.players) {
    let entry = scene.players.get(p.id);
    if (!entry) {
      const isDef = p.team === 'DEF';

      const slot = charSlot(p.id);
      const kenneyKey = isDef ? `char_def_${slot}` : `char_att_${slot}`;
      const procKey = isDef ? 'player_def' : 'player_att';
      const heroKey = p.heroId ? `hero_${p.heroId}` : null;
      const heroTex = heroKey && scene.textures.exists(heroKey + '_stand') ? heroKey + '_stand' : null;
      const texKey = heroTex
        || (scene.textures.exists(kenneyKey) ? kenneyKey : procKey);

      const usesKenney = texKey === kenneyKey;
      const usesHero = !!heroTex;

      const sprite = scene.add.image(p.x, p.y, texKey).setDepth(10);

      if (usesKenney) {
        sprite.setDisplaySize(52, 52);
      } else if (usesHero) {
        sprite.setOrigin(0.5, 0.88);
        applyHeroDisplaySize(sprite);
      } else {
        sprite.setDisplaySize(52, 52);
      }

      const shadowW = usesHero ? 42 : 34;
      const shadowH = usesHero ? 22 : 18;
      const shadow = scene.add.ellipse(p.x + 3, p.y + 5, shadowW, shadowH, 0x000010, 0.45).setDepth(8);
      const glowR = usesKenney ? 28 : usesHero ? 30 : 20;
      const glow = scene.add.circle(p.x, p.y, glowR,
        isDef ? UITheme.defHex : UITheme.attHex, 0.18).setDepth(9);
      const weaponLine = scene.add.graphics().setDepth(10);
      if (usesKenney || usesHero) weaponLine.setAlpha(0);
      const healthBar = scene.add.graphics().setDepth(11);
      scene.rootScale.add(shadow);
      scene.rootScale.add(sprite);
      scene.rootScale.add(glow);
      scene.rootScale.add(weaponLine);
      scene.rootScale.add(healthBar);
      entry = {
        sprite,
        shadow,
        glow,
        weaponLine,
        healthBar,
        usesKenney,
        usesHero,
        targetX: p.x,
        targetY: p.y,
        targetRot: p.rot,
        lastX: p.x,
        lastY: p.y,
        isDef,
        slot,
        heroId: p.heroId || null,
        weapon: p.weapon || 'PISTOL',
        stepPhase: 0,
        _poseState: 'gun'
      };
      if (!usesKenney && !usesHero) drawGun(weaponLine, entry.weapon, isDef);
      scene.players.set(p.id, entry);
    }
    const maxH = p.maxHealth ?? 100;
    const h = Math.max(0, p.health ?? maxH);
    const ratio = maxH > 0 ? h / maxH : 0;
    entry.healthBar.clear();
    entry.healthBar.setPosition(p.x, p.y - (entry.usesHero ? 36 : 28));
    entry.healthBar.fillStyle(0x333333, 0.9);
    entry.healthBar.fillRect(-18, -3, 36, 5);
    entry.healthBar.fillStyle(ratio > 0.5 ? 0x00aa00 : ratio > 0.25 ? 0xcc8800 : 0xcc0000, 0.95);
    entry.healthBar.fillRect(-18, -3, 36 * ratio, 5);
    if (p.isDead) entry.healthBar.setVisible(false);
    else entry.healthBar.setVisible(true);
    const newWeapon = p.weapon || 'PISTOL';
    if (newWeapon !== entry.weapon) {
      entry.weapon = newWeapon;
      if (!entry.usesKenney && !entry.usesHero) drawGun(entry.weaponLine, entry.weapon, entry.isDef);
    }
    entry.weaponLine.setPosition(p.x, p.y);
    entry.weaponLine.setRotation(p.rot);
    entry.targetX = p.x;
    entry.targetY = p.y;
    entry.targetRot = p.rot;
    if (entry.usesKenney) {
      entry.sprite.setRotation(p.rot);
    }
    const nowT = scene.game.loop.time;
    if (entry.usesKenney && !entry.heroId) {
      const prevAmmo = entry._ammo ?? p.ammo ?? 30;
      if (p.ammo !== undefined && p.ammo < prevAmmo) {
        entry._shootUntil = nowT + 220;
        const shootKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_gun`;
        if (scene.textures.exists(shootKey)) {
          entry._poseState = 'gun';
          entry.sprite.setTexture(shootKey);
          entry.sprite.setDisplaySize(52, 52);
        }
      }
      if (p.ammo !== undefined && p.ammo > prevAmmo && (p.ammo - prevAmmo) > 1) {
        entry._reloadUntil = nowT + 600;
        const reloadKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_reload`;
        if (scene.textures.exists(reloadKey)) {
          entry._poseState = 'reload';
          entry.sprite.setTexture(reloadKey);
          entry.sprite.setDisplaySize(52, 52);
        }
      }
      entry._ammo = p.ammo ?? prevAmmo;
    }
    entry.lastX = p.x;
    entry.lastY = p.y;

    /* Tir / compétence : frame competence (géré aussi chaque frame dans updateLoop) */
    if (entry.heroId) {
      const prevAmmo = entry._ammo ?? p.ammo ?? 30;
      if (p.ammo !== undefined && p.ammo < prevAmmo) {
        entry._shootUntil = nowT + 320;
      }
      entry._ammo = p.ammo ?? prevAmmo;
    }

    if (p.heroId !== entry.heroId) {
      entry.heroId = p.heroId || null;
      const slot = charSlot(p.id);
      const kenneyK = entry.isDef ? `char_def_${slot}` : `char_att_${slot}`;
      const procK = entry.isDef ? 'player_def' : 'player_att';
      const hKey = entry.heroId ? `hero_${entry.heroId}` : null;
      const heroTex = hKey && scene.textures.exists(hKey + '_stand') ? hKey + '_stand' : null;
      const newTex = heroTex || (scene.textures.exists(kenneyK) ? kenneyK : procK);
      entry.sprite.setTexture(newTex);
      entry.usesKenney = (newTex === kenneyK);
      entry.usesHero = !!heroTex;
      entry.sprite.setOrigin(0.5, 0.5);
      if (entry.usesKenney) {
        entry.sprite.setDisplaySize(52, 52);
        entry.weaponLine.setAlpha(0);
      }
      if (heroTex) {
        entry.sprite.setOrigin(0.5, 0.88);
        applyHeroDisplaySize(entry.sprite);
        entry.weaponLine.setAlpha(0);
      }
      if (!entry.usesKenney && !entry.usesHero) {
        entry.sprite.setDisplaySize(52, 52);
        entry.weaponLine.setAlpha(1);
        drawGun(entry.weaponLine, entry.weapon, entry.isDef);
      }
    }
    entry.sprite.setAlpha(p.isDead ? 0.25 : 1);
    entry.glow.setAlpha(p.isDead ? 0.08 : 0.22);
    if (entry.shadow) entry.shadow.setAlpha(p.isDead ? 0.1 : 0.35);
    entry.glow.setPosition(entry.sprite.x, entry.sprite.y);
  }

  for (const [id] of scene.players) {
    if (!state.players.find(p => p.id === id)) {
      const entry = scene.players.get(id);
      entry.sprite.destroy();
      if (entry.shadow) entry.shadow.destroy();
      entry.glow.destroy();
      entry.weaponLine.destroy();
      if (entry.healthBar) entry.healthBar.destroy();
      scene.players.delete(id);
    }
  }

  const projectileList = state.projectiles || [];
  const projectileCount = projectileList.length;

  for (const proj of projectileList) {
    const wid = String(proj.weaponId || 'RIFLE').toUpperCase();
    const tint = PROJ_TINT[wid] ?? 0xffffff;
    const sc = PROJ_SCALE[wid] ?? 1;
    let entry = scene.projectiles.get(proj.id);
    if (!entry) {
      const sprite = scene.add.image(proj.x, proj.y, 'projectile').setDepth(5).setTint(tint).setScale(sc);
      scene.rootScale.add(sprite);
      const trail = createProjectileTrail(scene, proj.x, proj.y, proj.angle, tint, wid, projectileCount);
      entry = { sprite, trail };
      scene.projectiles.set(proj.id, entry);
    }
    entry.sprite.setTint(tint);
    entry.sprite.setScale(sc);
    entry.sprite.x = proj.x;
    entry.sprite.y = proj.y;
    entry.sprite.rotation = proj.angle;
    if (entry.trail) {
      entry.trail.setPosition(proj.x, proj.y);
    }
  }
  for (const [id, entry] of scene.projectiles) {
    if (!state.projectiles.find(p => p.id === id)) {
      entry.sprite.destroy();
      if (entry.trail) entry.trail.destroy();
      scene.projectiles.delete(id);
    }
  }

  const dogs = state.streakDogs || [];
  for (const d of dogs) {
    let entry = scene.streakDogs.get(d.id);
    if (!entry) {
      const droneTex = d.ownerTeam === 'DEF' ? 'drone_def' : 'drone_att';
      const sprite = scene.textures.exists(droneTex)
        ? scene.add.image(d.x, d.y, droneTex).setDepth(11).setScale(1.1)
        : scene.add.circle(d.x, d.y, 14, d.ownerTeam === 'DEF' ? 0x5a5e64 : 0xc44d28).setDepth(11);
      const healthBar = scene.add.graphics().setDepth(11);
      scene.rootScale.add(sprite);
      scene.rootScale.add(healthBar);
      entry = { sprite, healthBar, targetX: d.x, targetY: d.y };
      scene.streakDogs.set(d.id, entry);
    }
    if (entry.sprite.setRotation) entry.sprite.rotation += 0.05;
    entry.targetX = d.x;
    entry.targetY = d.y;
    const maxH = d.maxHealth ?? 40;
    const h = Math.max(0, d.health ?? maxH);
    const ratio = maxH > 0 ? h / maxH : 0;
    entry.healthBar.clear();
    entry.healthBar.setPosition(d.x, d.y - 20);
    entry.healthBar.fillStyle(0x222222, 0.9);
    entry.healthBar.fillRect(-12, -2, 24, 4);
    entry.healthBar.fillStyle(0xff6b35, 0.95);
    entry.healthBar.fillRect(-12, -2, 24 * ratio, 4);
  }
  for (const [id, entry] of scene.streakDogs) {
    if (!dogs.find(d => d.id === id)) {
      entry.sprite.destroy();
      if (entry.healthBar) entry.healthBar.destroy();
      scene.streakDogs.delete(id);
    }
  }

  const drone = state.streakDrone;
  if (drone) {
    if (!scene.streakDrone) {
      const droneTex = drone.ownerTeam === 'DEF' ? 'drone_def' : 'drone_att';
      const sprite = scene.textures.exists(droneTex)
        ? scene.add.image(drone.x, drone.y, droneTex).setDepth(11).setScale(1.5)
        : scene.add.circle(drone.x, drone.y, 16, drone.ownerTeam === 'DEF' ? UITheme.defHex : UITheme.attHex).setDepth(11);
      const healthBar = scene.add.graphics().setDepth(11);
      scene.rootScale.add(sprite);
      scene.rootScale.add(healthBar);
      scene.streakDrone = { sprite, healthBar, targetX: drone.x, targetY: drone.y };
    }
    if (scene.streakDrone.sprite.setRotation) scene.streakDrone.sprite.rotation += 0.08;
    scene.streakDrone.targetX = drone.x;
    scene.streakDrone.targetY = drone.y;
    const maxH = drone.maxHealth ?? 80;
    const h = Math.max(0, drone.health ?? maxH);
    const ratio = maxH > 0 ? h / maxH : 0;
    scene.streakDrone.healthBar.clear();
    scene.streakDrone.healthBar.setPosition(drone.x, drone.y - 22);
    scene.streakDrone.healthBar.fillStyle(0x222222, 0.9);
    scene.streakDrone.healthBar.fillRect(-16, -2, 32, 4);
    scene.streakDrone.healthBar.fillStyle(0xd9481c, 0.95);
    scene.streakDrone.healthBar.fillRect(-16, -2, 32 * ratio, 4);
  } else {
    if (scene.streakDrone) {
      scene.streakDrone.sprite.destroy();
      if (scene.streakDrone.healthBar) scene.streakDrone.healthBar.destroy();
      scene.streakDrone = null;
    }
  }

  if (!scene.narutoClones) scene.narutoClones = new Map();
  const clones = state.narutoClones || [];
  for (const c of clones) {
    if (!scene.narutoClones.has(c.id)) {
      const s = scene.add.circle(c.x, c.y, 14, 0xffb74d, 0.85).setDepth(11);
      s.setStrokeStyle(3, 0xffffff, 0.8);
      scene.rootScale.add(s);
      scene.narutoClones.set(c.id, s);
    }
    const cs = scene.narutoClones.get(c.id);
    cs.setPosition(c.x, c.y);
  }
  for (const [id, s] of scene.narutoClones) {
    if (!clones.find(c => c.id === id)) { s.destroy(); scene.narutoClones.delete(id); }
  }

  if (!scene.killuaTrails) scene.killuaTrails = new Map();
  const trails = state.killuaTrails || [];
  for (const t of trails) {
    if (!scene.killuaTrails.has(t.id)) {
      if (isReduceFx(scene)) continue;
      const ts = scene.add.circle(t.x, t.y, 14, 0x81d4fa, 0.5).setDepth(3);
      ts.setStrokeStyle(2, 0xffffff, 0.5);
      scene.rootScale.add(ts);
      scene.tweens.add({ targets: ts, alpha: 0, scale: 0.5, duration: 1800 });
      scene.killuaTrails.set(t.id, ts);
    }
  }
  for (const [id, ts] of scene.killuaTrails) {
    if (!trails.find(t => t.id === id)) { if (ts.active) ts.destroy(); scene.killuaTrails.delete(id); }
  }

  if (state.bomb?.planted) {
    if (!scene.bombSprite) {
      scene.bombSprite = scene.add.circle(state.bomb.x, state.bomb.y, 14, UITheme.bombCore, 0.9).setDepth(15);
      scene.bombSprite.setStrokeStyle(4, UITheme.siteStroke, 1);
      scene.rootScale.add(scene.bombSprite);
    }
    scene.bombSprite.setPosition(state.bomb.x, state.bomb.y);
    if (!scene.bombOverlay) {
      scene.bombOverlay = scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 100, GAME_HEIGHT + 100, 0x3d2018, 0).setDepth(14);
      scene.rootScale.add(scene.bombOverlay);
    }
    {
      const pulse = 0.03 + 0.02 * Math.sin(scene.game.loop.time * 0.008);
      scene.bombOverlay.setAlpha(isReduceFx(scene) ? pulse * 0.35 : pulse);
    }
    if (!scene.bombTimerText) {
      scene.bombTimerText = scene.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '40', {
        fontSize: '72px',
        fontFamily: 'monospace',
        color: '#FF6B35',
        stroke: '#0a0a0a',
        strokeThickness: 8
      }).setOrigin(0.5).setDepth(16);
      scene.rootScale.add(scene.bombTimerText);
    }
    const bt = Math.ceil(state.bomb.timer ?? 0);
    scene.bombTimerText.setText(String(bt));
    scene.bombTimerText.setAlpha(0.85 + 0.15 * Math.sin(scene.game.loop.time * 0.01));
  } else {
    if (scene.bombSprite) {
      scene.bombSprite.destroy();
      scene.bombSprite = null;
    }
    if (scene.bombOverlay) {
      scene.bombOverlay.destroy();
      scene.bombOverlay = null;
    }
    if (scene.bombTimerText) {
      scene.bombTimerText.destroy();
      scene.bombTimerText = null;
    }
  }
}
