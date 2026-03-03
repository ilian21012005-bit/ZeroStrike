/**
 * BootScene - Chargement des assets (Vue)
 * Dead Ops Arcade : placeholders néon avec glow
 * Héros top-down personnalisés (plus de Y Bot / X Bot)
 */
import { getLobbyBaseUrl } from '../services/SocketService.js';

const CHAR_PATH = '/characters/';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    const baseUrl = getLobbyBaseUrl();
    this.load.image('lobby_bg', baseUrl + 'LobbyImage.png');
    // Vidéo fond lobby (noAudio = true pour autoplay sans interaction)
    this.load.video('lobby_video', baseUrl + 'lobby_bg.mp4', true);
    // Fond radar / map détaillée (vue top-down)
    this.load.image('game_map_dust', '/map/dust2_game_radar_1b998342f2.webp');

    // Héros (sprites individuels, vue top-down)
    this.load.image('hero_gojo', CHAR_PATH + 'hero_gojo.png');
  }

  create() {
    this.registry.set('lobbyVideoUrl', getLobbyBaseUrl() + 'lobby_bg.mp4');
    if (this.cache.video.exists('lobby_video')) {
      this.registry.set('lobbyVideoKey', 'lobby_video');
    }
    this.createPlaceholderTextures();
    this.createCharacterAnimations();
    this.scene.start('LobbyScene');
  }

  createCharacterAnimations() {
    // Plus d'animations YBot / XBot : les joueurs utilisent les disques néon + sprites de héros.
  }

  createPlaceholderTextures() {
    // Dead Ops Arcade : persos néon (vue du haut, glow fort = sensation 3D)
    // DEF : cyan
    const defGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    defGraphics.fillStyle(0x00ffff, 0.25);
    defGraphics.fillCircle(16, 16, 24);
    defGraphics.fillStyle(0x00ffff, 0.5);
    defGraphics.fillCircle(16, 16, 18);
    defGraphics.fillStyle(0x00ffff, 1);
    defGraphics.fillCircle(16, 16, 10);
    defGraphics.lineStyle(2, 0x88ffff, 1);
    defGraphics.strokeCircle(16, 16, 12);
    defGraphics.generateTexture('player_def', 32, 32);

    // ATT : orange/rouge
    const attGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    attGraphics.fillStyle(0xff4500, 0.25);
    attGraphics.fillCircle(16, 16, 24);
    attGraphics.fillStyle(0xff4500, 0.5);
    attGraphics.fillCircle(16, 16, 18);
    attGraphics.fillStyle(0xff4500, 1);
    attGraphics.fillCircle(16, 16, 10);
    attGraphics.lineStyle(2, 0xff8844, 1);
    attGraphics.strokeCircle(16, 16, 12);
    attGraphics.generateTexture('player_att', 32, 32);

    // Projectile (tracer round - point lumineux)
    const projGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    projGraphics.fillStyle(0xffff00, 0.6);
    projGraphics.fillCircle(4, 4, 8);
    projGraphics.fillStyle(0xffff00, 1);
    projGraphics.fillCircle(4, 4, 4);
    projGraphics.generateTexture('projectile', 16, 16);

    // Particule muzzle flash
    const flashGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    flashGraphics.fillStyle(0xffff88, 0.9);
    flashGraphics.fillCircle(8, 8, 12);
    flashGraphics.fillStyle(0xffffff, 0.6);
    flashGraphics.fillCircle(8, 8, 6);
    flashGraphics.generateTexture('muzzle_flash', 24, 24);

    // Particule explosion
    const explGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    explGraphics.fillStyle(0xff6600, 0.5);
    explGraphics.fillCircle(8, 8, 16);
    explGraphics.fillStyle(0xffaa00, 0.8);
    explGraphics.fillCircle(8, 8, 8);
    explGraphics.generateTexture('explosion_particle', 24, 24);

    // Tuiles de murs (style neon / pseudo-3D) pour le rendu top-down
    const wallFull = this.make.graphics({ x: 0, y: 0, add: false });
    wallFull.fillStyle(0x05050a, 1);
    wallFull.fillRect(0, 0, 60, 60);
    wallFull.lineStyle(2, 0x1b1b33, 1);
    wallFull.strokeRect(1, 1, 58, 58);
    wallFull.generateTexture('wall_full_tile', 60, 60);

    const wallEdge = this.make.graphics({ x: 0, y: 0, add: false });
    wallEdge.fillStyle(0x090914, 0.95);
    wallEdge.fillRect(0, 0, 60, 60);
    wallEdge.lineStyle(3, 0x333366, 1);
    wallEdge.strokeRect(2, 2, 56, 56);
    wallEdge.lineStyle(2, 0x5555aa, 0.8);
    wallEdge.strokeRect(8, 8, 44, 44);
    wallEdge.generateTexture('wall_edge_tile', 60, 60);
  }
}
