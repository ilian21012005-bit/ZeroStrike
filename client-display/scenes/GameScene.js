/**
 * GameScene - Partie en cours (Vue)
 * Dead Ops Arcade : tracer rounds, particules, HUD. État reçu via SocketService.
 */
import { getOrCreateDisplaySocket, getServerUrl } from '../services/SocketService.js';
import { GAME_WIDTH, GAME_HEIGHT } from '../config/constants.js';
import * as AudioManager from '../utils/AudioManager.js';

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
    // ── Fond : dark gritty floor HD ─────────────────────────────────────────
    const floorKey = this.textures.exists('dark_floor') ? 'dark_floor'
                   : (this.textures.exists('dg_tile') ? 'dg_tile' : null);
    if (floorKey) {
      const floor = add(this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, floorKey));
      floor.setDepth(-10);
      if (floorKey === 'dg_tile') floor.setTint(0x1a1a2e);
    } else {
      add(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 100, GAME_HEIGHT + 100, 0x05050a)).setDepth(-10);
    }
    // Variation de sol : ajoute des tuiles craquelées / décorées de façon aléatoire
    if (this.textures.exists('dg_tiles_cracked') || this.textures.exists('dg_tiles')) {
      this._drawFloorVariants(add);
    }

    this.socket = getOrCreateDisplaySocket(this.registry);

    this.socket.off('state_update');
    this.socket.on('state_update', (state) => this.onStateUpdate(state));
    this.socket.on('sound_event', ({ type, x, y }) => this.onSoundEvent(type, x, y));
    this.socket.on('kill_feed', ({ killer, victim, weapon }) => this.onKillFeed(killer, victim, weapon));
    this.socket.on('player_comment', ({ name, text }) => this.onPlayerComment(name, text));
    this.socket.on('match_end', (data) => this.onMatchEnd(data));
    this.socket.on('back_to_lobby', () => this.scene.start('LobbyScene'));
    this.socket.on('streak_bombardment_start', (data) => this.onStreakBombardmentStart(data));
    this.socket.on('streak_bombardment_impact', (data) => this.onStreakBombardmentImpact(data));
    this.socket.on('streak_drone_ended', (data) => this.onStreakDroneEnded(data));
    this.socket.on('powerup_spawn', (data) => this.spawnPowerUp(data));
    this.socket.on('powerup_despawn', (data) => this.despawnPowerUp(data));
    this.socket.on('hero_freeze',       (data) => this.onHeroFreeze(data));
    this.socket.on('hero_zone',         (data) => this.onHeroZone(data));
    this.socket.on('hero_violet',       (data) => this.onHeroViolet(data));
    this.socket.on('hero_dash',         (data) => this.onHeroDash(data));
    this.socket.on('hero_warudo_local', (data) => this.onHeroWarudoLocal(data));
    this.socket.on('hero_dio_knives',   (data) => this.onHeroDioKnives(data));
    this.socket.on('hero_clones_spawn', (data) => this.onHeroClonesSpawn(data));
    this.socket.on('hero_rasengan',     (data) => this.onHeroRasengan(data));
    this.socket.on('hero_flames',       (data) => this.onHeroFlames(data));
    this.socket.on('hero_tsukuyomi',    (data) => this.onHeroTsukuyomi(data));
    this.socket.on('hero_laser',        (data) => this.onHeroLaser(data));
    this.socket.on('hero_teleport',     (data) => this.onHeroTeleport(data));
    this.socket.on('hero_godspeed',     (data) => this.onHeroGodspeed(data));
    this.socket.on('hero_palm',         (data) => this.onHeroPalm(data));
    this.socket.on('hero_emp',          (data) => this.onHeroEmp(data));
    this.socket.on('hero_gear5',        (data) => this.onHeroGear5(data));
    this.socket.on('hero_dismantle',    (data) => this.onHeroDismantle(data));
    this.socket.on('hero_toji_burst',  (data) => this.onHeroTojiBurst(data));
    this.socket.on('hero_toji_weapon', (data) => this.onHeroTojiWeapon(data));
    this.socket.on('hero_roadroller',   (data) => this.onHeroRoadroller(data));
    this.socket.on('hero_ability_display', (data) => this.onHeroAbilityDisplay(data));
    this.socket.on('hero_megumi_dog', (data) => this.onHeroMegumiDog(data));
    this.socket.on('hero_mahito_touch', (data) => this.onHeroMahitoTouch(data));
    this.socket.on('hero_jogo_meteor', (data) => this.onHeroJogoMeteor(data));
    this.socket.on('hero_hakari_jackpot', (data) => this.onHeroHakariJackpot(data));
    this.socket.on('hero_higuruma_exec', (data) => this.onHeroHigurumaExec(data));
    this.socket.on('hero_yuta_rika', (data) => this.onHeroYutaRika(data));
    this.socket.on('hero_tanjiro_sun', (data) => this.onHeroTanjiroSun(data));
    this.socket.on('hero_tanjiro_water', (data) => this.onHeroTanjiroWater(data));
    this.socket.on('hero_zoro_dash', (data) => this.onHeroZoroDash(data));
    this.socket.on('hero_zoro_oni', (data) => this.onHeroZoroOni(data));
    this.socket.on('hero_ichigo_getsuga', (data) => this.onHeroIchigoGetsuga(data));
    this.socket.on('hero_ichigo_bankai', (data) => this.onHeroIchigoBankai(data));

    this.abilityDisplayBatch = [];
    this.abilityDisplayCollectTimer = null;
    this.bombOverlay = null;
    this.streakBombardmentZone = null;
    this.streakPlane = null;
    this.streakDogs = new Map();
    this.streakDrone = null;
    this.bombTimerText = null;
    this.matchOverlay = null;
    // Dessine les murs, décorations, sites de bombe et HUD
    this.drawWalls();
    this.drawDecorations();
    this.drawBombZone();
    this.createHUD();
    // Crée l'animation d'explosion si les frames sont chargées
    this._registerExplosionAnim();

    // ── Eclairage et ambiance sombre ─────────────────────────────────────────
    this.createVignette();
  }

  createVignette() {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    // Ambiance très sombre type Dead Ops Arcade
    const darkOverlay = add(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050515, 0.65).setDepth(11.5)); // Au dessus des joueurs et map, sous le HUD
    darkOverlay.setBlendMode(Phaser.BlendModes.MULTIPLY);
  }

  drawWalls() {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const mapData = this.registry.get('mapData');
    const walls = (mapData && mapData.walls) ? mapData.walls : this.getFallbackWalls();

    // Vérifie si les tuiles Kenney sont disponibles
    const hasDungeonTiles = this.textures.exists('dg_wall');
    const hasMetalWall = this.textures.exists('metal_wall');

    // Variantes de tuiles mur (choisies aléatoirement pour la richesse visuelle)
    const WALL_VARIANTS = hasDungeonTiles
      ? ['dg_wall', 'dg_wall', 'dg_wall', 'dg_wall_damaged', 'dg_wall_corner', 'dg_wall_half']
      : [];

    for (const w of walls) {
      const cx = w.x + w.width / 2;
      const cy = w.y + w.height / 2;
      const kind = w.kind || 'mur_plein';
      const rotRad = (w.rotation || 0) * Math.PI / 180;

      if (hasMetalWall) {
        // ── Rendu HD Gritty Metal ───────────────────────────────────────────
        const img = add(this.add.image(cx, cy, 'metal_wall').setDepth(-5));
        img.setDisplaySize(w.width + 2, w.height + 2);
        img.setRotation(rotRad);
        img.setTint(kind === 'bordure' ? 0x9999aa : 0x555566);
        this.walls.push(img);

        if (kind === 'mur_plein') {
          const fog = add(this.add.rectangle(cx, cy, w.width, w.height, 0x000000, 0.72)).setDepth(-4);
          this.walls.push(fog);
        }
      } else if (hasDungeonTiles) {
        // ── Rendu Kenney Scribble Dungeons ──────────────────────────────────
        // Sélection pseudo-aléatoire déterministe basée sur la position
        const seed = ((cx * 7 + cy * 13) | 0) % WALL_VARIANTS.length;
        const tileKey = kind === 'bordure' ? WALL_VARIANTS[seed] : 'dg_wall';
        const img = add(this.add.image(cx, cy, tileKey).setDepth(-5));
        img.setDisplaySize(w.width + 2, w.height + 2); // +2 pour éviter les micro-gaps
        img.setRotation(rotRad);
        // Teinte : bordure plus lumineuse (pierre visible), plein très sombre
        img.setTint(kind === 'bordure' ? 0x2a2a40 : 0x101020);
        this.walls.push(img);

        // Ombre supplémentaire sur les murs pleins (brouillard de guerre)
        if (kind === 'mur_plein') {
          const fog = add(this.add.rectangle(cx, cy, w.width, w.height, 0x000000, 0.72)).setDepth(-4);
          this.walls.push(fog);
        }
      } else {
        // ── Fallback procédural ───────────────────────────────────────────────
        const tileKey = kind === 'bordure' ? 'wall_edge_tile' : 'wall_full_tile';
        if (this.textures.exists(tileKey)) {
          const img = add(this.add.image(cx, cy, tileKey).setDepth(-5));
          img.setDisplaySize(w.width, w.height);
          img.setRotation(rotRad);
          this.walls.push(img);
        }
        if (kind === 'mur_plein') {
          const fog = add(this.add.rectangle(cx, cy, w.width, w.height, 0x000000, 0.68)).setDepth(-4);
          this.walls.push(fog);
        }
      }
    }
  }

  /** Variations de sol aléatoires (tuiles craquelées / décorées) */
  _drawFloorVariants(add) {
    const mapData = this.registry.get('mapData');
    if (!mapData || !mapData.freeCells) return;
    const CELL = 60;
    for (const cell of mapData.freeCells) {
      const col = Math.round((cell.x - CELL / 2) / CELL);
      const row = Math.round((cell.y - CELL / 2) / CELL);
      const seed = ((col * 73 + row * 37) | 0) % 100;
      let key = null;
      if (seed < 8  && this.textures.exists('dg_tiles_cracked'))    key = 'dg_tiles_cracked';
      else if (seed < 18 && this.textures.exists('dg_tiles'))        key = 'dg_tiles';
      else if (seed < 22 && this.textures.exists('dg_tiles_center')) key = 'dg_tiles_center';
      if (!key) continue;
      const img = add(this.add.image(cell.x, cell.y, key).setDepth(-9));
      img.setDisplaySize(CELL, CELL);
      img.setTint(0x1a1a2e);
    }
  }

  /** Décorations dans la map : barils, caisses, sacs de sable, etc. */
  drawDecorations() {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const mapData = this.registry.get('mapData');
    if (!mapData || !mapData.freeCells || !mapData.walls) return;

    const CELL = 60;
    const wallSet = new Set(mapData.walls.map(w => `${(w.x / CELL) | 0},${(w.y / CELL) | 0}`));

    // Clés dispo par priorité visuelle
    const DECO_SETS = [
      // Objets Kenney tanks redux (looks clean, cartoon)
      ['obj_barrel_red', 'obj_barrel_black', 'obj_crate_wood', 'obj_crate_metal', 'obj_sandbag'],
      // Fallback : items scribble dungeon
      ['dg_decor_barrel', 'dg_decor_barrels', 'dg_decor_crate', 'dg_decor_chest', 'dg_decor_coffin'],
    ];
    const availKeys = DECO_SETS.flat().filter(k => this.textures.exists(k));
    if (!availKeys.length) return;

    // Sites de bombe : ne pas décorer à proximité
    const bombSites = mapData.bombSites || [];
    const spawnCT = mapData.spawnCT || { x: 960, y: 60 };
    const spawnT  = mapData.spawnT  || { x: 960, y: 960 };

    let count = 0;
    for (const cell of mapData.freeCells) {
      if (count >= 60) break;
      const col = Math.round((cell.x - CELL / 2) / CELL);
      const row = Math.round((cell.y - CELL / 2) / CELL);
      const seed = ((col * 73 + row * 37) | 0) % 100;
      if (seed >= 12) continue; // ~12 % des cellules éligibles

      // Doit être adjacent à un mur
      const adjacent = [[-1,0],[1,0],[0,-1],[0,1]].some(
        ([dc, dr]) => wallSet.has(`${col + dc},${row + dr}`)
      );
      if (!adjacent) continue;

      // Pas trop proche des spawns ou des sites
      const tooClose = bombSites.some(s => Math.hypot(s.x - cell.x, s.y - cell.y) < CELL * 2.5)
        || Math.hypot(spawnCT.x - cell.x, spawnCT.y - cell.y) < CELL * 3
        || Math.hypot(spawnT.x  - cell.x, spawnT.y  - cell.y) < CELL * 3;
      if (tooClose) continue;

      const key = availKeys[seed % availKeys.length];
      const deco = add(this.add.image(cell.x, cell.y, key).setDepth(2));
      deco.setDisplaySize(CELL * 0.72, CELL * 0.72);
      // Légère variation d'angle pour un rendu naturel
      deco.setRotation(((seed % 4) * Math.PI / 2));
      count++;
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
    this.commentFeed = [];

    // Bouton QUITTER visible dans le HUD (coin bas-gauche)
    const quitBg = add(this.add.rectangle(90, h - 28, 156, 36, 0x1a0000, 0.82).setDepth(100));
    const quitText = add(this.add.text(90, h - 28, '⏹ QUITTER', {
      fontSize: '17px',
      fontFamily: 'monospace',
      color: '#ff4444'
    }).setOrigin(0.5, 0.5).setDepth(101));
    quitBg.setInteractive({ useHandCursor: true });
    quitBg.on('pointerover', () => quitBg.setFillStyle(0x440000, 0.95));
    quitBg.on('pointerout', () => quitBg.setFillStyle(0x1a0000, 0.82));
    // Double-clic nécessaire pour éviter les accidents (un seul handler)
    let quitClicks = 0;
    let quitTimer = null;
    quitBg.on('pointerdown', () => {
      quitClicks++;
      if (quitClicks === 1) {
        quitText.setText('⏹ CONFIRMER ?');
        quitTimer = setTimeout(() => { quitClicks = 0; quitText.setText('⏹ QUITTER'); }, 3000);
      } else if (quitClicks >= 2) {
        clearTimeout(quitTimer);
        quitClicks = 0;
        quitText.setText('⏹ RETOUR...');
        this.socket.emit('force_lobby', (res) => {
          if (!res?.ok) {
            quitText.setText('⏹ REFUSÉ');
            setTimeout(() => quitText.setText('⏹ QUITTER'), 1200);
          }
        });
      }
    });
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

  /**
   * Dessine un gun réaliste sur un objet Graphics, orienté vers la droite (rotation=0).
   * Le pivot est au centre du joueur — l'arme s'étend vers la droite.
   */
  _drawGun(g, weaponId, isDef) {
    g.clear();
    const teamColor = isDef ? 0x22ddff : 0xff6633;
    const metalDark  = 0x1a1a2a;
    const metalMid   = 0x2e2e3e;

    const cfg = {
      PISTOL:  { barrel: 22, h: 4,  grip: 8,  scope: false, stock: false },
      SMG:     { barrel: 32, h: 4,  grip: 9,  scope: false, stock: true  },
      RIFLE:   { barrel: 44, h: 5,  grip: 10, scope: true,  stock: true  },
      SNIPER:  { barrel: 58, h: 3,  grip: 10, scope: true,  stock: true  },
      SHOTGUN: { barrel: 28, h: 6,  grip: 8,  scope: false, stock: true  }
    };
    const c = cfg[weaponId] || cfg.PISTOL;
    const startX = 12; // décalage depuis centre joueur (longueur bras)
    const oy = 0;      // axe horizontal

    // Avant-bras / main
    g.fillStyle(metalDark, 0.9);
    g.fillRect(8, oy - 3, startX - 2, 6);

    // Poignée
    g.fillStyle(0x111118, 0.95);
    g.fillRect(startX + Math.floor(c.barrel * 0.35), oy - c.h - 2, 8, c.h + 6);

    // Canon principal
    g.fillStyle(metalMid, 0.95);
    g.fillRect(startX, oy - Math.ceil(c.h / 2), c.barrel, c.h);

    // Bande équipe (marquage couleur)
    g.fillStyle(teamColor, 0.75);
    g.fillRect(startX + Math.floor(c.barrel * 0.15), oy - Math.ceil(c.h / 2), Math.floor(c.barrel * 0.12), c.h);

    // Extrémité canon (ombre)
    g.fillStyle(metalDark, 0.9);
    g.fillRect(startX, oy - Math.ceil(c.h / 2), 4, c.h);

    // Bouche du canon (éclat blanc)
    g.fillStyle(0xffffff, 0.22);
    g.fillRect(startX + c.barrel - 3, oy - 1, 3, 2);

    // Lunette (RIFLE / SNIPER)
    if (c.scope) {
      g.fillStyle(0x333344, 0.92);
      g.fillRect(startX + Math.floor(c.barrel * 0.28), oy - c.h - 4, Math.floor(c.barrel * 0.28), 4);
      // Verre lunette (reflet)
      g.fillStyle(0x4488aa, 0.3);
      g.fillRect(startX + Math.floor(c.barrel * 0.3), oy - c.h - 3, Math.floor(c.barrel * 0.12), 2);
    }

    // Crosse (SMG / RIFLE / SNIPER / SHOTGUN)
    if (c.stock) {
      g.fillStyle(metalDark, 0.9);
      g.fillRect(startX + c.barrel - 4, oy - Math.ceil(c.h / 2) + 1, 8, c.h - 2);
    }
  }

  onStateUpdate(state) {
    this.scoreDef.setText(String(state.scores?.DEF || 0));
    this.scoreAtt.setText(String(state.scores?.ATT || 0));
    this.roundText.setText(this.getPhaseLabel(state));
    const showTimer = state.roundState === 'ACTION_PHASE';
    this.timerText.setVisible(showTimer);
    if (showTimer) this.timerText.setText(`${state.roundTime}s`);

    // Joueurs : héros ou personnage Kenney top-down shooter
    for (const p of state.players) {
      let entry = this.players.get(p.id);
      if (!entry) {
        const isDef = p.team === 'DEF';

        // ── Sélection de la texture personnage ────────────────────────────────
        const slot = this._charSlot(p.id);
        const kenneyKey = isDef ? `char_def_${slot}` : `char_att_${slot}`;
        const procKey   = isDef ? 'player_def' : 'player_att';
        const heroKey   = p.heroId ? `hero_${p.heroId}` : null;
        const heroTex   = heroKey && this.textures.exists(heroKey) ? heroKey : null;
        const texKey    = heroTex
          || (this.textures.exists('soldier_hd') ? 'soldier_hd' : (this.textures.exists(kenneyKey) ? kenneyKey : procKey));

        const usesKenney = texKey === kenneyKey;
        const usesSoldier = texKey === 'soldier_hd';

        const sprite = this.add.image(p.x, p.y, texKey).setDepth(10);
        
        if (usesSoldier) {
          sprite.setDisplaySize(56, 56);
          // Teinte d'équipe si on utilise le soldat par défaut unique:
          sprite.setTint(isDef ? 0x88ccff : 0xffaa88);
        } else if (usesKenney) {
          sprite.setDisplaySize(52, 52);
        } else if (heroTex) {
          sprite.setDisplaySize(64, 64);
        }

        // Ombre au sol
        const shadow = this.add.ellipse(p.x + 3, p.y + 5, 34, 18, 0x000010, 0.45).setDepth(8);
        // Halo équipe (anneau coloré)
        const glow = this.add.circle(p.x, p.y, (usesKenney || usesSoldier) ? 28 : 20,
          isDef ? 0x00ffff : 0xff4500, 0.18).setDepth(9);
        // Arme (Graphics) – cachée si on utilise un sprite qui contient l'arme
        const weaponLine = this.add.graphics().setDepth(10);
        if (usesKenney || usesSoldier) weaponLine.setAlpha(0); // le sprite a déjà l'arme intégrée
        const healthBar = this.add.graphics().setDepth(11);
        this.rootScale.add(shadow);
        this.rootScale.add(sprite);
        this.rootScale.add(glow);
        this.rootScale.add(weaponLine);
        this.rootScale.add(healthBar);
        entry = {
          sprite,
          shadow,
          glow,
          weaponLine,
          healthBar,
          usesKenney,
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
          _poseState: 'gun' // pose initiale
        };
        this._drawGun(weaponLine, entry.weapon, isDef);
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
      const newWeapon = p.weapon || 'PISTOL';
      if (newWeapon !== entry.weapon) {
        entry.weapon = newWeapon;
        if (!entry.usesKenney) this._drawGun(entry.weaponLine, entry.weapon, entry.isDef);
      }
      entry.weaponLine.setPosition(p.x, p.y);
      entry.weaponLine.setRotation(p.rot);
      entry.targetX = p.x;
      entry.targetY = p.y;
      entry.targetRot = p.rot;
      // Les sprites Kenney pivotent avec la visée (ils font face à droite par défaut = Est)
      if (entry.usesKenney) {
        entry.sprite.setRotation(p.rot);
      }
      // Détection tir (ammo a baissé) → pose machine 200ms
      const nowT = this.game.loop.time;
      if (entry.usesKenney && !entry.heroId) {
        const prevAmmo = entry._ammo ?? p.ammo ?? 30;
        if (p.ammo !== undefined && p.ammo < prevAmmo) {
          entry._shootUntil = nowT + 220;
          const shootKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_gun`;
          if (this.textures.exists(shootKey)) {
            entry._poseState = 'gun';
            entry.sprite.setTexture(shootKey);
            entry.sprite.setDisplaySize(52, 52);
          }
        }
        // Détection rechargement (ammo a augmenté) → pose reload 600ms
        if (p.ammo !== undefined && p.ammo > prevAmmo && (p.ammo - prevAmmo) > 1) {
          entry._reloadUntil = nowT + 600;
          const reloadKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_reload`;
          if (this.textures.exists(reloadKey)) {
            entry._poseState = 'reload';
            entry.sprite.setTexture(reloadKey);
            entry.sprite.setDisplaySize(52, 52);
          }
        }
        entry._ammo = p.ammo ?? prevAmmo;
      }
      const moved = Math.hypot(p.x - entry.lastX, p.y - entry.lastY) > 0.5;
      entry.lastX = p.x;
      entry.lastY = p.y;
      // Transition de texture si le joueur débloque un héros
      if (p.heroId !== entry.heroId) {
        entry.heroId = p.heroId || null;
        const slot    = this._charSlot(p.id);
        const kenneyK = entry.isDef ? `char_def_${slot}` : `char_att_${slot}`;
        const procK   = entry.isDef ? 'player_def' : 'player_att';
              const hKey    = entry.heroId ? `hero_${entry.heroId}` : null;
              const heroTex = hKey && this.textures.exists(hKey) ? hKey : null;
              const newTex  = heroTex || (this.textures.exists(kenneyK) ? kenneyK : procK);
        entry.sprite.setTexture(newTex);
        entry.usesKenney = (newTex === kenneyK);
        if (entry.usesKenney) { entry.sprite.setDisplaySize(52, 52); entry.weaponLine.setAlpha(0); }
        if (heroTex) { entry.sprite.setDisplaySize(64, 64); entry.weaponLine.setAlpha(0); }
      }
      entry.sprite.setAlpha(p.isDead ? 0.25 : 1);
      entry.glow.setAlpha(p.isDead ? 0.08 : 0.22);
      if (entry.shadow) entry.shadow.setAlpha(p.isDead ? 0.1 : 0.35);
      entry.glow.setPosition(entry.sprite.x, entry.sprite.y);
    }

    for (const [id] of this.players) {
      if (!state.players.find(p => p.id === id)) {
        const entry = this.players.get(id);
        entry.sprite.destroy();
        if (entry.shadow) entry.shadow.destroy();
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
        const droneTex = d.ownerTeam === 'DEF' ? 'drone_def' : 'drone_att';
        const sprite = this.textures.exists(droneTex)
          ? this.add.image(d.x, d.y, droneTex).setDepth(11).setScale(1.1)
          : this.add.circle(d.x, d.y, 14, d.ownerTeam === 'DEF' ? 0x0066aa : 0xaa3300).setDepth(11);
        const healthBar = this.add.graphics().setDepth(11);
        this.rootScale.add(sprite);
        this.rootScale.add(healthBar);
        entry = { sprite, healthBar, targetX: d.x, targetY: d.y };
        this.streakDogs.set(d.id, entry);
      }
      // Les drones tournent pour donner l'illusion de rotation des pales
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
        const droneTex = drone.ownerTeam === 'DEF' ? 'drone_def' : 'drone_att';
        const sprite = this.textures.exists(droneTex)
          ? this.add.image(drone.x, drone.y, droneTex).setDepth(11).setScale(1.5)
          : this.add.circle(drone.x, drone.y, 16, drone.ownerTeam === 'DEF' ? 0x0088ff : 0xff6600).setDepth(11);
        const healthBar = this.add.graphics().setDepth(11);
        this.rootScale.add(sprite);
        this.rootScale.add(healthBar);
        this.streakDrone = { sprite, healthBar, targetX: drone.x, targetY: drone.y };
      }
      // Rotation pour simuler les pales
      if (this.streakDrone.sprite.setRotation) this.streakDrone.sprite.rotation += 0.08;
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

    // Clones Naruto
    if (!this.narutoClones) this.narutoClones = new Map();
    const clones = state.narutoClones || [];
    for (const c of clones) {
      if (!this.narutoClones.has(c.id)) {
        const s = this.add.circle(c.x, c.y, 14, 0xffb74d, 0.85).setDepth(11);
        s.setStrokeStyle(3, 0xffffff, 0.8);
        this.rootScale.add(s);
        this.narutoClones.set(c.id, s);
      }
      const cs = this.narutoClones.get(c.id);
      cs.setPosition(c.x, c.y);
    }
    for (const [id, s] of this.narutoClones) {
      if (!clones.find(c => c.id === id)) { s.destroy(); this.narutoClones.delete(id); }
    }

    // Traînées Killua
    if (!this.killuaTrails) this.killuaTrails = new Map();
    const trails = state.killuaTrails || [];
    for (const t of trails) {
      if (!this.killuaTrails.has(t.id)) {
        const ts = this.add.circle(t.x, t.y, 14, 0x81d4fa, 0.5).setDepth(3);
        ts.setStrokeStyle(2, 0xffffff, 0.5);
        this.rootScale.add(ts);
        this.tweens.add({ targets: ts, alpha: 0, scale: 0.5, duration: 1800 });
        this.killuaTrails.set(t.id, ts);
      }
    }
    for (const [id, ts] of this.killuaTrails) {
      if (!trails.find(t => t.id === id)) { if (ts.active) ts.destroy(); this.killuaTrails.delete(id); }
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
    if (entry) {
      if (entry.sprite) entry.sprite.destroy();
      if (entry.healthBar) entry.healthBar.destroy();
    }
    this.streakDrone = null;
  }

  /** Display Roblox-style pour activation compétence A — clash : tous ensemble si plusieurs en même temps */
  onHeroAbilityDisplay({ heroId, line1, line2, color = 0xffffff }) {
    this.abilityDisplayBatch.push({ heroId, line1, line2, color });
    if (!this.abilityDisplayCollectTimer) {
      this.abilityDisplayCollectTimer = this.time.delayedCall(280, () => {
        this.abilityDisplayCollectTimer = null;
        this._showAbilityDisplayClash(this.abilityDisplayBatch);
        this.abilityDisplayBatch = [];
      });
    }
  }

  _showAbilityDisplayClash(items) {
    if (!items.length) return;
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const count = items.length;
    // Scale : 1=1, 2=0.85, 3=0.7, 4+=0.55 — rapetissi si plusieurs pour le clash
    const scale = count === 1 ? 1 : count === 2 ? 0.85 : count === 3 ? 0.7 : 0.55;
    const slotH = 150 * scale; // hauteur par slot (2 barres par display, espacement)
    const totalH = (count - 1) * slotH;
    const startY = -totalH / 2;
    const masterContainer = add(this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2)).setDepth(100);
    for (let i = 0; i < items.length; i++) {
      const { heroId, line1, line2, color } = items[i];
      const heroName = heroId ? heroId.charAt(0).toUpperCase() + heroId.slice(1) : '';
      const text1 = line1 || heroName;
      const text2 = line2 || '';
      const y = startY + i * slotH;
      const barW = (GAME_WIDTH + 100) * scale;
      const barH = 70 * scale;
      const fontSize = Math.round(42 * scale);
      // Barre noire haut (line1)
      const bar1 = add(this.add.rectangle(0, y - barH - 10, barW, barH, 0x000000, 0.95)).setOrigin(0.5);
      const txt1 = add(this.add.text(0, y - barH - 10, text1, {
        fontSize: `${fontSize}px`, color: '#ffffff', fontFamily: 'monospace', fontStyle: 'bold'
      }).setOrigin(0.5));
      masterContainer.add([bar1, txt1]);
      // Barre noire bas (line2)
      if (text2) {
        const bar2 = add(this.add.rectangle(0, y - 10, barW, barH, 0x000000, 0.95)).setOrigin(0.5);
        const txt2 = add(this.add.text(0, y - 10, text2, {
          fontSize: `${fontSize}px`, color: '#ffffff', fontFamily: 'monospace', fontStyle: 'bold'
        }).setOrigin(0.5));
        masterContainer.add([bar2, txt2]);
      }
    }
    // Aura mixte (première couleur)
    const aura = add(this.add.rectangle(0, 0, GAME_WIDTH * 1.5, GAME_HEIGHT * 1.5, items[0].color, 0.06)).setOrigin(0.5);
    masterContainer.add(aura);
    this.tweens.add({ targets: masterContainer, alpha: { from: 0, to: 1 }, duration: 150 });
    this.time.delayedCall(2200, () => {
      this.tweens.add({
        targets: masterContainer,
        alpha: 0,
        duration: 300,
        onComplete: () => masterContainer.destroy()
      });
    });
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
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const colors = { itachi_flame: 0xff2200, sukuna: 0xff1744, megumi_shadow: 0x5c6bc0, mahito_zone: 0x8d6e63, jogo_zone: 0xff9800, hakari_zone: 0xfdd835, higuruma_zone: 0x795548, yuta_zone: 0x9e9e9e };
    const color = colors[type] ?? 0xff1744;
    const circle = add(this.add.circle(x, y, radius, color, 0.18).setDepth(1));
    circle.setStrokeStyle(4, color, 0.9);
    this.tweens.add({
      targets: circle,
      alpha: { from: 0.3, to: 0.05 },
      scale: { from: 1, to: 1.05 },
      yoyo: true,
      repeat: durationMs / 400
    });
    this.time.delayedCall(durationMs, () => {
      if (!circle.active) return;
      this.tweens.add({ targets: circle, alpha: 0, duration: 250, onComplete: () => circle.destroy() });
    });
  }

  // ── Gojo B — Violet Creux ─────────────────────────────────────────────────
  onHeroViolet({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 40, 0xaa00ff, 0.9).setDepth(22));
    orb.setStrokeStyle(6, 0xff00ff, 1);
    const trail = add(this.add.particles(x, y, 'projectile', {
      speed: 0, scale: { start: 1.5, end: 0 }, alpha: { start: 0.6, end: 0 },
      lifespan: 350, tint: 0xaa00ff, quantity: 3, frequency: 30
    })).setDepth(21);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 1920, y: y + Math.sin(angle) * 1920,
      duration: 2800, ease: 'Linear',
      onUpdate: () => trail.setPosition(orb.x, orb.y),
      onComplete: () => { orb.destroy(); trail.destroy(); }
    });
    this.cameras.main.shake(150, 0.008);
  }

  // ── Jotaro A — Dash ───────────────────────────────────────────────────────
  onHeroDash({ x, y, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const flash = add(this.add.circle(x, y, 60, ownerTeam === 'DEF' ? 0x00ffff : 0xff4500, 0.6).setDepth(20));
    this.tweens.add({ targets: flash, alpha: 0, scale: 3, duration: 350, onComplete: () => flash.destroy() });
    this.cameras.main.shake(80, 0.005);
  }

  // ── Jotaro B — Za Warudo Local ────────────────────────────────────────────
  onHeroWarudoLocal({ x, y, radius, durationMs }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const ring = add(this.add.circle(x, y, radius, 0x90caf9, 0.15).setDepth(19));
    ring.setStrokeStyle(4, 0x90caf9, 0.8);
    this.tweens.add({ targets: ring, alpha: { from: 0.4, to: 0.1 }, yoyo: true, repeat: durationMs / 300, duration: 300 });
    this.time.delayedCall(durationMs, () => { if (ring.active) ring.destroy(); });
  }

  // ── Dio A — Couteaux ──────────────────────────────────────────────────────
  onHeroDioKnives({ x, y }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    // Flash doré
    const flash = add(this.add.circle(x, y, 90, 0xffee58, 0.5).setDepth(20));
    this.tweens.add({ targets: flash, alpha: 0, scale: 2, duration: 400, onComplete: () => flash.destroy() });
    // Overlay jaune court
    const overlay = add(this.add.rectangle(960, 540, 1920, 1080, 0xffee58, 0.12).setDepth(23));
    this.time.delayedCall(300, () => { this.tweens.add({ targets: overlay, alpha: 0, duration: 400, onComplete: () => overlay.destroy() }); });
  }

  // ── Naruto A — Clones ─────────────────────────────────────────────────────
  onHeroClonesSpawn({ x, y, count, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const cx = x + Math.cos(angle) * 40;
      const cy = y + Math.sin(angle) * 40;
      const puff = add(this.add.circle(cx, cy, 20, 0xffb74d, 0.8).setDepth(15));
      this.tweens.add({ targets: puff, alpha: 0, scale: 2.5, duration: 400, onComplete: () => puff.destroy() });
    }
  }

  // ── Naruto B — Rasengan ───────────────────────────────────────────────────
  onHeroRasengan({ x, y }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const spiral = add(this.add.circle(x, y, 35, 0x4fc3f7, 0.7).setDepth(15));
    spiral.setStrokeStyle(5, 0xffffff, 0.9);
    this.tweens.add({ targets: spiral, scaleX: 1.3, scaleY: 1.3, alpha: 0, duration: 300, onComplete: () => spiral.destroy() });
  }

  // ── Itachi A — Flammes ────────────────────────────────────────────────────
  onHeroFlames({ x, y, angle, count, radius, durationMs }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    for (let i = 0; i < count; i++) {
      const dist = 80 + i * 120;
      const fx = x + Math.cos(angle) * dist;
      const fy = y + Math.sin(angle) * dist;
      const flame = add(this.add.circle(fx, fy, radius, 0xff2200, 0.25).setDepth(2));
      flame.setStrokeStyle(3, 0xff6600, 0.9);
      this.tweens.add({ targets: flame, alpha: { from: 0.35, to: 0.15 }, yoyo: true, repeat: durationMs / 500, duration: 500 });
      this.time.delayedCall(durationMs, () => { if (flame.active) this.tweens.add({ targets: flame, alpha: 0, duration: 300, onComplete: () => flame.destroy() }); });
    }
  }

  // ── Itachi B — Tsukuyomi ─────────────────────────────────────────────────
  onHeroTsukuyomi({ x, y, radius, durationMs }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const ring = add(this.add.circle(x, y, radius, 0xce93d8, 0.18).setDepth(19));
    ring.setStrokeStyle(4, 0xce93d8, 0.9);
    const overlay = add(this.add.rectangle(960, 540, 1920, 1080, 0x330033, 0.2).setDepth(18));
    this.tweens.add({ targets: overlay, alpha: 0, duration: durationMs, ease: 'Linear', onComplete: () => overlay.destroy() });
    this.time.delayedCall(durationMs, () => { if (ring.active) ring.destroy(); });
  }

  // ── Goku A — Kamehameha ───────────────────────────────────────────────────
  onHeroLaser({ x, y, angle, width, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const len = 1920;
    const endX = x + Math.cos(angle) * len;
    const endY = y + Math.sin(angle) * len;
    const midX = (x + endX) / 2;
    const midY = (y + endY) / 2;
    const g = add(this.add.graphics().setDepth(25));
    g.lineStyle(width * 3, 0xff8a65, 0.8);
    g.beginPath(); g.moveTo(x, y); g.lineTo(endX, endY); g.strokePath();
    g.lineStyle(width, 0xffffff, 1);
    g.beginPath(); g.moveTo(x, y); g.lineTo(endX, endY); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 500, onComplete: () => g.destroy() });
    this.cameras.main.shake(300, 0.02);
  }

  // ── Goku B — Téléportation ────────────────────────────────────────────────
  onHeroTeleport({ x, y, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const ring = add(this.add.circle(x, y, 30, ownerTeam === 'DEF' ? 0x00ffff : 0xff4500, 0.8).setDepth(20));
    this.tweens.add({ targets: ring, alpha: 0, scaleX: 4, scaleY: 4, duration: 350, onComplete: () => ring.destroy() });
  }

  // ── Killua A — Godspeed ───────────────────────────────────────────────────
  onHeroGodspeed({ id, durationMs, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const overlay = add(this.add.rectangle(960, 540, 1920, 1080, 0x81d4fa, 0.0).setDepth(18));
    this.tweens.add({ targets: overlay, alpha: 0.08, duration: 200, yoyo: true, repeat: (durationMs / 400) - 1 });
    this.time.delayedCall(durationMs, () => { if (overlay.active) overlay.destroy(); });
  }

  // ── Killua B — Palm Électrique ────────────────────────────────────────────
  onHeroPalm({ x, y, radius }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const ring = add(this.add.circle(x, y, radius, 0x81d4fa, 0.3).setDepth(20));
    ring.setStrokeStyle(4, 0xffffff, 1);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.4, duration: 450, onComplete: () => ring.destroy() });
    this.cameras.main.shake(150, 0.01);
  }

  // ── Luffy A — Haki Royal (EMP) ────────────────────────────────────────────
  onHeroEmp({ x, y, radius, durationMs }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const ring = add(this.add.circle(x, y, 10, 0xffab91, 0.8).setDepth(20));
    ring.setStrokeStyle(6, 0xff5722, 1);
    this.tweens.add({ targets: ring, scaleX: radius / 10, scaleY: radius / 10, alpha: 0, duration: 600, onComplete: () => ring.destroy() });
    // Icône silence sur les ennemis touchés (simple text)
    const txt = add(this.add.text(x, y - 60, '🔇 SILENCE', { fontSize: '22px', color: '#ff5722', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(21));
    this.time.delayedCall(2000, () => { this.tweens.add({ targets: txt, alpha: 0, duration: 400, onComplete: () => txt.destroy() }); });
  }

  // ── Sukuna B — Dismantle ─────────────────────────────────────────────────
  onHeroDismantle({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const spread = 0.6;
    for (let i = 0; i < 5; i++) {
      const t = (i / 4) - 0.5;
      const a = angle + t * spread;
      const g = add(this.add.graphics().setDepth(22));
      g.lineStyle(8, 0xff1744, 0.9);
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 200, y + Math.sin(a) * 200);
      g.strokePath();
      this.tweens.add({ targets: g, alpha: 0, duration: 250, onComplete: () => g.destroy() });
    }
    this.cameras.main.shake(120, 0.01);
  }

  // ── Toji A — Restriction Céleste ─────────────────────────────────────────
  onHeroTojiBurst({ id, durationMs, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const overlay = add(this.add.rectangle(960, 540, 1920, 1080, 0xa5d6a7, 0.0).setDepth(18));
    this.tweens.add({ targets: overlay, alpha: 0.06, duration: 200, yoyo: true, repeat: (durationMs / 400) - 1 });
    this.time.delayedCall(durationMs, () => { if (overlay.active) overlay.destroy(); });
  }

  // ── Toji B — Nuage Enjoué ─────────────────────────────────────────────────
  onHeroTojiWeapon({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 28, 0xa5d6a7, 0.8).setDepth(15));
    orb.setStrokeStyle(4, 0x66bb6a, 1);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 800, y: y + Math.sin(angle) * 800,
      duration: 1400, ease: 'Linear',
      onComplete: () => orb.destroy()
    });
    this.cameras.main.shake(80, 0.006);
  }

  // ── Megumi B — Divine Dog ─────────────────────────────────────────────────
  onHeroMegumiDog({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 20, 0x5c6bc0, 0.8).setDepth(15));
    orb.setStrokeStyle(4, 0x7986cb, 1);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 600, y: y + Math.sin(angle) * 600,
      duration: 1100, ease: 'Linear', onComplete: () => orb.destroy()
    });
  }

  // ── Mahito B — Idle Transfiguration ────────────────────────────────────────
  onHeroMahitoTouch({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 24, 0x8d6e63, 0.7).setDepth(15));
    orb.setStrokeStyle(4, 0xa1887f, 1);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 500, y: y + Math.sin(angle) * 500,
      duration: 1000, ease: 'Linear', onComplete: () => orb.destroy()
    });
  }

  // ── Jogo B — Meteor ───────────────────────────────────────────────────────
  onHeroJogoMeteor({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 32, 0xff9800, 0.9).setDepth(15));
    orb.setStrokeStyle(5, 0xff5722, 1);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 700, y: y + Math.sin(angle) * 700,
      duration: 1450, ease: 'Linear', onComplete: () => orb.destroy()
    });
    this.cameras.main.shake(100, 0.008);
  }

  // ── Hakari B — Jackpot ────────────────────────────────────────────────────
  onHeroHakariJackpot({ id, durationMs, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const overlay = add(this.add.rectangle(960, 540, 1920, 1080, 0xfdd835, 0.0).setDepth(18));
    this.tweens.add({ targets: overlay, alpha: 0.06, duration: 200, yoyo: true, repeat: (durationMs / 400) - 1 });
    this.time.delayedCall(durationMs, () => { if (overlay.active) overlay.destroy(); });
  }

  // ── Higuruma B — Judgeman Execution ───────────────────────────────────────
  onHeroHigurumaExec({ x, y, radius }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const ring = add(this.add.circle(x, y, radius, 0x795548, 0.35).setDepth(20));
    ring.setStrokeStyle(6, 0x5d4037, 1);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.3, duration: 500, onComplete: () => ring.destroy() });
    this.cameras.main.shake(200, 0.015);
  }

  // ── Yuta B — Rika ─────────────────────────────────────────────────────────
  onHeroYutaRika({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 30, 0x9e9e9e, 0.8).setDepth(15));
    orb.setStrokeStyle(4, 0x757575, 1);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 700, y: y + Math.sin(angle) * 700,
      duration: 1170, ease: 'Linear', onComplete: () => orb.destroy()
    });
  }

  // ── Tanjiro A — Sun Breathing ─────────────────────────────────────────────
  onHeroTanjiroSun({ x, y, angle, width, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const len = 1920;
    const endX = x + Math.cos(angle) * len;
    const endY = y + Math.sin(angle) * len;
    const g = add(this.add.graphics().setDepth(25));
    g.lineStyle(width * 3, 0xff6f00, 0.8);
    g.beginPath(); g.moveTo(x, y); g.lineTo(endX, endY); g.strokePath();
    g.lineStyle(width, 0xffcc80, 1);
    g.beginPath(); g.moveTo(x, y); g.lineTo(endX, endY); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 500, onComplete: () => g.destroy() });
    this.cameras.main.shake(250, 0.015);
  }

  // ── Tanjiro B — Water Breathing ────────────────────────────────────────────
  onHeroTanjiroWater({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 22, 0x4fc3f7, 0.7).setDepth(15));
    orb.setStrokeStyle(4, 0x29b6f6, 1);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 520, y: y + Math.sin(angle) * 520,
      duration: 1000, ease: 'Linear', onComplete: () => orb.destroy()
    });
  }

  // ── Zoro A — Three Thousand Worlds ─────────────────────────────────────────
  onHeroZoroDash({ x, y, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const flash = add(this.add.circle(x, y, 70, ownerTeam === 'DEF' ? 0x00ffff : 0xff4500, 0.6).setDepth(20));
    this.tweens.add({ targets: flash, alpha: 0, scale: 3, duration: 350, onComplete: () => flash.destroy() });
    this.cameras.main.shake(100, 0.006);
  }

  // ── Zoro B — Oni Giri ─────────────────────────────────────────────────────
  onHeroZoroOni({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const g = add(this.add.graphics().setDepth(22));
    g.lineStyle(10, 0x4caf50, 0.9);
    g.beginPath(); g.moveTo(x, y);
    g.lineTo(x + Math.cos(angle) * 250, y + Math.sin(angle) * 250);
    g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 280, onComplete: () => g.destroy() });
  }

  // ── Ichigo A — Getsuga Tensho ─────────────────────────────────────────────
  onHeroIchigoGetsuga({ x, y, angle }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const orb = add(this.add.circle(x, y, 35, 0x9c27b0, 0.9).setDepth(15));
    orb.setStrokeStyle(5, 0xe1bee7, 1);
    this.tweens.add({
      targets: orb,
      x: x + Math.cos(angle) * 1000, y: y + Math.sin(angle) * 1000,
      duration: 1470, ease: 'Linear', onComplete: () => orb.destroy()
    });
    this.cameras.main.shake(150, 0.01);
  }

  // ── Ichigo B — Bankai ─────────────────────────────────────────────────────
  onHeroIchigoBankai({ id, durationMs, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const overlay = add(this.add.rectangle(960, 540, 1920, 1080, 0x9c27b0, 0.0).setDepth(18));
    this.tweens.add({ targets: overlay, alpha: 0.05, duration: 200, yoyo: true, repeat: (durationMs / 400) - 1 });
    this.time.delayedCall(durationMs, () => { if (overlay.active) overlay.destroy(); });
  }

  // ── Dio B — Road Roller ───────────────────────────────────────────────────
  onHeroRoadroller({ x, y, radius }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const ring = add(this.add.circle(x, y, radius, 0xffee58, 0.35).setDepth(20));
    ring.setStrokeStyle(6, 0xffc107, 1);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.3, duration: 500, onComplete: () => ring.destroy() });
    this.cameras.main.shake(250, 0.02);
  }

  // ── Luffy B — Gear 5 ─────────────────────────────────────────────────────
  onHeroGear5({ id, durationMs, ownerTeam }) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    const color = ownerTeam === 'DEF' ? 0x00ffcc : 0xff6600;
    const txt = add(this.add.text(960, 200, '⚙️ GEAR 5!', {
      fontSize: '48px', color: '#ffffff', stroke: '#ff6600', strokeThickness: 6, fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(25));
    this.tweens.add({ targets: txt, alpha: { from: 1, to: 0 }, y: txt.y - 60, duration: durationMs, ease: 'Linear', onComplete: () => txt.destroy() });
    this.cameras.main.shake(200, 0.01);
  }

  onSoundEvent(type, x, y) {
    const add = (obj) => { this.rootScale.add(obj); return obj; };
    if (type === 'shoot') {
      // Muzzle flash uniquement ; pas d’anim tir (on reste en idle/run)
      try { AudioManager.playShoot(); } catch (_) {}
      const flash = add(this.add.image(x, y, 'muzzle_flash').setDepth(11));
      this.tweens.add({ targets: flash, alpha: 0, scale: 1.5, duration: 80 });
      this.time.delayedCall(100, () => flash.destroy());
    } else if (type === 'explosion') {
      try { AudioManager.playExplosion(); } catch (_) {}
      this.cameras.main.shake(200, 0.018);
      if (this.anims.exists('boom')) {
        const expl = add(this.add.sprite(x, y, 'explosion_frame_1').setDepth(20).setScale(2.5));
        expl.play('boom');
        expl.once('animationcomplete', () => expl.destroy());
      } else {
        const emitter = add(this.add.particles(x, y, 'explosion_particle', {
          speed: { min: 50, max: 150 }, scale: { start: 1, end: 0 }, lifespan: 400, quantity: 12
        }));
        this.time.delayedCall(450, () => emitter.destroy());
      }
      const ring = add(this.add.circle(x, y, 10, 0xff8800, 0.9).setDepth(19));
      this.tweens.add({ targets: ring, scaleX: 8, scaleY: 8, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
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
      try { AudioManager.playPowerup(); } catch (_) {}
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
      try { AudioManager.playDefuse(); } catch (_) {}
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
    this.fetchKillFeedGif(weapon);
  }

  onPlayerComment(name, text) {
    this.commentFeed.unshift({ name, text });
    if (this.commentFeed.length > 3) this.commentFeed.pop();
    this.refreshCommentFeed();
  }

  refreshCommentFeed() {
    if (!this._commentFeedPool) {
      this._commentFeedPool = [];
      for (let i = 0; i < 3; i++) {
        const t = this.add.text(0, -100 - i * 22, '', {
          fontSize: '12px',
          color: '#aaddff',
          stroke: '#000',
          strokeThickness: 2
        }).setOrigin(1, 1);
        this.killFeedContainer.add(t);
        this._commentFeedPool.push(t);
      }
    }
    this._commentFeedPool.forEach((t, i) => {
      const entry = this.commentFeed[i];
      t.setText(entry ? `${entry.name}: ${entry.text}` : '');
      t.setY(-100 - i * 22);
    });
  }

  /** Affiche un GIF Giphy éphémère dans le kill feed (si API configurée) */
  fetchKillFeedGif(weapon) {
    const q = (weapon || 'headshot').replace(/[^a-zA-Z0-9]/g, ' ').trim().slice(0, 20) || 'headshot';
    fetch(`${getServerUrl()}/api/giphy/${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data?.url || !this.scene) return;
        if (this._killFeedGifDom) {
          this._killFeedGifDom.destroy();
          this._killFeedGifDom = null;
        }
        const img = document.createElement('img');
        img.src = data.url;
        img.style.width = '80px';
        img.style.height = '80px';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '4px';
        img.style.border = '2px solid #ff6600';
        const el = this.add.dom(GAME_WIDTH - 100, GAME_HEIGHT - 120, img).setDepth(95);
        this._killFeedGifDom = el;
        this.time.delayedCall(3500, () => {
          if (this._killFeedGifDom === el) {
            el.destroy();
            this._killFeedGifDom = null;
          }
        });
      })
      .catch(() => {});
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
      heal:      0x55ff88, // vert clair
      speed:     0x00ffff, // cyan
      damage:    0xff3344, // rouge
      shield:    0x4488ff, // bleu
      multishot: 0xffaa00, // orange
      ricochet:  0xff6600, // orange foncé
      ghost:     0xccccff, // lavande
      magnet:    0xff55ff  // magenta
    };
    const c = colorByType[data.type] ?? 0xffff66;
    const sprite = add(this.add.circle(data.x, data.y, 16, c, 0.85).setDepth(8));
    sprite.setStrokeStyle(3, 0xffffff, 0.9);

    // Icône textuelle sur le power-up
    const iconByType = { heal: '❤', speed: '⚡', damage: '🔥', shield: '🛡', multishot: '✦', ricochet: '⟳', ghost: '👻', magnet: '⊕' };
    const icon = iconByType[data.type] || '?';
    const label = add(this.add.text(data.x, data.y - 26, icon, {
      fontSize: '11px', color: '#ffffff', stroke: '#000000', strokeThickness: 2
    }).setOrigin(0.5, 0.5).setDepth(9));

    // Pulsation
    this.tweens.add({
      targets: [sprite, label],
      scale: { from: 0.85, to: 1.15 },
      alpha: { from: 0.8, to: 1 },
      duration: 600,
      yoyo: true,
      repeat: -1
    });
    this.powerUps.set(data.id, {
      id: data.id,
      type: data.type,
      sprite,
      label,
      effectDurationSec: data.effectDurationSec ?? 10,
      collected: false
    });
  }

  despawnPowerUp(data) {
    if (!data || !data.id) return;
    const entry = this.powerUps.get(data.id);
    if (!entry) return;
    const targets = [entry.sprite, entry.label].filter(Boolean);
    if (targets.length) {
      this.tweens.killTweensOf(targets);
      this.tweens.add({
        targets,
        alpha: 0,
        scale: 0.2,
        duration: 200,
        onComplete: () => targets.forEach(t => t?.destroy())
      });
    }
    this.powerUps.delete(data.id);
  }

  refreshKillFeed() {
    // Pool de 5 textes pré-créés — évite destruction + allocation à chaque kill
    if (!this._killFeedPool) {
      this._killFeedPool = [];
      for (let i = 0; i < 5; i++) {
        const t = this.add.text(0, -i * 20, '', {
          fontSize: '13px',
          color: '#fff',
          stroke: '#000',
          strokeThickness: 2
        }).setOrigin(1, 1);
        this.killFeedContainer.add(t);
        this._killFeedPool.push(t);
      }
    }
    this._killFeedPool.forEach((t, i) => {
      const entry = this.killFeed[i];
      t.setText(entry ? `${entry.killer} [${entry.weapon}] ${entry.victim}` : '');
      t.setY(-i * 20);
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
      if (entry.shadow) entry.shadow.setPosition(sprite.x + 3, sprite.y + 5);
      if (entry.weaponLine) {
        entry.weaponLine.setPosition(sprite.x, sprite.y);
        entry.weaponLine.setRotation(entry.targetRot);
      }
      if (entry.healthBar) entry.healthBar.setPosition(sprite.x, sprite.y - 28);

      const speed = Math.hypot(sprite.x - prevX, sprite.y - prevY);
      const moving = speed > 0.3;

      // ── Animation de pose + bob procédural ─────────────────────────────
      if (entry.usesKenney && !entry.heroId) {
        const nowMs = this.game.loop.time;
        const WALK_MS = 180; // ~5.5 fps, cycle 2 frames

        if (moving) {
          // Bob vertical : rebond à chaque pas
          entry.stepPhase += speed * 0.32;
          const tilt  = Math.sin(entry.stepPhase) * 0.05;       // ±3° de balancement
          const scaleB = 1 + Math.abs(Math.sin(entry.stepPhase)) * 0.045;
          sprite.rotation = entry.targetRot + tilt;
          sprite.setScale(scaleB);

          // Swap texture gun ↔ hold (offset par slot = joueurs désynchronisés)
          const offset = (entry.slot * 83) % WALK_MS;
          const walkFrame = Math.floor((nowMs + offset) / WALK_MS) % 2 === 0 ? 'gun' : 'hold';
          // Ne pas écraser une pose de tir encore active
          const shootPoseActive = entry._shootUntil && nowMs < entry._shootUntil;
          if (!shootPoseActive && entry._poseState !== walkFrame) {
            entry._poseState = walkFrame;
            const texKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_${walkFrame}`;
            if (this.textures.exists(texKey)) {
              sprite.setTexture(texKey);
              sprite.setDisplaySize(52, 52);
            }
          }
        } else {
          // Idle : pose stand + reset (sauf si tir/reload encore actif)
          sprite.rotation = entry.targetRot;
          sprite.setScale(1);
          const specialActive = (entry._shootUntil && nowMs < entry._shootUntil) ||
                                (entry._reloadUntil && nowMs < entry._reloadUntil);
          if (!specialActive && entry._poseState !== 'gun') {
            entry._poseState = 'gun';
            const texKey = `char_${entry.isDef ? 'def' : 'att'}_${entry.slot}_gun`;
            if (this.textures.exists(texKey)) {
              sprite.setTexture(texKey);
              sprite.setDisplaySize(52, 52);
            }
          }
        }
      }

      // ── Particules de poussière sous les pieds ──────────────────────────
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
      if (moving && !emitter.emitting) emitter.start();
      else if (!moving && emitter.emitting) emitter.stop();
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

  /** Slot déterministe 0-3 pour choisir le sprite personnage */
  _charSlot(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) & 0xffff;
    return h % 4;
  }

  /** Crée l'animation d'explosion à partir des frames Kenney */
  _registerExplosionAnim() {
    if (!this.textures.exists('explosion_frame_1')) return;
    if (this.anims.exists('boom')) return;
    this.anims.create({
      key: 'boom',
      frames: [1,2,3,4,5].map(i => ({ key: `explosion_frame_${i}` })),
      frameRate: 14,
      repeat: 0
    });
  }
}

