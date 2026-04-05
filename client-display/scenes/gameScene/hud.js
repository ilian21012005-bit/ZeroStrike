/**
 * HUD : scores, timer, kill feed, commentaires, fin de match.
 * Lisibilité « grand écran » : Teko, contours épais, panneau derrière le feed.
 */
import { getServerUrl } from '../../services/SocketService.js';
import { GAME_WIDTH, GAME_HEIGHT } from '../../config/constants.js';
import { shake } from './reduceFx.js';
import { sanitizeHudText } from '../../utils/sanitizeDisplay.js';
import { formatGameModeHudLine } from '../../../shared/gamePresets.js';
import { UITheme } from '../../config/uiTheme.js';

const FONT_UI = 'Teko';
/** HUD minimaliste : équipes froid / chaud soft */
const HUD = {
  timerSize: '46px',
  phaseSize: '22px',
  killSize: '19px',
  commentSize: '15px',
  killLineHeight: 28,
  killBottomPad: 14,
  commentLineHeight: 24,
  commentBlockTop: 200
};

export function getPhaseLabel(state) {
  const rs = state.roundState || '';
  const t = state.roundState === 'ACTION_PHASE' ? (state.roundTime ?? 0) : (state.phaseTime ?? 0);
  const m = Math.floor(Math.max(0, t) / 60);
  const s = Math.max(0, Math.ceil(t) % 60);
  const timeStr = `${m}:${String(s).padStart(2, '0')}`;
  const ot = state.inOvertime ? 'PROLONGATION · ' : '';
  if (rs === 'BUY_PHASE') return `${ot}PHASE D'ACHAT - ${timeStr}`;
  if (rs === 'ACTION_PHASE') return `${ot}COMBAT - ${timeStr}`;
  if (rs === 'ROUND_END') return `${ot}FIN DE MANCHE - ${timeStr}`;
  if (rs === 'MATCH_OVER') return 'MATCH TERMINÉ';
  return rs || timeStr;
}

/** Flash bref quand le serveur annonce la prolongation (égalité au match point) */
export function onOvertimeStart(scene) {
  const w = GAME_WIDTH / 2;
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const banner = add(scene.add.text(w, 108, 'PROLONGATION', {
    fontSize: '38px',
    fontFamily: FONT_UI,
    fontStyle: '700',
    color: '#e8e8ec',
    stroke: '#0a0a0a',
    strokeThickness: 8
  }).setOrigin(0.5, 0.5).setDepth(100).setAlpha(0.95));
  const sub = add(scene.add.text(w, 152, 'Égalité · dernier point en jeu', {
    fontSize: '22px',
    fontFamily: FONT_UI,
    color: '#b0b8c0',
    stroke: '#0a0a0a',
    strokeThickness: 4
  }).setOrigin(0.5, 0.5).setDepth(100).setAlpha(0.9));
  scene.tweens.add({
    targets: [banner, sub],
    alpha: 0,
    y: '+= -24',
    duration: 2800,
    delay: 400,
    ease: 'Sine.easeIn',
    onComplete: () => {
      banner.destroy();
      sub.destroy();
    }
  });
}

export function createHUD(scene) {
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  const w = GAME_WIDTH;
  const h = GAME_HEIGHT;
  scene.scoreDef = add(scene.add.text(100, 28, '0', {
    fontSize: '44px',
    fontFamily: FONT_UI,
    fontStyle: '600',
    color: UITheme.defString,
    stroke: UITheme.hudStroke,
    strokeThickness: 8
  }).setOrigin(0.5, 0).setShadow(0, 3, '#000000', 12, true, false));

  scene.scoreAtt = add(scene.add.text(w - 100, 28, '0', {
    fontSize: '44px',
    fontFamily: FONT_UI,
    fontStyle: '600',
    color: UITheme.attString,
    stroke: UITheme.hudStroke,
    strokeThickness: 8
  }).setOrigin(0.5, 0).setShadow(0, 3, '#000000', 12, true, false));

  scene.timerText = add(scene.add.text(w / 2, 26, '0', {
    fontSize: HUD.timerSize,
    fontFamily: FONT_UI,
    fontStyle: '600',
    color: '#f8fbff',
    stroke: '#000000',
    strokeThickness: 10
  }).setOrigin(0.5, 0).setShadow(0, 4, '#000000', 14, true, false));

  scene.roundText = add(scene.add.text(w / 2, 78, '', {
    fontSize: HUD.phaseSize,
    fontFamily: FONT_UI,
    fontStyle: '400',
    color: '#b8bcc4',
    stroke: UITheme.hudStroke,
    strokeThickness: 5
  }).setOrigin(0.5, 0).setShadow(0, 2, '#000000', 6, true, false));

  scene.gameModeHud = add(scene.add.text(w / 2, 108, '', {
    fontSize: '17px',
    fontFamily: FONT_UI,
    fontStyle: '500',
    color: '#aabbcc',
    stroke: '#000000',
    strokeThickness: 4
  }).setOrigin(0.5, 0).setAlpha(0.92).setShadow(0, 1, '#000000', 4, true, false));

  scene.killFeedContainer = add(scene.add.container(w - 12, h - 12));
  scene.killFeedContainer.setScrollFactor(0);
  const kfW = 520;
  const kfH = 268;
  const kfBackdrop = scene.add.rectangle(0, 0, kfW, kfH, UITheme.panelDark, 0.62).setOrigin(1, 1).setStrokeStyle(2, UITheme.killFeedBorder, 0.35);
  scene.killFeedContainer.addAt(kfBackdrop, 0);
  scene.killFeed = [];
  scene.commentFeed = [];

  const quitBg = add(scene.add.rectangle(90, h - 28, 156, 36, 0x1a1818, 0.82).setDepth(100));
  const quitText = add(scene.add.text(90, h - 28, '⏹ QUITTER', {
    fontSize: '17px',
    fontFamily: 'monospace',
    color: '#c89890'
  }).setOrigin(0.5, 0.5).setDepth(101));
  quitBg.setInteractive({ useHandCursor: true });
  quitBg.on('pointerover', () => quitBg.setFillStyle(0x2a2424, 0.95));
  quitBg.on('pointerout', () => quitBg.setFillStyle(0x1a1818, 0.82));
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
      scene.socket.emit('force_lobby', (res) => {
        if (!res?.ok) {
          quitText.setText('⏹ REFUSÉ');
          setTimeout(() => quitText.setText('⏹ QUITTER'), 1200);
        }
      });
    }
  });
}

export function onMatchEnd(scene, data) {
  const winner = data?.winner === 'ATT' ? 'ATTAQUE' : 'DÉFENSE';
  const add = (obj) => { scene.rootScale.add(obj); return obj; };
  scene.matchOverlay = add(scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 200, GAME_HEIGHT + 200, 0x000000, 0.7).setDepth(90));
  scene.matchOverlayText = add(scene.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, `VICTOIRE ${winner}`, {
    fontSize: '80px',
    fontFamily: 'monospace',
    color: data?.winner === 'ATT' ? UITheme.attString : UITheme.defString,
    stroke: '#0a0a0a',
    strokeThickness: 12
  }).setOrigin(0.5).setDepth(91));
}

export function onKillFeed(scene, killer, victim, weapon) {
  scene.killFeed.unshift({
    killer: sanitizeHudText(killer, 32),
    victim: sanitizeHudText(victim, 32),
    weapon: sanitizeHudText(weapon, 24)
  });
  if (scene.killFeed.length > 5) scene.killFeed.pop();
  refreshKillFeed(scene);
  shake(scene, 80, 0.006);
  fetchKillFeedGif(scene, weapon);
}

export function onPlayerComment(scene, name, text) {
  scene.commentFeed.unshift({
    name: sanitizeHudText(name, 28),
    text: sanitizeHudText(text, 72)
  });
  if (scene.commentFeed.length > 3) scene.commentFeed.pop();
  refreshCommentFeed(scene);
}

export function refreshCommentFeed(scene) {
  if (!scene._commentFeedPool) {
    scene._commentFeedPool = [];
    for (let i = 0; i < 3; i++) {
      const t = scene.add.text(0, -HUD.commentBlockTop - i * HUD.commentLineHeight, '', {
        fontSize: HUD.commentSize,
        fontFamily: FONT_UI,
        fontStyle: '400',
        color: '#c8ccd4',
        stroke: '#000000',
        strokeThickness: 4
      }).setOrigin(1, 1).setShadow(0, 1, '#000000', 4, true, false);
      scene.killFeedContainer.add(t);
      scene._commentFeedPool.push(t);
    }
  }
  scene._commentFeedPool.forEach((t, i) => {
    const entry = scene.commentFeed[i];
    t.setText(entry ? `${entry.name}: ${entry.text}` : '');
    t.setY(-HUD.commentBlockTop - i * HUD.commentLineHeight);
  });
}

export function fetchKillFeedGif(scene, weapon) {
  const q = (weapon || 'headshot').replace(/[^a-zA-Z0-9]/g, ' ').trim().slice(0, 20) || 'headshot';
  fetch(`${getServerUrl()}/api/giphy/${encodeURIComponent(q)}`)
    .then((r) => r.json())
    .then((data) => {
      if (!data?.url || !scene.scene) return;
      if (scene._killFeedGifDom) {
        scene._killFeedGifDom.destroy();
        scene._killFeedGifDom = null;
      }
      const img = document.createElement('img');
      img.src = data.url;
      img.style.width = '80px';
      img.style.height = '80px';
      img.style.objectFit = 'cover';
      img.style.borderRadius = '4px';
      img.style.border = '2px solid rgba(255,255,255,0.45)';
      const el = scene.add.dom(GAME_WIDTH - 100, GAME_HEIGHT - 120, img).setDepth(95);
      scene._killFeedGifDom = el;
      scene.time.delayedCall(3500, () => {
        if (scene._killFeedGifDom === el) {
          el.destroy();
          scene._killFeedGifDom = null;
        }
      });
    })
    .catch(() => {});
}

export function refreshKillFeed(scene) {
  if (!scene._killFeedPool) {
    scene._killFeedPool = [];
    for (let i = 0; i < 5; i++) {
      const t = scene.add.text(0, -HUD.killBottomPad - i * HUD.killLineHeight, '', {
        fontSize: HUD.killSize,
        fontFamily: FONT_UI,
        fontStyle: '600',
        color: '#f2f4f8',
        stroke: '#000000',
        strokeThickness: 5
      }).setOrigin(1, 1).setShadow(0, 2, '#000000', 8, true, false);
      scene.killFeedContainer.add(t);
      scene._killFeedPool.push(t);
    }
  }
  scene._killFeedPool.forEach((t, i) => {
    const entry = scene.killFeed[i];
    t.setText(entry ? `${entry.killer} [${entry.weapon}] ${entry.victim}` : '');
    t.setY(-HUD.killBottomPad - i * HUD.killLineHeight);
  });
}
