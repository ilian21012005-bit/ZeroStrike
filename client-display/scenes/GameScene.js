/**
 * GameScene - Partie en cours (Vue)
 * Dead Ops Arcade : tracer rounds, particules, HUD. État reçu via SocketService.
 */
import { getOrCreateDisplaySocket } from '../services/SocketService.js';
import { GAME_WIDTH, GAME_HEIGHT } from '../config/constants.js';

const LERP_FACTOR = 0.35;

export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.players = new Map();
    this.projectiles = new Map();
    this.walls = [];
    this.powerUps = new Map();
    this.bombSprite = null;
    this.playerDustEmitters = new Map();
    this.freezeOverlay = null;

    // Conteneur qui scale 1920x1080 → taille fenêtre (RESIZE = plus de bandes)
    this.rootScale = this.add.container(0, 0);
    this.rootScale.setScale(w / GAME_WIDTH, h / GAME_HEIGHT);
    this.scale.on('resize', (gameSize) => {
      this.rootScale.setScale(gameSize.width / GAME_WIDTH, gameSize.height / GAME_HEIGHT);
    });

    const add = (obj) => { this.rootScale.add(obj); return obj; };
    // Fond détaillé type radar (Dead Ops Arcade)
    if (this.textures.exists('game_map_dust')) {
      const bg = add(this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'game_map_dust'));
      bg.setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
      bg.setDepth(-10);
    } else {
      add(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 100, GAME_HEIGHT + 100, 0x050508));
    }

    this.socket = getOrCreateDisplaySocket(this.registry);

    this.socket.off('state_update');
    this.socket.on('state_update', (state) => this.onStateUpdate(state));
    this.socket.on('sound_event', ({ type, x, y }) => this.onSoundEvent(type, x, y));
    this.socket.on('kill_feed', ({ killer, victim, weapon }) => this.onKillFeed(killer, victim, weapon));
    this.socket.on('match_end', (data) => this.onMatchEnd(data));
    this.socket.on('back_to_lobby', () => this.scene.start('LobbyScene'));
    this.socket.on('streak_bombardment_start', (data) => this.onStreakBombardmentStart(data));
    this.socket.on('streak_bombardment_impact', (data) => this.onStreakBombardmentImpact(data));
    this.socket.on('streak_drone_ended', (data) => this.onStreakDroneEnded(data));
    this.socket.on('powerup_spawn', (data) => this.spawnPowerUp(data));
    this.socket.on('powerup_despawn', (data) => this.despawnPowerUp(data));
    this.socket.on('hero_freeze', (data) => this.onHeroFreeze(data));
    this.socket.on('hero_zone', (data) => this.onHeroZone(data));

    this.bombOverlay = null;
    this.streakBombardmentZone = null;
    this.streakPlane = null;
    this.streakDogs = new Map();
    this.streakDrone = null;
    this.bombTimerText = null;
    this.matchOverlay = null;
    // Dessine un brouillard de guerre par-dessus les murs pleins pour renforcer l'effet Dead Ops.
    this.drawWalls();
    this.drawBombZone();
    this.createHUD();
  }

  drawWalls() {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const mapData = this.registry.get('mapData');
    const walls = (mapData && mapData.walls) ? mapData.walls : this.getFallbackWalls();
    for (const w of walls) {
      const cx = w.x + w.width / 2;
      const cy = w.y + w.height / 2;
      const kind = w.kind || 'mur_plein';
      const rotRad = (w.rotation || 0) * Math.PI / 180;

      // Tuile de mur texturée (full ou edge), légèrement au-dessus du fond radar
      const tileKey = kind === 'bordure' ? 'wall_edge_tile' : 'wall_full_tile';
      if (this.textures.exists(tileKey)) {
        const img = add(this.add.image(cx, cy, tileKey).setDepth(-5));
        img.setDisplaySize(w.width, w.height);
        img.setRotation(rotRad);
        this.walls.push(img);
      }

      // Brouillard de guerre uniquement sur les murs pleins (zones inaccessibles)
      if (kind === 'mur_plein') {
        const fog = add(this.add.rectangle(cx, cy, w.width, w.height, 0x000000, 0.68)).setDepth(-4);
        fog.setStrokeStyle(0, 0x000000, 0);
        this.walls.push(fog);
      }
    }
  }

  getFallbackWalls() {
    return [
      { x: 0, y: 0, width: 1920, height: 32 }, { x: 0, y: 1048, width: 1920, height: 32 },
      { x: 0, y: 0, width: 38, height: 1080 }, { x: 1882, y: 0, width: 38, height: 1080 }
    ];
  }

  drawBombZone() {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const mapData = this.registry.get('mapData');
    const bombSites = (mapData && mapData.bombSites && mapData.bombSites.length) ? mapData.bombSites : [
      { id: 'A', x: 448, y: 513, radius: 97 }, { id: 'B', x: 1472, y: 513, radius: 97 }
    ];
    const cellSize = 60;
    for (const site of bombSites) {
      const r = site.radius || 45;
      const size = Math.max(r * 2, cellSize);
      const x = site.x;
      const y = site.y;
      add(this.add.rectangle(x, y, size, size, 0xff4500, 0.25)).setStrokeStyle(3, 0xff4500, 0.6).setDepth(-0.5);
      add(this.add.circle(x, y, r, 0x1a1a2e, 0.4)).setStrokeStyle(2, 0xff4500, 0.7);
      add(this.add.text(x, y, site.id, { fontSize: '24px', fontFamily: 'monospace', color: '#ff4500' }).setOrigin(0.5).setAlpha(0.9));
    }
  }

  createHUD() {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const w = GAME_WIDTH;
    const h = GAME_HEIGHT;
    this.scoreDef = add(this.add.text(100, 28, '0', {
      fontSize: '42px',
      fontFamily: 'monospace',
      color: '#00ffff',
      stroke: '#004444',
      strokeThickness: 6
    }).setOrigin(0.5, 0).setShadow(0, 0, '#00ffff', 8, false, true));

    this.scoreAtt = add(this.add.text(w - 100, 28, '0', {
      fontSize: '42px',
      fontFamily: 'monospace',
      color: '#ff4500',
      stroke: '#441100',
      strokeThickness: 6
    }).setOrigin(0.5, 0).setShadow(0, 0, '#ff4500', 8, false, true));

    this.timerText = add(this.add.text(w / 2, 28, '0', {
      fontSize: '32px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 6
    }).setOrigin(0.5, 0));

    this.roundText = add(this.add.text(w / 2, 58, '', {
      fontSize: '16px',
      color: '#aaa',
      stroke: '#000',
      strokeThickness: 2
    }).setOrigin(0.5, 0));

    this.killFeedContainer = add(this.add.container(w - 15, h - 15));
    this.killFeedContainer.setScrollFactor(0);
    this.killFeed = [];
  }

  getPhaseLabel(state) {
    const rs = state.roundState || '';
    const t = state.roundState === 'ACTION_PHASE' ? (state.roundTime ?? 0) : (state.phaseTime ?? 0);
    const m = Math.floor(Math.max(0, t) / 60);
    const s = Math.max(0, Math.ceil(t) % 60);
    const timeStr = `${m}:${String(s).padStart(2, '0')}`;
    if (rs === 'BUY_PHASE') return `PHASE D'ACHAT - ${timeStr}`;
    if (rs === 'ACTION_PHASE') return `COMBAT - ${timeStr}`;
    if (rs === 'ROUND_END') return `FIN DE MANCHE - ${timeStr}`;
    if (rs === 'MATCH_OVER') return 'MATCH TERMINÉ';
    return rs || timeStr;
  }

  onStateUpdate(state) {
    this.scoreDef.setText(String(state.scores?.DEF || 0));
    this.scoreAtt.setText(String(state.scores?.ATT || 0));
    this.roundText.setText(this.getPhaseLabel(state));
    const showTimer = state.roundState === 'ACTION_PHASE';
    this.timerText.setVisible(showTimer);
    if (showTimer) this.timerText.setText(`${state.roundTime}s`);

    // Joueurs : héros dédiés (si heroId) ou placeholders néon
    for (const p of state.players) {
      let entry = this.players.get(p.id);
      if (!entry) {
        const isDef = p.team === 'DEF';
        let sprite;
        const baseTex = isDef ? 'player_def' : 'player_att';
        const heroTex = p.heroId === 'gojo' && this.textures.exists('hero_gojo')
          ? 'hero_gojo'
          : baseTex;
        sprite = this.add.image(p.x, p.y, heroTex).setDepth(10);
        if (p.heroId === 'gojo' && heroTex === 'hero_gojo') {
          sprite.setScale(0.9);
        }
        const glow = this.add.circle(p.x, p.y, 28, isDef ? 0x00ffff : 0xff4500, 0.35).setDepth(9);
        const weaponLine = this.add.graphics().setDepth(10);
        const healthBar = this.add.graphics().setDepth(10);
        this.rootScale.add(sprite);
        this.rootScale.add(glow);
        this.rootScale.add(weaponLine);
        this.rootScale.add(healthBar);
        entry = {
          sprite,
          glow,
          weaponLine,
          healthBar,
          targetX: p.x,
          targetY: p.y,
          targetRot: p.rot,
          lastX: p.x,
          lastY: p.y,
          isDef,
          heroId: p.heroId || null,
          wobblePhase: 0
        };
        this.players.set(p.id, entry);
      }
      const maxH = p.maxHealth ?? 100;
      const h = Math.max(0, p.health ?? maxH);
      const ratio = maxH > 0 ? h / maxH : 0;
      entry.healthBar.clear();
      entry.healthBar.setPosition(p.x, p.y - 28);
      entry.healthBar.fillStyle(0x333333, 0.9);
      entry.healthBar.fillRect(-18, -3, 36, 5);
      entry.healthBar.fillStyle(ratio > 0.5 ? 0x00aa00 : ratio > 0.25 ? 0xcc8800 : 0xcc0000, 0.95);
      entry.healthBar.fillRect(-18, -3, 36 * ratio, 5);
      if (p.isDead) entry.healthBar.setVisible(false);
      else entry.healthBar.setVisible(true);
      entry.weapon = p.weapon || 'PISTOL';
      const lineLen = entry.weapon === 'SNIPER' ? 50 : entry.weapon === 'RIFLE' ? 32 : 22;
      entry.weaponLine.clear();
      entry.weaponLine.lineStyle(2, entry.isDef ? 0x00ffff : 0xff4500, 0.9);
      entry.weaponLine.lineBetween(0, 0, lineLen, 0);
      entry.weaponLine.setPosition(p.x, p.y);
      entry.weaponLine.setRotation(p.rot);
      entry.targetX = p.x;
      entry.targetY = p.y;
      entry.targetRot = p.rot;
      const moved = Math.hypot(p.x - entry.lastX, p.y - entry.lastY) > 0.5;
      entry.lastX = p.x;
      entry.lastY = p.y;
      // Transition de texture si le joueur vient de débloquer un héros
      if (p.heroId !== entry.heroId) {
        entry.heroId = p.heroId || null;
        const baseTex = entry.isDef ? 'player_def' : 'player_att';
        const heroTex = entry.heroId === 'gojo' && this.textures.exists('hero_gojo')
          ? 'hero_gojo'
          : baseTex;
        entry.sprite.setTexture(heroTex);
        entry.sprite.setScale(heroTex === 'hero_gojo' ? 0.9 : 1);
      }
      entry.sprite.setAlpha(p.isDead ? 0.3 : 1);
      entry.glow.setAlpha(p.isDead ? 0.12 : 0.35);
      entry.glow.setPosition(entry.sprite.x, entry.sprite.y);
    }

    for (const [id] of this.players) {
      if (!state.players.find(p => p.id === id)) {
        const entry = this.players.get(id);
        entry.sprite.destroy();
        entry.glow.destroy();
        entry.weaponLine.destroy();
        if (entry.healthBar) entry.healthBar.destroy();
        this.players.delete(id);
      }
    }

    // Projectiles avec tracer (trail)
    for (const proj of state.projectiles) {
      let sprite = this.projectiles.get(proj.id);
      if (!sprite) {
        sprite = this.add.image(proj.x, proj.y, 'projectile').setDepth(5);
        this.rootScale.add(sprite);
        this.projectiles.set(proj.id, sprite);
      }
      sprite.x = proj.x;
      sprite.y = proj.y;
      sprite.rotation = proj.angle;
    }
    for (const [id, sprite] of this.projectiles) {
      if (!state.projectiles.find(p => p.id === id)) {
        sprite.destroy();
        this.projectiles.delete(id);
      }
    }

    // Streak: mini-drones (ex-chiens)
    const dogs = state.streakDogs || [];
    for (const d of dogs) {
      let entry = this.streakDogs.get(d.id);
      if (!entry) {
        const sprite = this.add.circle(d.x, d.y, 14, d.ownerTeam === 'DEF' ? 0x0066aa : 0xaa3300).setDepth(11);
        const healthBar = this.add.graphics().setDepth(11);
        this.rootScale.add(sprite);
        this.rootScale.add(healthBar);
        entry = { sprite, healthBar, targetX: d.x, targetY: d.y };
        this.streakDogs.set(d.id, entry);
      }
      entry.targetX = d.x;
      entry.targetY = d.y;
      const maxH = d.maxHealth ?? 40;
      const h = Math.max(0, d.health ?? maxH);
      const ratio = maxH > 0 ? h / maxH : 0;
      entry.healthBar.clear();
      entry.healthBar.setPosition(d.x, d.y - 20);
      entry.healthBar.fillStyle(0x222222, 0.9);
      entry.healthBar.fillRect(-12, -2, 24, 4);
      entry.healthBar.fillStyle(0x00aaff, 0.95);
      entry.healthBar.fillRect(-12, -2, 24 * ratio, 4);
    }
    for (const [id, entry] of this.streakDogs) {
      if (!dogs.find(d => d.id === id)) {
        entry.sprite.destroy();
        if (entry.healthBar) entry.healthBar.destroy();
        this.streakDogs.delete(id);
      }
    }

    // Streak: drone tueur
    const drone = state.streakDrone;
    if (drone) {
      if (!this.streakDrone) {
        const sprite = this.add.circle(drone.x, drone.y, 16, drone.ownerTeam === 'DEF' ? 0x0088ff : 0xff6600).setDepth(11);
        const healthBar = this.add.graphics().setDepth(11);
        this.rootScale.add(sprite);
        this.rootScale.add(healthBar);
        this.streakDrone = { sprite, healthBar, targetX: drone.x, targetY: drone.y };
      }
      this.streakDrone.targetX = drone.x;
      this.streakDrone.targetY = drone.y;
      const maxH = drone.maxHealth ?? 80;
      const h = Math.max(0, drone.health ?? maxH);
      const ratio = maxH > 0 ? h / maxH : 0;
      this.streakDrone.healthBar.clear();
      this.streakDrone.healthBar.setPosition(drone.x, drone.y - 22);
      this.streakDrone.healthBar.fillStyle(0x222222, 0.9);
      this.streakDrone.healthBar.fillRect(-16, -2, 32, 4);
      this.streakDrone.healthBar.fillStyle(0xff6600, 0.95);
      this.streakDrone.healthBar.fillRect(-16, -2, 32 * ratio, 4);
    } else {
      if (this.streakDrone) {
        this.streakDrone.sprite.destroy();
        if (this.streakDrone.healthBar) this.streakDrone.healthBar.destroy();
        this.streakDrone = null;
      }
    }

    // Bombe + tension (overlay rouge léger, chrono bombe clignotant)
    if (state.bomb?.planted) {
      if (!this.bombSprite) {
        this.bombSprite = this.add.circle(state.bomb.x, state.bomb.y, 14, 0xff4500, 0.9).setDepth(15);
        this.bombSprite.setStrokeStyle(4, 0xff6600, 1);
        this.rootScale.add(this.bombSprite);
      }
      this.bombSprite.setPosition(state.bomb.x, state.bomb.y);
      if (!this.bombOverlay) {
        this.bombOverlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 100, GAME_HEIGHT + 100, 0xff0000, 0).setDepth(14);
        this.rootScale.add(this.bombOverlay);
      }
      this.bombOverlay.setAlpha(0.03 + 0.02 * Math.sin(this.game.loop.time * 0.008));
      if (!this.bombTimerText) {
        this.bombTimerText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '40', {
          fontSize: '72px',
          fontFamily: 'monospace',
          color: '#ff4500',
          stroke: '#000',
          strokeThickness: 8
        }).setOrigin(0.5).setDepth(16);
        this.rootScale.add(this.bombTimerText);
      }
      const bt = Math.ceil(state.bomb.timer ?? 0);
      this.bombTimerText.setText(String(bt));
      this.bombTimerText.setAlpha(0.85 + 0.15 * Math.sin(this.game.loop.time * 0.01));
    } else {
      if (this.bombSprite) {
        this.bombSprite.destroy();
        this.bombSprite = null;
      }
      if (this.bombOverlay) {
        this.bombOverlay.destroy();
        this.bombOverlay = null;
      }
      if (this.bombTimerText) {
        this.bombTimerText.destroy();
        this.bombTimerText = null;
      }
    }
  }

  onMatchEnd(data) {
    const winner = data?.winner === 'ATT' ? 'ATTAQUE' : 'DÉFENSE';
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    this.matchOverlay = add(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 200, GAME_HEIGHT + 200, 0x000000, 0.7).setDepth(90));
    this.matchOverlayText = add(this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, `VICTOIRE ${winner}`, {
      fontSize: '80px',
      fontFamily: 'monospace',
      color: data?.winner === 'ATT' ? '#ff4500' : '#00ffff',
      stroke: '#000',
      strokeThickness: 12
    }).setOrigin(0.5).setDepth(91));
  }

  onStreakBombardmentStart({ x, y, impactInMs }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    if (this.streakBombardmentZone) this.streakBombardmentZone.destroy();
    if (this.streakPlane) this.streakPlane.destroy();
    this.streakBombardmentZone = add(this.add.circle(x, y, 120, 0xff0000, 0.4)).setStrokeStyle(4, 0xff4444, 0.8).setDepth(12);
    this.tweens.add({
      targets: this.streakBombardmentZone,
      alpha: { from: 0.4, to: 0.7 },
      duration: 400,
      yoyo: true,
      repeat: Math.floor(impactInMs / 400)
    });
    this.streakPlane = add(this.add.rectangle(-60, y - 140, 100, 24, 0x444466)).setDepth(13);
    this.tweens.add({
      targets: this.streakPlane,
      x: GAME_WIDTH + 80,
      duration: impactInMs,
      ease: 'Linear',
      onComplete: () => {
        if (this.streakPlane) { this.streakPlane.destroy(); this.streakPlane = null; }
      }
    });
  }

  onStreakBombardmentImpact({ x, y }) {
    if (this.streakBombardmentZone) { this.streakBombardmentZone.destroy(); this.streakBombardmentZone = null; }
    if (this.streakPlane) { this.streakPlane.destroy(); this.streakPlane = null; }
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const emitter = add(this.add.particles(x, y, 'explosion_particle', {
      speed: { min: 80, max: 220 },
      scale: { start: 1.2, end: 0 },
      lifespan: 600,
      quantity: 24
    }));
    this.time.delayedCall(650, () => emitter.destroy());
    this.cameras.main.shake(250, 0.015);
  }

  onStreakDroneEnded({ id }) {
    const entry = this.streakDrone;
    if (entry && entry.sprite) { entry.sprite.destroy(); }
    this.streakDrone = null;
  }

  onHeroFreeze({ durationMs }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    if (this.freezeOverlay) {
      this.freezeOverlay.destroy();
      this.freezeOverlay = null;
    }
    const overlay = add(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x66ccff, 0.0).setDepth(20));
    this.freezeOverlay = overlay;
    this.tweens.add({
      targets: overlay,
      alpha: { from: 0.0, to: 0.35 },
      duration: 200,
      yoyo: false
    });
    this.time.delayedCall(durationMs, () => {
      if (!overlay.active) return;
      this.tweens.add({
        targets: overlay,
        alpha: 0,
        duration: 300,
        onComplete: () => overlay.destroy()
      });
      this.freezeOverlay = null;
    });
  }

  onHeroZone({ type, x, y, radius, durationMs }) {
    if (type !== 'sukuna') return;
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const circle = add(this.add.circle(x, y, radius, 0xff1744, 0.18).setDepth(1));
    circle.setStrokeStyle(4, 0xff1744, 0.9);
    this.tweens.add({
      targets: circle,
      alpha: { from: 0.3, to: 0.05 },
      scale: { from: 1, to: 1.05 },
      yoyo: true,
      repeat: durationMs / 400
    });
    this.time.delayedCall(durationMs, () => {
      if (!circle.active) return;
      this.tweens.add({
        targets: circle,
        alpha: 0,
        duration: 250,
        onComplete: () => circle.destroy()
      });
    });
  }

  onSoundEvent(type, x, y) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    if (type === 'shoot') {
      // Muzzle flash uniquement ; pas d’anim tir (on reste en idle/run)
      const flash = add(this.add.image(x, y, 'muzzle_flash').setDepth(11));
      this.tweens.add({ targets: flash, alpha: 0, scale: 1.5, duration: 80 });
      this.time.delayedCall(100, () => flash.destroy());
    } else if (type === 'explosion') {
      this.cameras.main.shake(150, 0.01);
      const emitter = add(this.add.particles(x, y, 'explosion_particle', {
        speed: { min: 50, max: 150 },
        scale: { start: 1, end: 0 },
        lifespan: 400,
        quantity: 12
      }));
      this.time.delayedCall(450, () => emitter.destroy());
    } else if (type === 'impact') {
      // Impact générique (sur sol / mur) : petit splash
      const baseEmitter = add(this.add.particles(x, y, 'projectile', {
        speed: { min: 30, max: 80 },
        scale: { start: 0.5, end: 0 },
        lifespan: 200,
        quantity: 4
      }));
      this.time.delayedCall(250, () => baseEmitter.destroy());

      // Si l'impact est proche d'un mur de bordure, on déclenche une petite explosion de pixels arcade.
      const mapData = this.registry.get('mapData');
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
      // Seulement si on est vraiment proche d'un mur de bordure (rayon ~60 px)
      if (nearest && nearestDistSq <= 60 * 60) {
        const ex = nearest.x;
        const ey = nearest.y;
        const burst = add(this.add.particles(ex, ey, 'projectile', {
          speed: { min: 80, max: 200 },
          scale: { start: 0.8, end: 0 },
          lifespan: 320,
          quantity: 12,
          angle: { min: 0, max: 360 }
        }));
        this.time.delayedCall(350, () => burst.destroy());
      }
    } else if (type === 'powerup_collect') {
      // Anneau lumineux + petit zoom caméra
      const ring = add(this.add.circle(x, y, 24, 0xffffff, 0.2).setDepth(12));
      ring.setStrokeStyle(3, 0xffff66, 0.9);
      this.tweens.add({ targets: ring, alpha: 0, scale: 1.8, duration: 260 });
      this.time.delayedCall(270, () => ring.destroy());
      const cam = this.cameras.main;
      const baseZoom = cam.zoom;
      cam.zoomTo(baseZoom * 1.03, 160, 'Sine.easeOut', true, (_, progress) => {
        if (progress === 1) cam.zoomTo(baseZoom, 220, 'Sine.easeIn', true);
      });
    } else if (type === 'defuse') {
      const flash = add(this.add.circle(x, y, 20, 0x00ffff, 0.4).setDepth(14));
      this.tweens.add({ targets: flash, alpha: 0, scale: 1.5, duration: 250 });
      this.time.delayedCall(260, () => flash.destroy());
    }
  }

  onKillFeed(killer, victim, weapon) {
    this.killFeed.unshift({ killer, victim, weapon });
    if (this.killFeed.length > 5) this.killFeed.pop();
    this.refreshKillFeed();
    this.cameras.main.shake(80, 0.006);
  }

  /**
   * Affiche un power-up sur la carte (sprite animé type arcade).
   * data: { id, x, y, type, effectDurationSec }
   */
  spawnPowerUp(data) {
    if (!data || !data.id) return;
    if (this.powerUps.has(data.id)) return;
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const colorByType = {
      speed: 0x00ff88,
      damage: 0xff3366,
      shield: 0x66ccff
    };
    const c = colorByType[data.type] ?? 0xffff66;
    const sprite = add(this.add.circle(data.x, data.y, 14, c, 0.9).setDepth(8));
    sprite.setStrokeStyle(2, 0xffffff, 0.9);
    // Petit effet de pulsation
    this.tweens.add({
      targets: sprite,
      scale: { from: 0.9, to: 1.2 },
      alpha: { from: 0.8, to: 1 },
      duration: 500,
      yoyo: true,
      repeat: -1
    });
    this.powerUps.set(data.id, {
      id: data.id,
      type: data.type,
      sprite,
      effectDurationSec: data.effectDurationSec ?? 10,
      collected: false
    });
  }

  despawnPowerUp(data) {
    if (!data || !data.id) return;
    const entry = this.powerUps.get(data.id);
    if (!entry) return;
    if (entry.sprite) {
      this.tweens.add({
        targets: entry.sprite,
        alpha: 0,
        scale: 0.2,
        duration: 200,
        onComplete: () => entry.sprite.destroy()
      });
    }
    this.powerUps.delete(data.id);
  }

  refreshKillFeed() {
    this.killFeedContainer.removeAll(true);
    this.killFeed.forEach((entry, i) => {
      const t = this.add.text(0, -i * 20, `${entry.killer} [${entry.weapon}] ${entry.victim}`, {
        fontSize: '13px',
        color: '#fff',
        stroke: '#000',
        strokeThickness: 2
      }).setOrigin(1, 1);
      this.killFeedContainer.add(t);
    });
  }

  update() {
    for (const [, entry] of this.players) {
      const sprite = entry.sprite;
      const prevX = sprite.x;
      const prevY = sprite.y;
      sprite.x += (entry.targetX - sprite.x) * LERP_FACTOR;
      sprite.y += (entry.targetY - sprite.y) * LERP_FACTOR;
      sprite.rotation = Phaser.Math.Angle.RotateTo(sprite.rotation, entry.targetRot, 0.12);
      entry.glow.setPosition(sprite.x, sprite.y);
      if (entry.weaponLine) {
        entry.weaponLine.setPosition(sprite.x, sprite.y);
        entry.weaponLine.setRotation(entry.targetRot);
      }
      if (entry.healthBar) entry.healthBar.setPosition(sprite.x, sprite.y - 28);

      const moving = Math.hypot(sprite.x - prevX, sprite.y - prevY) > 0.3;
      // Wobble léger pendant le mouvement
      if (moving && !entry.isWobbling) {
        entry.isWobbling = true;
        this.tweens.add({
          targets: sprite,
          scaleX: 1.02,
          scaleY: 0.98,
          duration: 120,
          yoyo: true,
          repeat: 2,
          onComplete: () => {
            entry.isWobbling = false;
            if (!entry.heroId || entry.heroId !== 'gojo') {
              sprite.setScale(1);
            }
          }
        });
      }

      // Particules de poussière sous les pieds
      let emitter = this.playerDustEmitters.get(entry);
      if (!emitter) {
        emitter = this.add.particles(sprite.x, sprite.y + 18, 'projectile', {
          speed: { min: 10, max: 35 },
          scale: { start: 0.25, end: 0 },
          alpha: { start: 0.4, end: 0 },
          lifespan: 260,
          quantity: 1,
          frequency: 80,
          tint: 0xaaaaaa
        });
        emitter.setDepth(5);
        this.rootScale.add(emitter);
        this.playerDustEmitters.set(entry, emitter);
      }
      emitter.setPosition(sprite.x, sprite.y + 18);
      emitter.on = moving;
    }
    for (const [, entry] of this.streakDogs) {
      if (entry.sprite && entry.targetX !== undefined) {
        entry.sprite.x += (entry.targetX - entry.sprite.x) * LERP_FACTOR;
        entry.sprite.y += (entry.targetY - entry.sprite.y) * LERP_FACTOR;
        if (entry.healthBar) entry.healthBar.setPosition(entry.sprite.x, entry.sprite.y - 20);
      }
    }
    if (this.streakDrone?.sprite && this.streakDrone.targetX !== undefined) {
      this.streakDrone.sprite.x += (this.streakDrone.targetX - this.streakDrone.sprite.x) * LERP_FACTOR;
      this.streakDrone.sprite.y += (this.streakDrone.targetY - this.streakDrone.sprite.y) * LERP_FACTOR;
      if (this.streakDrone.healthBar) this.streakDrone.healthBar.setPosition(this.streakDrone.sprite.x, this.streakDrone.sprite.y - 22);
    }

    // Gestion des collisions power-up ↔ joueurs (côté display, purement visuel).
    // On prend le joueur "porteur" du power-up comme celui qui passe dans le rayon du sprite.
    for (const [, pEntry] of this.players) {
      if (!pEntry.sprite || pEntry.sprite.alpha <= 0) continue;
      const px = pEntry.sprite.x;
      const py = pEntry.sprite.y;
      for (const [id, pu] of this.powerUps) {
        if (pu.collected || !pu.sprite) continue;
        const dx = pu.sprite.x - px;
        const dy = pu.sprite.y - py;
        const distSq = dx * dx + dy * dy;
        if (distSq < 40 * 40) {
          pu.collected = true;
          // Anim de collecte du power-up
          this.tweens.add({
            targets: pu.sprite,
            alpha: 0,
            scale: 1.8,
            duration: 220,
            onComplete: () => pu.sprite.destroy()
          });
          this.powerUps.delete(id);
          // Effet visuel sur le joueur (couleur/halo)
          const colorByType = {
            speed: 0x00ff88,
            damage: 0xff3366,
            shield: 0x66ccff
          };
          const glowColor = colorByType[pu.type] ?? 0xffff66;
          if (pEntry.glow) {
            pEntry.glow.setFillStyle(glowColor, 0.45);
            this.tweens.add({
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
}
