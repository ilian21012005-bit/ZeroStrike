/**
 * Dessine une arme procédurale sur un Graphics Phaser (orientée vers la droite, rotation = 0).
 * Le pivot est au centre du joueur — l'arme s'étend vers la droite.
 */
import { UITheme } from '../../config/uiTheme.js';

export function drawGun(g, weaponId, isDef) {
  g.clear();
  const teamColor = isDef ? UITheme.spriteTintDef : UITheme.spriteTintAtt;
  const metalDark = 0x1a1a2a;
  const metalMid = 0x2e2e3e;

  const cfg = {
    PISTOL: { barrel: 22, h: 4, grip: 8, scope: false, stock: false },
    SMG: { barrel: 32, h: 4, grip: 9, scope: false, stock: true },
    RIFLE: { barrel: 44, h: 5, grip: 10, scope: true, stock: true },
    SNIPER: { barrel: 58, h: 3, grip: 10, scope: true, stock: true },
    SHOTGUN: { barrel: 28, h: 6, grip: 8, scope: false, stock: true }
  };
  const c = cfg[weaponId] || cfg.PISTOL;
  const startX = 12;
  const oy = 0;

  g.fillStyle(metalDark, 0.9);
  g.fillRect(8, oy - 3, startX - 2, 6);

  g.fillStyle(0x111118, 0.95);
  g.fillRect(startX + Math.floor(c.barrel * 0.35), oy - c.h - 2, 8, c.h + 6);

  g.fillStyle(metalMid, 0.95);
  g.fillRect(startX, oy - Math.ceil(c.h / 2), c.barrel, c.h);

  g.fillStyle(teamColor, 0.75);
  g.fillRect(startX + Math.floor(c.barrel * 0.15), oy - Math.ceil(c.h / 2), Math.floor(c.barrel * 0.12), c.h);

  g.fillStyle(metalDark, 0.9);
  g.fillRect(startX, oy - Math.ceil(c.h / 2), 4, c.h);

  g.fillStyle(0xffffff, 0.22);
  g.fillRect(startX + c.barrel - 3, oy - 1, 3, 2);

  if (c.scope) {
    g.fillStyle(0x333344, 0.92);
    g.fillRect(startX + Math.floor(c.barrel * 0.28), oy - c.h - 4, Math.floor(c.barrel * 0.28), 4);
    g.fillStyle(0x8898a8, 0.35);
    g.fillRect(startX + Math.floor(c.barrel * 0.3), oy - c.h - 3, Math.floor(c.barrel * 0.12), 2);
  }

  if (c.stock) {
    g.fillStyle(metalDark, 0.9);
    g.fillRect(startX + c.barrel - 4, oy - Math.ceil(c.h / 2) + 1, 8, c.h - 2);
  }
}
