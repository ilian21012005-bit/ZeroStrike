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

export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    const prefs = loadDisplayPreferences();
    this.registry.set('reduceVisualEffects', prefs.reduceVisualEffects);
    this.registry.set('roomMode', prefs.roomMode);
    AudioManager.setMasterVolume(prefs.masterVolume);

    const w = this.scale.width;
    const h = this.scale.height;
    this.players = new Map();
    this.projectiles = new Map();
    this.walls = [];
    this.powerUps = new Map();
    this.bombSprite = null;
    this.playerDustEmitters = new Map();
    this.freezeOverlay = null;

    this.rootScale = this.add.container(0, 0);
    this.rootScale.setScale(w / GAME_WIDTH, h / GAME_HEIGHT);
    this.scale.on('resize', (gameSize) => {
      this.rootScale.setScale(gameSize.width / GAME_WIDTH, gameSize.height / GAME_HEIGHT);
    });

    const add = (obj) => { this.rootScale.add(obj); return obj; };

    const floorKey = this.textures.exists('dark_floor') ? 'dark_floor'
      : (this.textures.exists('dg_tile') ? 'dg_tile' : null);
    if (floorKey) {
      const floor = add(this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, floorKey));
      floor.setDepth(-10);
      if (floorKey === 'dg_tile') floor.setTint(0x1a1a2e);
    } else {
      add(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 100, GAME_HEIGHT + 100, 0x05050a)).setDepth(-10);
    }
    if (this.textures.exists('dg_tiles_cracked') || this.textures.exists('dg_tiles')) {
      MapLayer.drawFloorVariants(this, add);
    }

    this.abilityDisplayBatch = [];
    this.abilityDisplayCollectTimer = null;
    this.bombOverlay = null;
    this.streakBombardmentZone = null;
    this.streakPlane = null;
    this.streakDogs = new Map();
    this.streakDrone = null;
    this.bombTimerText = null;
    this.matchOverlay = null;

    this.socket = getOrCreateDisplaySocket(this.registry);
    registerGameSceneSockets(this);

    MapLayer.drawWalls(this);
    MapLayer.drawDecorations(this);
    MapLayer.drawBombZone(this);
    Hud.createHUD(this);
    Effects.registerExplosionAnim(this);
    MapLayer.createVignette(this);
  }

  update() {
    gameSceneUpdate(this);
  }
}
