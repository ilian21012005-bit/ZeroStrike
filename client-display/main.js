/**
 * Zero Strike - Client Affichage (Phaser 3)
 * Point d'entrée : charge la config MVC et lance le jeu
 */
import Phaser from 'phaser';
import { phaserConfig } from './config/gameConfig.js';

const game = new Phaser.Game(phaserConfig);

window.addEventListener('resize', () => {
  if (game.scale) game.scale.refresh();
});
