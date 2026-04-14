/**
 * Affichage des sprites héros (stand / run / competence) — orientation profil + pieds au sol.
 * Les textures sont chargées dans BootScene : hero_<id>_<pose>.
 */

/** Hauteur d’affichage cible (px monde) — lisible sur projecteur */
export const HERO_DISPLAY_MAX_HEIGHT = 58;

/**
 * Redimensionne en conservant le ratio (sprites PNG de tailles variables).
 * @param {Phaser.GameObjects.Image} sprite
 */
export function applyHeroDisplaySize(sprite) {
  /* Réinitialiser l’échelle Kenney (marche : setScale > 1) sinon setDisplaySize + scale se composent mal. */
  sprite.setScale(1);
  const frame = sprite.frame;
  const fh = frame.height || 1;
  const fw = frame.width || 1;
  const scale = HERO_DISPLAY_MAX_HEIGHT / fh;
  sprite.setDisplaySize(Math.round(fw * scale), HERO_DISPLAY_MAX_HEIGHT);
}

/**
 * @param {Phaser.Scene} scene
 * @param {string} heroId
 * @param {string} pose 'stand' | 'run' | 'competence'
 * @returns {string} clé texture
 */
export function heroTextureKey(scene, heroId, pose) {
  const key = `hero_${heroId}_${pose}`;
  if (!scene.textures.exists(key)) {
    throw new Error(`[heroSprites] Texture héros manquante : ${key}`);
  }
  return key;
}

/**
 * Met à jour pose, flip et taille pour un joueur héros (appelé chaque frame depuis updateLoop).
 * @param {Phaser.Scene} scene
 * @param {object} entry entrée scene.players
 * @param {number} aimBase rotation visée (rad), cohérente avec le serveur
 * @param {boolean} moving déplacement interpolé visible
 * @param {number} nowMs temps jeu ms
 */
export function updateHeroSpriteFrame(scene, entry, aimBase, moving, nowMs) {
  const { heroId, sprite } = entry;
  if (!heroId || !sprite) return;

  let pose = 'stand';
  if (entry._shootUntil && nowMs < entry._shootUntil) pose = 'competence';
  else if (moving) pose = 'run';

  /* Sprites profil « regardent vers la droite » : flip quand la visée pointe à gauche */
  const facingRight = Math.cos(aimBase) >= 0;
  sprite.setFlipX(!facingRight);

  const key = heroTextureKey(scene, heroId, pose);

  if (sprite.texture.key !== key) sprite.setTexture(key);
  applyHeroDisplaySize(sprite);

  /* Léger roulis en course (après setDisplaySize pour ne pas combattre l’échelle) */
  if (moving && pose !== 'competence') {
    entry._heroBobPhase = (entry._heroBobPhase || 0) + 0.22;
    sprite.setRotation(Math.sin(entry._heroBobPhase) * 0.045);
  } else {
    sprite.setRotation(0);
  }
}
