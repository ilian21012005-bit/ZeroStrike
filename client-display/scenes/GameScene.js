/**
 * GameScene - Partie en cours (Vue)
 * Orchestration : sol, carte, HUD, sockets ; logique détaillée dans ./gameScene/.
 */
import { getOrCreateDisplaySocket } from '../services/SocketService.js';
import { GAME_WIDTH, GAME_HEIGHT } from '../config/constants.js';
import { loadDisplayPreferences } from '../utils/displayPreferences.js';
import * as AudioManager from '../utils/AudioManager.js';
import * as MapLayer from './gameScene/mapLayer.js';
import * as Hud from './gameScene/hud.js';
import * as Effects from './gameScene/effects.js';
import { registerGameSceneSockets } from './gameScene/socketRegistry.js';
import { gameSceneUpdate } from './gameScene/updateLoop.js';
import { getVisualPrefixForMap } from '../../shared/mapVisualTheme.js';
import * as TiledMapLayer from './gameScene/tiledMapLayer.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  shutdown() {
    TiledMapLayer.destroyTiledVisual(this);
  }

  create() {
    const prefs = loadDisplayPreferences();
    this.registry.set('reduceVisualEffects', prefs.reduceVisualEffects);
    this.registry.set('roomMode', prefs.roomMode);
    AudioManager.setMasterVolume(prefs.masterVolume);

    this.players = new Map();
    this.projectiles = new Map();
    this.walls = [];
    this.powerUps = new Map();
    this.bombSprite = null;
    this.playerDustEmitters = new Map();
    this.freezeOverlay = null;

    // Fond sous la carte : hors du Container (les TilemapLayer ne peuvent pas y être non plus).
    this.mapBgRect = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 100, GAME_HEIGHT + 100, 0x2a2a1e)
      .setDepth(-13);

    this.rootScale = this.add.container(0, 0);
    const syncViewportScale = () => {
      const sx = this.scale.width / GAME_WIDTH;
      const sy = this.scale.height / GAME_HEIGHT;
      this.rootScale.setScale(sx, sy);
      if (this.mapBgRect && !this.mapBgRect.destroyed) {
        this.mapBgRect.setScale(sx, sy);
      }
      TiledMapLayer.applyTiledWorldScale(this);
    };
    this.scale.on('resize', syncViewportScale);
    syncViewportScale();

    const add = (obj) => { this.rootScale.add(obj); return obj; };

    const md0 = this.registry.get('mapData');
    if (!md0?.mapId || !Array.isArray(md0.walls) || md0.walls.length === 0) {
      throw new Error(
        '[GameScene] mapData invalide : mapId et walls requis (map_data doit précéder l’entrée en jeu).'
      );
    }
    this.registry.set('mapVisualPrefix', getVisualPrefixForMap(md0.mapId));

    this.abilityDisplayBatch = [];
    this.abilityDisplayCollectTimer = null;
    this.bombOverlay = null;
    this.bombTimerText = null;
    this.matchOverlay = null;

    this.socket = getOrCreateDisplaySocket(this.registry);

    const finishAfterMapVisual = () => {
      MapLayer.drawWalls(this);
      MapLayer.drawDecorations(this);
      MapLayer.drawBombZone(this);
      registerGameSceneSockets(this);
      Hud.createHUD(this);
      Effects.registerExplosionAnim(this);
      MapLayer.createVignette(this);
    };

    const useTiled = TiledMapLayer.supportsTiledVisual(md0.mapId);
    if (useTiled) {
      TiledMapLayer.loadTiledMap(
        this,
        md0.mapId,
        () => finishAfterMapVisual(),
        (err) => {
          console.warn('[GameScene] Rendu Tiled indisponible, repli Kenney :', err?.message ?? err);
          MapLayer.drawFloorVariants(this, add);
          finishAfterMapVisual();
        }
      );
      return;
    }

    MapLayer.drawFloorVariants(this, add);
    finishAfterMapVisual();
  }

  update() {
    gameSceneUpdate(this);
  }
}
