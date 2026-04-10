/**
 * LobbyScene - Menu hôte projecteur (thème minimaliste, aligné hub public).
 */
import QRCode from 'qrcode';
import { getOrCreateDisplaySocket, getMobileJoinUrlWithRoom } from '../services/SocketService.js';
import * as AudioManager from '../utils/AudioManager.js';
import { loadDisplayPreferences, saveDisplayPreferences } from '../utils/displayPreferences.js';
import { applyPresetToSettings, PRESET_BUNDLES } from '../../shared/gamePresets.js';
import { UITheme, Palette } from '../config/uiTheme.js';

const MAX_PLAYERS = 40;

/** Payload strict pour update_settings (évite clés parasites / undefined). */
function buildSettingsServerPayload(state) {
  return {
    gamePreset: state.gamePreset || 'FUN',
    mode: state.mode === 'DM' ? 'DM' : 'SND',
    roundsToWin: Number(state.roundsToWin),
    roundDuration: Number(state.roundDuration),
    buyPhaseDuration: Number(state.buyPhaseDuration),
    bombTimer: Number(state.bombTimer),
    startingMoney: Number(state.startingMoney),
    dmKillLimit: Number(state.dmKillLimit),
    enablePowerUps: !!state.enablePowerUps
  };
}

// Deux cartes + aléatoire — chaud (bruns/orange) vs neutre (charcoal/silver)
const VOTE_MAP_DEFS = [
  {
    id:      'dust_strike',
    name:    'DUST STRIKE',
    tag:     'DÉSERT · TACTIQUE',
    bgFrom:  0x241a16,
    bgTo:    0x5c3d30,
    accent:  0xff4f00,
    accentS: '#FF4F00'
  },
  {
    id:      'ascension',
    name:    'ASCENSION',
    tag:     'URBAIN · VERTICAL',
    bgFrom:  0x141414,
    bgTo:    0x3a3a3a,
    accent:  0xb8b8b8,
    accentS: '#B8B8B8'
  }
];

const BO2 = {
  text:       UITheme.text,
  white:      UITheme.white,
  gray:       UITheme.gray,
  orange:     UITheme.accent,
  orangeHex:  UITheme.accentHex,
  panelAlpha: UITheme.panelAlpha,
  fontTitle:  UITheme.fontTitle,
  fontUi:     UITheme.fontUi
};

function applyShadow(obj) {
  if (obj.setShadow) obj.setShadow(2, 2, 'rgba(0,0,0,0.8)', 4);
}

export default class LobbyScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LobbyScene' });
  }

  create() {
    const { width, height } = this.cameras.main;
    this.lobbyState = { players: [], roundState: 'LOBBY', voteCounts: {}, maps: [] };
    this.mapBlocks = [];
    this.myDisplayVote = null; // vote émis depuis le display (hôte)
    this.countdownText = null;
    this.chosenMapId = null;
    this.settingsOverlay = null;
    this.a11yOverlay = null;
    this.playerActionOverlay = null;
    this.startDeniedText = null;
    this.leftMenu = null;
    this.settingsState = {
      mode: 'SND',
      ...PRESET_BUNDLES.FUN
    };
    this._lobbySettingsRefresh = null;

    const paddingLeft = 50;
    const paddingRight = 50;
    this.leftZoneWidth = width * 0.30;
    this.rightZoneWidth = 350;
    this.leftZoneX = paddingLeft;
    this.rightZoneX = width - paddingRight - this.rightZoneWidth;

    const dp = loadDisplayPreferences();
    AudioManager.setMasterVolume(dp.masterVolume);

    this.connectSocket(width, height);
    this.drawBackground(width, height);
    this.drawVignette(width, height);
    this.drawTitle(width, height);
    this.drawLeftMenu(width, height);
    this.drawPlayerList(width, height);
    this.drawMapVoteBlocks(width, height);
    this.drawMobileUrl(width, height);
    this.updatePlayerList();
  }

  drawVignette(width, height) {
    const g = this.add.graphics().setDepth(5);
    g.fillStyle(0x000000, 0.5);
    g.fillRect(0, 0, width, height);
    this.add.rectangle(width / 2, height / 2, width + 200, height + 200, 0x140a00, 0.3).setDepth(5);
  }

  connectSocket(width, height) {
    this.socket = getOrCreateDisplaySocket(this.registry);
    this._enteringGameScene = false;
    this.socket.off('map_data');
    this.socket.on('map_data', (data) => this.registry.set('mapData', data));
    // Enregistrer tout de suite (avant state_update) : évite de rater game_starting si l’événement
    // arrive pendant le reste de create() (lourd) ou si le paquet est perdu côté client.
    this.setupGameStartListeners();
    this.socket.off('state_update');
    this.socket.on('state_update', (state) => {
      this.lobbyState = state;
      // Synchroniser les paramètres avec le serveur — sauf si le panneau est ouvert (sinon chaque
      // state_update ~30 Hz écrase S&D/DM et les champs avant « APPLIQUER »).
      if (state.settings && !this.settingsOverlay) {
        Object.assign(this.settingsState, state.settings);
        if (this._lobbySettingsRefresh) this._lobbySettingsRefresh();
      }
      if (state.roundState === 'LOBBY' && state.roomCode) {
        const { width: cw, height: ch } = this.cameras.main;
        this.syncLobbyRoomJoin(state.roomCode, cw, ch);
      }
      if (this.playerListTitle) this.updatePlayerList();
      if (this.mapBlocks.length) this.updateMapVoteCounts(state.voteCounts || {});
      if (this.voteCountdownText) {
        const sec = state.voteTimeLeft;
        const label = sec != null && Number.isFinite(sec)
          ? String(Math.max(0, Math.ceil(sec)))
          : '—';
        this.voteCountdownText.setText(`TEMPS RESTANT: ${label}`);
      }
      if (this.settingsOverlay && state.roundState !== 'LOBBY') {
        this.closeSettings();
      }
      if (this.a11yOverlay && state.roundState !== 'LOBBY') {
        this.closeAccessibility();
      }
      this.maybeEnterGameSceneFromServerState(state);
    });

    // Feedback serveur: start refusé (tous les joueurs non prêts)
    this.socket.off('start_denied');
    this.socket.on('start_denied', (data) => {
      const r = data?.ready ?? 0;
      const req = data?.required ?? 0;
      this.showStartDenied(`JOUEURS PRÊTS: ${r}/${req} — TOUS DOIVENT ÊTRE PRÊTS`);
    });
  }

  showStartDenied(msg) {
    const { width } = this.cameras.main;
    if (!this.startDeniedText) {
      this.startDeniedText = this.add.text(width / 2, 112, '', {
        fontSize: '20px',
        fontFamily: BO2.fontUi,
        color: BO2.orange
      }).setOrigin(0.5, 0.5).setDepth(90);
      applyShadow(this.startDeniedText);
    }
    this.startDeniedText.setText(String(msg || ''));
    this.startDeniedText.setAlpha(1);
    this.tweens.killTweensOf(this.startDeniedText);
    this.tweens.add({
      targets: this.startDeniedText,
      alpha: 0,
      duration: 1800,
      ease: 'Sine.easeOut',
      delay: 900
    });
  }

  /**
   * Bascule vers GameScene (une seule fois). Utilisé par game_starting et en secours par state_update.
   */
  goToGameSceneFromLobby() {
    if (this._enteringGameScene) return;
    this._enteringGameScene = true;
    this.socket.off('countdown');
    this.socket.off('map_chosen');
    this.socket.off('game_starting');
    try {
      this.scene.start('GameScene');
    } catch (err) {
      console.error('[LobbyScene] Échec lancement GameScene:', err);
      this._enteringGameScene = false;
    }
  }

  /** Si game_starting a été manqué, le premier state en phase de manche suffit à ouvrir la vue jeu. */
  maybeEnterGameSceneFromServerState(state) {
    const rs = state?.roundState;
    if (rs !== 'BUY_PHASE' && rs !== 'ACTION_PHASE' && rs !== 'ROUND_END') return;
    this.goToGameSceneFromLobby();
  }

  setupGameStartListeners() {
    this.socket.off('countdown');
    this.socket.off('map_chosen');
    this.socket.off('game_starting');
    this.socket.on('countdown', (n) => this.showCountdown(n));
    this.socket.on('map_chosen', (data) => this.onMapChosen(data));
    this.socket.on('game_starting', () => this.goToGameSceneFromLobby());
  }

  drawBackground(width, height) {
    const setVideoCover = (vid, vw, vh) => {
      const w = vw || (vid.getVideo && vid.getVideo().videoWidth) || width;
      const h = vh || (vid.getVideo && vid.getVideo().videoHeight) || height;
      const scale = Math.max(width / w, height / h);
      vid.setDisplaySize(w * scale, h * scale);
    };
    const setupLoop = (vid) => {
      const el = vid.getVideo ? vid.getVideo() : vid.video;
      if (el) el.loop = true;
      vid.on('complete', () => vid.play(true));
    };

    // Vidéo préchargée (BootScene)
    const videoKey = this.registry.get('lobbyVideoKey');
    if (videoKey && this.cache.video.exists(videoKey)) {
      const vid = this.add.video(width / 2, height / 2, videoKey).setDepth(-1);
      vid.setMute(true);
      vid.on(Phaser.GameObjects.Events.VIDEO_CREATED, (video, vw, vh) => {
        setVideoCover(video, vw, vh);
        setupLoop(video);
      });
      vid.on(Phaser.GameObjects.Events.VIDEO_METADATA, (video, w, h) => {
        if (w && h) setVideoCover(video, w, h);
      });
      vid.on(Phaser.GameObjects.Events.VIDEO_ERROR, () => {
        // Si la vidéo échoue (rare), on reste sur fond noir (pas de fallback visuel).
        try { vid.destroy(); } catch {}
      });
      setupLoop(vid);
      vid.play(true);
      const el = vid.getVideo ? vid.getVideo() : vid.video;
      if (el && el.videoWidth) setVideoCover(vid, el.videoWidth, el.videoHeight);
      else this.time.delayedCall(200, () => {
        const e = vid.getVideo ? vid.getVideo() : vid.video;
        if (e && e.videoWidth && vid.scene) setVideoCover(vid, e.videoWidth, e.videoHeight);
      });
      return;
    }

    // Vidéo via loadURL (si préload a échoué)
    const videoUrl = this.registry.get('lobbyVideoUrl');
    if (videoUrl) {
      const vid = this.add.video(width / 2, height / 2).setDepth(-1);
      vid.setMute(true);
      vid.on(Phaser.GameObjects.Events.VIDEO_CREATED, (video, vw, vh) => {
        setVideoCover(video, vw, vh);
        setupLoop(video);
        video.play(true);
      });
      vid.on(Phaser.GameObjects.Events.VIDEO_ERROR, () => {
        try { vid.destroy(); } catch {}
      });
      vid.loadURL(videoUrl, true);
      return;
    }
    // Pas de fallback image: fond noir uniquement.
  }

  fallbackLobbyBackground(width, height) {
    if (this._lobbyBgShown) return;
    this._lobbyBgShown = true;
    if (this.textures.exists('lobby_bg')) {
      const bg = this.add.image(width / 2, height / 2, 'lobby_bg').setDepth(-1);
      const scaleX = width / bg.width;
      const scaleY = height / bg.height;
      const scale = Math.max(scaleX, scaleY);
      bg.setScale(scale).setDisplaySize(bg.width * scale, bg.height * scale);
    } else {
      this.add.rectangle(width / 2, height / 2, width + 100, height + 100, 0x0a0a0f);
    }
  }

  drawTitle(width, height) {
    const x = this.leftZoneX;
    const y = 48;
    const t1 = this.add.text(x, y, 'ZERO STRIKE', {
      fontSize: '52px',
      fontFamily: BO2.fontTitle,
      color: BO2.white
    }).setOrigin(0, 0).setDepth(10);
    applyShadow(t1);

    // Dégradé blanc -> bronze (#B85C3E) sur le titre (CanvasGradient)
    try {
      const ctx = t1.context;
      if (ctx && typeof ctx.createLinearGradient === 'function') {
        const g = ctx.createLinearGradient(0, 0, Math.max(1, t1.width), 0);
        g.addColorStop(0, BO2.white);
        g.addColorStop(0.4, '#B85C3E');
        g.addColorStop(1, '#B85C3E');
        t1.setFill(g);
        t1.updateText();
      }
    } catch {
      // fallback silencieux: blanc
      t1.setColor(BO2.white);
    }
  }

  drawLeftMenu(width, height) {
    const leftX = this.leftZoneX;
    const gap = 12;
    const triSize = 8;
    let y = 140;

    const items = [
      { key: 'start', label: 'LANCER LA PARTIE', action: () => this.startGame() },
      { key: 'params', label: 'PARAMÈTRES', action: () => this.openSettings(width, height) },
      { key: 'a11y', label: 'AFFICHAGE & AUDIO', action: () => this.openAccessibilitySettings(width, height) },
      { key: 'leaderboard', label: 'CLASSEMENT', action: () => this.openLeaderboard(width, height) }
    ];

    this.leftMenu = {};
    items.forEach((item) => {
      const tri = this.add.graphics().setDepth(11);
      tri.fillStyle(BO2.orangeHex, 1);
      tri.fillTriangle(0, -4, triSize, -4, triSize / 2, 4);
      tri.setPosition(leftX, y).setVisible(false);
      const text = this.add.text(leftX + triSize + gap, y, item.label, {
        fontSize: '32px',
        fontFamily: BO2.fontUi,
        color: BO2.gray
      }).setOrigin(0, 0.5).setDepth(11);
      applyShadow(text);

      const zone = this.add.rectangle(leftX, y, this.leftZoneWidth, 40, 0x000000, 0)
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true })
        .setDepth(10);
      zone.on('pointerover', () => {
        tri.setVisible(true);
        text.setColor(BO2.orange);
      });
      zone.on('pointerout', () => {
        tri.setVisible(false);
        text.setColor(BO2.gray);
      });
      if (item.action) zone.on('pointerdown', item.action);
      this.leftMenu[item.key] = { tri, text, zone };
      y += 48;
    });
  }

  openAccessibilitySettings(width, height) {
    if (this.a11yOverlay || !this.socket) return;
    if (this.settingsOverlay) this.closeSettings();

    const prefs = loadDisplayPreferences();
    let vol = prefs.masterVolume;
    let reduce = prefs.reduceVisualEffects;
    let room = prefs.roomMode;

    const container = this.add.container(width / 2, height / 2).setDepth(85);
    const bg = this.add.rectangle(0, 0, 460, 320, 0x000000, 0.93).setStrokeStyle(2, BO2.orangeHex, 1);
    container.add(bg);

    const title = this.add.text(0, -128, 'AFFICHAGE & AUDIO', {
      fontSize: '26px',
      fontFamily: BO2.fontUi,
      color: BO2.white
    }).setOrigin(0.5, 0.5);
    applyShadow(title);
    container.add(title);

    const cbY = -68;
    const cb = this.add.rectangle(-200, cbY, 18, 18, 0x111111, 1).setOrigin(0, 0.5).setStrokeStyle(1, 0xffffff, 0.3);
    cb.setInteractive({ useHandCursor: true });
    const cbMark = this.add.text(-200 + 9, cbY, '✓', {
      fontSize: '16px',
      fontFamily: BO2.fontUi,
      color: BO2.orange
    }).setOrigin(0.5, 0.5);
    cbMark.setVisible(reduce);
    cb.on('pointerdown', () => {
      reduce = !reduce;
      cbMark.setVisible(reduce);
    });
    const cbLabel = this.add.text(-175, cbY, 'Réduire flashs, particules et secousses', {
      fontSize: '16px',
      fontFamily: BO2.fontUi,
      color: BO2.text
    }).setOrigin(0, 0.5);
    applyShadow(cbLabel);
    container.add([cb, cbMark, cbLabel]);

    const roomY = -28;
    const cbR = this.add.rectangle(-200, roomY, 18, 18, 0x111111, 1).setOrigin(0, 0.5).setStrokeStyle(1, 0xffffff, 0.3);
    cbR.setInteractive({ useHandCursor: true });
    const cbRMark = this.add.text(-200 + 9, roomY, '✓', {
      fontSize: '16px',
      fontFamily: BO2.fontUi,
      color: BO2.orange
    }).setOrigin(0.5, 0.5);
    cbRMark.setVisible(room);
    cbR.on('pointerdown', () => {
      room = !room;
      cbRMark.setVisible(room);
    });
    const cbRLabel = this.add.text(-175, roomY, 'Mode salle (vidéoprojecteur) — vignette légère, sans assombrissement MULTIPLY', {
      fontSize: '14px',
      fontFamily: BO2.fontUi,
      color: BO2.text,
      wordWrap: { width: 360 }
    }).setOrigin(0, 0.5);
    applyShadow(cbRLabel);
    container.add([cbR, cbRMark, cbRLabel]);

    const barW = 260;
    const barY = 52;
    const bar = this.add.rectangle(0, barY, barW, 16, 0x222222, 1).setInteractive({ useHandCursor: true });
    const fill = this.add.rectangle(-barW / 2, barY, Math.max(8, vol * barW), 16, BO2.orangeHex).setOrigin(0, 0.5);
    const volHint = this.add.text(0, 18, 'Volume effets sonores', {
      fontSize: '15px',
      fontFamily: BO2.fontUi,
      color: BO2.gray
    }).setOrigin(0.5, 0.5);
    applyShadow(volHint);
    const volText = this.add.text(0, 82, `${Math.round(vol * 100)} %`, {
      fontSize: '20px',
      fontFamily: BO2.fontUi,
      color: BO2.white
    }).setOrigin(0.5, 0.5);
    applyShadow(volText);
    container.add([volHint, bar, fill, volText]);

    const applyVolFromPointer = (pointer) => {
      const lp = container.getLocalPoint(pointer.x, pointer.y);
      vol = Phaser.Math.Clamp((lp.x + barW / 2) / barW, 0, 1);
      fill.width = Math.max(8, vol * barW);
      volText.setText(`${Math.round(vol * 100)} %`);
    };
    bar.on('pointerdown', (p) => applyVolFromPointer(p));
    bar.on('pointermove', (p) => {
      if (p.isDown) applyVolFromPointer(p);
    });

    const btnY = 128;
    const makeA11yBtn = (label, offsetX, onClick) => {
      const bw = 130;
      const bh = 34;
      const btnBg = this.add.rectangle(offsetX, btnY, bw, bh, 0x111111, 1).setOrigin(0.5, 0.5);
      btnBg.setStrokeStyle(2, BO2.orangeHex, 0.85);
      const btnText = this.add.text(offsetX, btnY, label, {
        fontSize: '17px',
        fontFamily: BO2.fontUi,
        color: BO2.white
      }).setOrigin(0.5, 0.5);
      applyShadow(btnText);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on('pointerover', () => btnBg.setFillStyle(0x222222, 1));
      btnBg.on('pointerout', () => btnBg.setFillStyle(0x111111, 1));
      btnBg.on('pointerdown', onClick);
      container.add([btnBg, btnText]);
    };

    makeA11yBtn('FERMER', -80, () => this.closeAccessibility());
    makeA11yBtn('ENREGISTRER', 90, () => {
      saveDisplayPreferences({ reduceVisualEffects: reduce, roomMode: room, masterVolume: vol });
      AudioManager.setMasterVolume(vol);
      this.closeAccessibility();
    });

    this.a11yOverlay = container;
  }

  closeAccessibility() {
    if (!this.a11yOverlay) return;
    this.a11yOverlay.destroy(true);
    this.a11yOverlay = null;
  }

  openSettings(width, height) {
    if (this.settingsOverlay || !this.socket) return;
    if (this.a11yOverlay) this.closeAccessibility();
    const w = Math.max(this.leftZoneWidth + 260, 540);
    const h = 530;
    const x = this.leftZoneX + w / 2;
    const y = height / 2;

    const container = this.add.container(x, y).setDepth(80);
    const bg = this.add.rectangle(0, 0, w, h, 0x000000, 0.9);
    bg.setStrokeStyle(2, BO2.orangeHex, 1);
    container.add(bg);

    const title = this.add.text(0, -h / 2 + 22, 'PARAMÈTRES DE PARTIE', {
      fontSize: '24px',
      fontFamily: BO2.fontUi,
      color: BO2.white
    }).setOrigin(0.5, 0.5);
    applyShadow(title);
    container.add(title);

    const labelConfig = { fontSize: '16px', fontFamily: BO2.fontUi, color: BO2.text };
    const inputBgColor = 0x111111;
    const presetDefs = [
      { id: 'FUN', label: 'FUN' },
      { id: 'COMPETE', label: 'COMPÈTE' },
      { id: 'DEMO_BUT', label: 'DÉMO BUT' },
      { id: 'CUSTOM', label: 'PERSO' }
    ];
    const modeDefs = [
      { id: 'SND', label: 'S&D' },
      { id: 'DM', label: 'DM' }
    ];
    const presetButtons = [];
    const modeButtons = [];

    const startY = -h / 2 + 124;
    const lineH = 36;

    const fields = [
      { key: 'roundsToWin', label: 'Manches pour gagner (BO)', min: 1, max: 15, step: 1 },
      { key: 'roundDuration', label: 'Durée manche (s)', min: 30, max: 300, step: 5 },
      { key: 'buyPhaseDuration', label: 'Durée achat (s)', min: 0, max: 60, step: 5 },
      { key: 'bombTimer', label: 'Timer bombe (s)', min: 10, max: 90, step: 5 },
      { key: 'startingMoney', label: 'Argent départ', min: 0, max: 16000, step: 250 },
      { key: 'dmKillLimit', label: 'DM : frags/manche (0 = timer)', min: 0, max: 200, step: 5 }
    ];

    const inputRefs = {};

    const syncPresetStrokes = () => {
      presetButtons.forEach((pb, j) => {
        const on = this.settingsState.gamePreset === presetDefs[j].id;
        pb.bg.setStrokeStyle(2, on ? BO2.orangeHex : 0x444444, on ? 1 : 0.6);
      });
    };

    const syncModeStrokes = () => {
      const m = this.settingsState.mode === 'DM' ? 'DM' : 'SND';
      modeButtons.forEach((mb, j) => {
        const on = m === modeDefs[j].id;
        mb.bg.setStrokeStyle(2, on ? BO2.orangeHex : 0x444444, on ? 1 : 0.6);
      });
    };

    const bumpField = (f, sign) => {
      const step = f.step || 1;
      let v = Number(this.settingsState[f.key]) + sign * step;
      v = Math.max(f.min, Math.min(f.max, Math.floor(v)));
      this.settingsState[f.key] = v;
      this.settingsState.gamePreset = 'CUSTOM';
      const ref = inputRefs[f.key];
      if (ref && ref.text) ref.text.setText(String(v));
      syncPresetStrokes();
    };

    const makeStepBtn = (cx, fy, sym, onClick) => {
      const btnW = 28;
      const btnH = 24;
      const btnBg = this.add.rectangle(cx, fy, btnW, btnH, 0x1a1a1a, 1).setOrigin(0.5, 0.5);
      btnBg.setStrokeStyle(1, 0xffffff, 0.25);
      const t = this.add.text(cx, fy, sym, {
        fontSize: '16px',
        fontFamily: BO2.fontUi,
        color: BO2.white
      }).setOrigin(0.5, 0.5);
      applyShadow(t);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on('pointerover', () => { btnBg.setFillStyle(0x2a2a2a, 1); });
      btnBg.on('pointerout', () => { btnBg.setFillStyle(0x1a1a1a, 1); });
      btnBg.on('pointerdown', onClick);
      container.add(btnBg);
      container.add(t);
    };

    fields.forEach((f, idx) => {
      const fy = startY + idx * lineH;
      const label = this.add.text(-w / 2 + 16, fy, f.label, labelConfig).setOrigin(0, 0.5);
      applyShadow(label);
      container.add(label);

      const valW = 52;
      const gap = 6;
      const rightPad = 14;
      const plusX = w / 2 - rightPad - 14;
      const valX = plusX - gap - 14 - valW / 2;
      const minusX = valX - valW / 2 - gap - 14;

      makeStepBtn(minusX, fy, '−', () => bumpField(f, -1));
      makeStepBtn(plusX, fy, '+', () => bumpField(f, 1));

      const box = this.add.rectangle(valX, fy, valW, 26, inputBgColor, 1).setOrigin(0.5, 0.5);
      box.setStrokeStyle(1, 0xffffff, 0.2);
      container.add(box);

      const text = this.add.text(box.x, box.y, String(this.settingsState[f.key]), {
        fontSize: '15px',
        fontFamily: BO2.fontUi,
        color: BO2.white
      }).setOrigin(0.5, 0.5);
      applyShadow(text);
      container.add(text);

      inputRefs[f.key] = { box, text };
    });

    const powerY = startY + fields.length * lineH + 4;
    const cbSize = 18;
    const cb = this.add.rectangle(-w / 2 + 24, powerY, cbSize, cbSize, 0x111111, 1).setOrigin(0, 0.5);
    cb.setStrokeStyle(1, 0xffffff, 0.3);
    container.add(cb);
    const cbMark = this.add.text(cb.x + cbSize / 2, powerY, '✓', {
      fontSize: '16px',
      fontFamily: BO2.fontUi,
      color: BO2.orange
    }).setOrigin(0.5, 0.5);
    cbMark.setVisible(this.settingsState.enablePowerUps);
    container.add(cbMark);

    const cbLabel = this.add.text(cb.x + cbSize + 8, powerY, 'Power-ups fun', labelConfig).setOrigin(0, 0.5);
    applyShadow(cbLabel);
    container.add(cbLabel);

    cb.setInteractive({ useHandCursor: true });
    cb.on('pointerdown', () => {
      this.settingsState.enablePowerUps = !this.settingsState.enablePowerUps;
      this.settingsState.gamePreset = 'CUSTOM';
      cbMark.setVisible(this.settingsState.enablePowerUps);
      syncPresetStrokes();
    });

    const refreshFieldTexts = () => {
      for (const f of fields) {
        const ref = inputRefs[f.key];
        if (ref && ref.text) ref.text.setText(String(this.settingsState[f.key]));
      }
      cbMark.setVisible(this.settingsState.enablePowerUps);
      syncModeStrokes();
    };

    const modeLabel = this.add.text(-w / 2 + 16, -h / 2 + 52, 'Mode jeu', {
      fontSize: '14px',
      fontFamily: BO2.fontUi,
      color: BO2.gray
    }).setOrigin(0, 0.5);
    applyShadow(modeLabel);
    container.add(modeLabel);

    const modeBtnW = 88;
    const modeBtnH = 28;
    const modeGap = 8;
    const modeRowW = modeDefs.length * modeBtnW + modeGap;
    const modeStartX = -modeRowW / 2 + modeBtnW / 2;
    modeDefs.forEach((md, i) => {
      const bx = modeStartX + i * (modeBtnW + modeGap);
      const by = -h / 2 + 52;
      const btnBg = this.add.rectangle(bx, by, modeBtnW, modeBtnH, 0x151515, 1).setOrigin(0.5, 0.5);
      const active = (this.settingsState.mode === 'DM' ? 'DM' : 'SND') === md.id;
      btnBg.setStrokeStyle(2, active ? BO2.orangeHex : 0x444444, active ? 1 : 0.6);
      const btnText = this.add.text(bx, by, md.label, {
        fontSize: '13px',
        fontFamily: BO2.fontUi,
        color: BO2.white
      }).setOrigin(0.5, 0.5);
      applyShadow(btnText);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on('pointerover', () => {
        if ((this.settingsState.mode === 'DM' ? 'DM' : 'SND') !== md.id) btnBg.setFillStyle(0x222222, 1);
      });
      btnBg.on('pointerout', () => {
        btnBg.setFillStyle(0x151515, 1);
      });
      btnBg.on('pointerdown', () => {
        this.settingsState.mode = md.id;
        syncModeStrokes();
      });
      container.add(btnBg);
      container.add(btnText);
      modeButtons.push({ bg: btnBg, id: md.id });
    });

    const presetLabel = this.add.text(-w / 2 + 16, -h / 2 + 88, 'Profil', {
      fontSize: '14px',
      fontFamily: BO2.fontUi,
      color: BO2.gray
    }).setOrigin(0, 0.5);
    applyShadow(presetLabel);
    container.add(presetLabel);

    const presetBtnW = 108;
    const presetBtnH = 28;
    const presetGap = 8;
    const presetRowW = presetDefs.length * presetBtnW + (presetDefs.length - 1) * presetGap;
    const presetStartX = -presetRowW / 2 + presetBtnW / 2;
    presetDefs.forEach((pd, i) => {
      const bx = presetStartX + i * (presetBtnW + presetGap);
      const by = -h / 2 + 88;
      const btnBg = this.add.rectangle(bx, by, presetBtnW, presetBtnH, 0x151515, 1).setOrigin(0.5, 0.5);
      const active = this.settingsState.gamePreset === pd.id;
      btnBg.setStrokeStyle(2, active ? BO2.orangeHex : 0x444444, active ? 1 : 0.6);
      const btnText = this.add.text(bx, by, pd.label, {
        fontSize: '13px',
        fontFamily: BO2.fontUi,
        color: BO2.white
      }).setOrigin(0.5, 0.5);
      applyShadow(btnText);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on('pointerover', () => {
        if (this.settingsState.gamePreset !== pd.id) btnBg.setFillStyle(0x222222, 1);
      });
      btnBg.on('pointerout', () => {
        btnBg.setFillStyle(0x151515, 1);
      });
      btnBg.on('pointerdown', () => {
        applyPresetToSettings(this.settingsState, pd.id);
        this.socket.emit('update_settings', buildSettingsServerPayload(this.settingsState));
        syncPresetStrokes();
        refreshFieldTexts();
      });
      container.add(btnBg);
      container.add(btnText);
      presetButtons.push({ bg: btnBg, id: pd.id });
    });

    const btnY = h / 2 - 28;
    const makeButton = (label, offsetX, onClick) => {
      const bw = 120;
      const bh = 32;
      const btnBg = this.add.rectangle(offsetX, btnY, bw, bh, 0x111111, 1).setOrigin(0.5, 0.5);
      btnBg.setStrokeStyle(2, BO2.orangeHex, 0.8);
      const btnText = this.add.text(offsetX, btnY, label, {
        fontSize: '18px',
        fontFamily: BO2.fontUi,
        color: BO2.white
      }).setOrigin(0.5, 0.5);
      applyShadow(btnText);
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on('pointerover', () => { btnBg.setFillStyle(0x222222, 1); });
      btnBg.on('pointerout', () => { btnBg.setFillStyle(0x111111, 1); });
      btnBg.on('pointerdown', onClick);
      container.add(btnBg);
      container.add(btnText);
    };

    makeButton('ANNULER', -70, () => this.closeSettings());
    makeButton('APPLIQUER', 70, () => {
      this.socket.emit('update_settings', buildSettingsServerPayload(this.settingsState));
      this.closeSettings();
    });

    this._lobbySettingsRefresh = () => {
      refreshFieldTexts();
      syncPresetStrokes();
    };

    this.settingsOverlay = container;
  }

  closeSettings() {
    if (!this.settingsOverlay) return;
    this.settingsOverlay.destroy(true);
    this.settingsOverlay = null;
    this._lobbySettingsRefresh = null;
  }

  drawPlayerList(width, height) {
    const listX = this.rightZoneX;
    const listY = 100;
    const listW = 350;
    const listH = height - 220;
    // Objectif UX: cellules visibles uniquement si joueurs présents.
    // On conserve un max 40 joueurs, mais on n'affiche pas 40 lignes vides.
    const rowHeight = 30;
    const emptyRowCount = 0;

    this.playerListTitle = this.add.text(listX, listY, '0 Joueurs (40 Max)', {
      fontSize: '22px',
      fontFamily: BO2.fontUi,
      color: BO2.white
    }).setDepth(10);
    applyShadow(this.playerListTitle);

    const panelBg = this.add.rectangle(
      listX + listW / 2,
      listY + 24 + (emptyRowCount * rowHeight) / 2,
      listW,
      emptyRowCount * rowHeight + 8,
      0x000000,
      0.7
    ).setOrigin(0.5, 0).setDepth(9);
    this.playerListPanelBg = panelBg;

    this.playerListContainer = this.add.container(listX, listY + 44);
    this.playerListContainer.setDepth(10);
    this.playerListLines = [];
    this.playerListRowHeight = rowHeight;
    this.playerListWidth = listW;
    this.playerListMaxH = listH;
    this.playerListEmptyRows = emptyRowCount;
  }

  updatePlayerList() {
    const state = this.lobbyState;
    const players = state.players || [];
 
    const hostId = state.hostId || null;
    const requiredPlayers = players.filter(p => p && p.id !== hostId);
    const required = requiredPlayers.length;
    const ready = requiredPlayers.filter(p => p && p.isReady).length;
    const canStart = state.roundState === 'LOBBY' && players.length >= 2 && ready >= required;
 
    this.playerListTitle.setText(`${players.length} Joueurs (40 Max)  —  PRÊTS: ${ready}/${required}`);
    this.refreshStartButton(canStart);

    this.playerListContainer.removeAll(true);
    this.playerListLines = [];
    const listW = this.playerListWidth;
    const rowCount = Math.min(MAX_PLAYERS, players.length);
    // Ajuster la hauteur des cellules selon le nombre de joueurs affichés (reste facilement cliquable).
    const rowHeight = Math.max(20, Math.min(30, Math.floor((this.playerListMaxH || 400) / Math.max(1, rowCount))));
    this.playerListRowHeight = rowHeight;

    // 0 joueur => 0 cellule visible
    if (rowCount === 0) {
      this.playerListPanelBg.setVisible(false);
      return;
    }
    this.playerListPanelBg.setVisible(true);
    // Ajuster le fond pour couvrir exactement les lignes visibles
    const listY = 100;
    this.playerListPanelBg.setPosition(this.rightZoneX + listW / 2, listY + 24 + (rowCount * rowHeight) / 2);
    this.playerListPanelBg.setSize(listW, rowCount * rowHeight + 8);

    for (let i = 0; i < rowCount; i++) {
      const y = i * rowHeight;
      const g = this.add.graphics();
      g.fillStyle(Palette.orangeBurntHex, 0.16);
      g.fillRect(0, y, listW, rowHeight);
      g.fillStyle(Palette.terracottaHex, 0.1);
      g.fillRect(0, y, listW, rowHeight);
      g.lineStyle(1, BO2.orangeHex, 0.12);
      g.lineBetween(0, y + rowHeight, listW, y + rowHeight);
      this.playerListContainer.add(g);

      const p = players[i];
      if (p) {
        const isHost = state.hostId ? p.id === state.hostId : i === 0;
        const nameColor = isHost ? BO2.orange : BO2.white;
        const label = (p.team === 'ATT' ? 'ATT' : (p.team === 'DEF' ? 'DEF' : ''));
        const name = (p.name || 'Joueur').toUpperCase();
        const leftText = label ? `[${label}] ` : '';
        const score = (p.score != null ? p.score : (p.ping != null ? p.ping : 0)).toString();
        const readyDotColor = p.isReady ? '#44ff88' : '#666666';

        // Indicateur prêt (●)
        const dot = this.add.text(8, y + rowHeight / 2, '●', {
          fontSize: '16px',
          fontFamily: BO2.fontUi,
          color: readyDotColor
        }).setOrigin(0, 0.5);
        applyShadow(dot);

        const leftPart = this.add.text(8, y + rowHeight / 2, leftText, {
          fontSize: '16px',
          fontFamily: BO2.fontUi,
          color: BO2.gray
        }).setOrigin(0, 0.5);
        applyShadow(leftPart);
        // Décalage après le point
        leftPart.setX(24);
        const namePart = this.add.text(24 + leftPart.width, y + rowHeight / 2, name, {
          fontSize: '16px',
          fontFamily: BO2.fontUi,
          color: nameColor
        }).setOrigin(0, 0.5);
        applyShadow(namePart);
        const scorePart = this.add.text(listW - 8, y + rowHeight / 2, score, {
          fontSize: '16px',
          fontFamily: BO2.fontUi,
          color: BO2.gray
        }).setOrigin(1, 0.5);
        applyShadow(scorePart);

        this.playerListContainer.add([dot, leftPart, namePart, scorePart]);
      }

      // Hitbox pleine ligne: ajoutée en dernier pour être 100% cliquable (cellule entière).
      const hit = this.add.rectangle(listW / 2, y + rowHeight / 2, listW, rowHeight, 0x000000, 0)
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: !!p });
      hit.on('pointerover', () => g.setAlpha(0.85));
      hit.on('pointerout', () => g.setAlpha(1));
      if (p) hit.on('pointerdown', () => this.openPlayerActions(p));
      this.playerListContainer.add(hit);
    }
  }

  refreshStartButton(canStart) {
    const item = this.leftMenu?.start;
    if (!item) return;
    const enabled = !!canStart;
    item.text.setColor(enabled ? BO2.gray : '#555555');
    // empêcher pointerdown quand disabled
    item.zone.removeAllListeners('pointerdown');
    if (enabled) item.zone.on('pointerdown', () => this.startGame());
  }

  openPlayerActions(player) {
    if (!player || !this.socket) return;
    if (this.lobbyState?.roundState !== 'LOBBY') return;
    // Ne pas ouvrir pour une ligne vide ou si pas d'id
    if (!player.id) return;

    if (this.playerActionOverlay) {
      this.playerActionOverlay.destroy(true);
      this.playerActionOverlay = null;
    }

    const { width } = this.cameras.main;
    const container = this.add.container(width - 260, 190).setDepth(95);
    const bg = this.add.rectangle(0, 0, 320, 160, 0x000000, 0.92).setStrokeStyle(2, BO2.orangeHex, 1);
    container.add(bg);

    const title = this.add.text(0, -54, (player.name || 'Joueur').toUpperCase(), {
      fontSize: '18px',
      fontFamily: BO2.fontUi,
      color: BO2.white
    }).setOrigin(0.5, 0.5);
    applyShadow(title);
    container.add(title);

    const mkBtn = (label, y, color, onClick) => {
      const r = this.add.rectangle(0, y, 220, 34, 0x111111, 1).setStrokeStyle(1, 0xffffff, 0.15);
      r.setInteractive({ useHandCursor: true });
      const t = this.add.text(0, y, label, {
        fontSize: '16px',
        fontFamily: BO2.fontUi,
        color
      }).setOrigin(0.5, 0.5);
      applyShadow(t);
      r.on('pointerdown', onClick);
      container.add([r, t]);
    };

    mkBtn('EXCLURE', -4, BO2.orange, () => {
      this.socket.emit('kick_player', { playerId: player.id });
      this.showStartDenied(`${(player.name || 'Joueur').toUpperCase()} EXCLU`);
      container.destroy(true);
      this.playerActionOverlay = null;
    });

    mkBtn('ANNULER', 44, BO2.gray, () => {
      container.destroy(true);
      this.playerActionOverlay = null;
    });

    this.playerActionOverlay = container;
  }

  drawMapVoteBlocks(width, height) {
    // Style BO2 épuré : timer en haut à gauche, 3 lignes empilées, séparateurs noirs, peu d’accent couleur
    const ROW_H = 72;
    const PAD = 10;
    const HEADER_H = 28;
    const BOT = 42;
    const panelW = Math.min(Math.max(300, this.leftZoneWidth), 440);
    const innerW = panelW;
    const panelH = PAD + HEADER_H + 3 * ROW_H;
    const sx = this.leftZoneX;
    const sy = height - panelH - BOT;

    const back = this.add.graphics().setDepth(48);
    back.fillStyle(0x080808, 0.82);
    back.fillRect(sx, sy, panelW, panelH);

    const headerY = sy + PAD + HEADER_H / 2;
    this.voteCountdownText = this.add.text(sx + 8, headerY, 'TEMPS RESTANT: —', {
      fontSize: '14px',
      fontFamily: BO2.fontUi,
      color: BO2.white,
      letterSpacing: 1
    }).setOrigin(0, 0.5).setDepth(50);

    let rowY = sy + PAD + HEADER_H;
    this._drawBo2MapVoteRow(VOTE_MAP_DEFS[0], {
      rowLabel: 'NEXT', x: sx, y: rowY, w: innerW, h: ROW_H, showDivider: true
    });
    rowY += ROW_H;
    this._drawBo2MapVoteRow(VOTE_MAP_DEFS[1], {
      rowLabel: 'PREV', x: sx, y: rowY, w: innerW, h: ROW_H, showDivider: true
    });
    rowY += ROW_H;
    this._drawBo2RandomVoteRow({
      x: sx, y: rowY, w: innerW, h: ROW_H, showDivider: false
    });

    this.updateMapVoteCounts(this.lobbyState.voteCounts || {});
    this.refreshMapBlockSelection();
  }

  /**
   * Ligne carte : aperçu en fond (ligne entière), carré noir + nombre de votes + NEXT/PREV, nom + tag alignés à droite.
   */
  _drawBo2MapVoteRow(def, { rowLabel, x, y, w, h, showDivider }) {
    const SQ = 30;
    const depth = 50;
    const thumbKey = `map_thumb_${def.id === 'dust_strike' ? 'dust' : def.id}`;

    let rowImage = null;
    if (this.textures.exists(thumbKey)) {
      rowImage = this.add.image(x + w / 2, y + h / 2, thumbKey).setDepth(depth - 1);
      const scale = Math.max(w / rowImage.width, h / rowImage.height);
      rowImage.setScale(scale);
      rowImage.setAlpha(0.42);
    }

    const g = this.add.graphics().setDepth(depth);
    g.fillStyle(0x000000, 0.52);
    g.fillRect(x, y, w, h);

    const boxLeft = x + 10;
    const ny = y + h / 2;
    const numG = this.add.graphics().setDepth(depth + 1);
    numG.fillStyle(0x000000, 1);
    numG.fillRect(boxLeft, ny - SQ / 2, SQ, SQ);

    const voteText = this.add.text(boxLeft + SQ / 2, ny, '0', {
      fontSize: '16px',
      fontFamily: BO2.fontTitle,
      color: BO2.white
    }).setOrigin(0.5, 0.5).setDepth(depth + 2);

    this.add.text(boxLeft + SQ + 10, ny, rowLabel, {
      fontSize: '15px',
      fontFamily: BO2.fontTitle,
      color: BO2.white,
      fontStyle: 'bold'
    }).setOrigin(0, 0.5).setDepth(depth + 2);

    const nameText = this.add.text(x + w - 10, y + h / 2 - 9, def.name, {
      fontSize: '17px',
      fontFamily: BO2.fontTitle,
      color: BO2.white,
      fontStyle: 'bold'
    }).setOrigin(1, 0.5).setDepth(depth + 2);

    const tagText = this.add.text(x + w - 10, y + h / 2 + 11, def.tag.toUpperCase(), {
      fontSize: '10px',
      fontFamily: BO2.fontUi,
      color: '#c8c8c8',
      letterSpacing: 0.5
    }).setOrigin(1, 0.5).setDepth(depth + 2);

    if (showDivider) {
      const div = this.add.graphics().setDepth(depth + 3);
      div.lineStyle(1, 0x000000, 1);
      div.lineBetween(x, y + h, x + w, y + h);
    }

    const leadingBorder = this.add.graphics().setDepth(depth + 2);

    const hitZone = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0)
      .setInteractive({ useHandCursor: true })
      .setDepth(depth + 4);
    hitZone.on('pointerdown', () => {
      if (this.socket?.connected) {
        this.socket.emit('vote_map', { mapId: def.id });
        this.myDisplayVote = def.id;
        this.refreshMapBlockSelection();
      }
    });

    this.mapBlocks.push({
      mapId: def.id,
      bg: g,
      rowImage,
      nameText,
      tagText,
      voteText,
      barFill: null,
      barMaxW: 0,
      accentColor: 0xffffff,
      accentHex: '#ffffff',
      badgeBg: null,
      leadingBorder,
      x,
      y,
      w,
      h,
      isRandom: false
    });
  }

  /** Ligne aléatoire : fond terne type BO2, gauche votes + RANDOM, droite CLASSIFIED. */
  _drawBo2RandomVoteRow({ x, y, w, h, showDivider }) {
    const SQ = 30;
    const depth = 50;

    const g = this.add.graphics().setDepth(depth);
    g.fillGradientStyle(0x1a1512, 0x1a1512, 0x2a2218, 0x2a2218, 1, 1, 1, 1);
    g.fillRect(x, y, w, h);
    g.fillStyle(0x000000, 0.25);
    g.fillRect(x, y, w, h);

    const boxLeft = x + 10;
    const ny = y + h / 2;
    const numG = this.add.graphics().setDepth(depth + 1);
    numG.fillStyle(0x000000, 1);
    numG.fillRect(boxLeft, ny - SQ / 2, SQ, SQ);

    const voteText = this.add.text(boxLeft + SQ / 2, ny, '0', {
      fontSize: '16px',
      fontFamily: BO2.fontTitle,
      color: BO2.white
    }).setOrigin(0.5, 0.5).setDepth(depth + 2);

    this.add.text(boxLeft + SQ + 10, ny, 'RANDOM', {
      fontSize: '15px',
      fontFamily: BO2.fontTitle,
      color: BO2.white,
      fontStyle: 'bold'
    }).setOrigin(0, 0.5).setDepth(depth + 2);

    const nameText = this.add.text(x + w - 10, y + h / 2 - 9, 'MAP CLASSIFIED', {
      fontSize: '17px',
      fontFamily: BO2.fontTitle,
      color: BO2.white,
      fontStyle: 'bold'
    }).setOrigin(1, 0.5).setDepth(depth + 2);

    const tagText = this.add.text(x + w - 10, y + h / 2 + 11, 'MODE CLASSIFIED', {
      fontSize: '10px',
      fontFamily: BO2.fontUi,
      color: '#c8c8c8',
      letterSpacing: 0.5
    }).setOrigin(1, 0.5).setDepth(depth + 2);

    if (showDivider) {
      const div = this.add.graphics().setDepth(depth + 3);
      div.lineStyle(1, 0x000000, 1);
      div.lineBetween(x, y + h, x + w, y + h);
    }

    const leadingBorder = this.add.graphics().setDepth(depth + 2);

    const hitZone = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0)
      .setInteractive({ useHandCursor: true })
      .setDepth(depth + 4);
    hitZone.on('pointerdown', () => {
      if (this.socket?.connected) {
        this.socket.emit('vote_map', { mapId: 'random' });
        this.myDisplayVote = 'random';
        this.refreshMapBlockSelection();
      }
    });

    this.mapBlocks.push({
      mapId: 'random',
      bg: g,
      rowImage: null,
      nameText,
      tagText,
      voteText,
      barFill: null,
      barMaxW: 0,
      accentColor: 0xffffff,
      accentHex: '#ffffff',
      badgeBg: null,
      leadingBorder,
      x,
      y,
      w,
      h,
      isRandom: true
    });
  }

  updateMapVoteCounts(voteCounts) {
    const counts = voteCounts || {};
    const total = Math.max(1, Object.values(counts).reduce((s, v) => s + (v || 0), 0));
    this.mapBlocks.forEach(block => {
      const n = counts[block.mapId] ?? 0;
      block.voteText.setText(String(n));
      // Mise à jour barre de progression
      if (block.barFill && block.barMaxW > 0) {
        const filled = Math.max(3, Math.floor((n / total) * block.barMaxW));
        block.barFill.setSize(filled, 5);
      }
      // Badge fond : s'éclaircit avec les votes
      if (block.badgeBg && n > 0) {
        block.badgeBg.setFillStyle(block.accentColor, Math.min(0.4, 0.1 + n * 0.06));
      }
    });
    this.refreshMapBlockSelection();
  }

  refreshMapBlockSelection() {
    const voteCounts = this.lobbyState?.voteCounts || {};
    let maxVotes = 0;
    let leadingId = null;
    for (const block of this.mapBlocks) {
      const n = voteCounts[block.mapId] ?? 0;
      if (n > maxVotes) { maxVotes = n; leadingId = block.mapId; }
    }

    this.mapBlocks.forEach(block => {
      const isChosen  = block.mapId === this.chosenMapId;
      const isLeading = block.mapId === leadingId && maxVotes > 0;
      const isMyVote  = block.mapId === this.myDisplayVote;

      // Lisibilité type BO2 : blancs / gris, sans orange
      let titleCol = '#a8a8a8';
      let subCol = '#7a7a7a';
      if (isChosen || isLeading) {
        titleCol = '#ffffff';
        subCol = '#d0d0d0';
      } else if (isMyVote) {
        titleCol = '#e8e8e8';
        subCol = '#b0b0b0';
      }
      block.nameText.setColor(titleCol);
      if (block.tagText) block.tagText.setColor(subCol);

      if (block.bg) block.bg.setAlpha(isLeading ? 0.38 : 0.52);
      if (block.rowImage) block.rowImage.setAlpha(isLeading ? 0.52 : 0.38);

      if (block.leadingBorder) {
        block.leadingBorder.clear();
        if (isLeading) {
          block.leadingBorder.lineStyle(1, 0xffffff, 0.35);
          block.leadingBorder.strokeRect(block.x + 0.5, block.y + 0.5, block.w - 1, block.h - 1);
        }
      }
    });
  }

  showCountdown(n) {
    if (!this.countdownText) {
      this.countdownText = this.add.text(this.cameras.main.width / 2, this.cameras.main.height / 2, '', {
        fontSize: '120px',
        fontFamily: BO2.fontTitle,
        color: BO2.orange,
        stroke: '#000000',
        strokeThickness: 8
      }).setOrigin(0.5).setDepth(200);
      applyShadow(this.countdownText);
    }
    if (n > 0) {
      this.countdownText.setText(String(n)).setAlpha(1);
      this.tweens.add({ targets: this.countdownText, alpha: 0.3, duration: 900, ease: 'Power2' });
    } else {
      this.countdownText.setVisible(false);
    }
  }

  onMapChosen(data) {
    this.chosenMapId = data?.mapId || null;
    const voteCounts = data?.voteCounts || {};
    this.updateMapVoteCounts(voteCounts);
  }

  /**
   * Affiche le code partie + QR vers /mobile?r=CODE (reçu via state_update).
   */
  syncLobbyRoomJoin(roomCode, width, height) {
    if (!roomCode || !this.lobbyRoomCodeText) return;
    this.lobbyRoomCodeText.setText(`CODE  ${roomCode}`);
    if (roomCode === this._lastLobbyQrRoom) return;
    this._lastLobbyQrRoom = roomCode;

    const qrDisplay = this._lobbyQrDisplaySize ?? 168;
    const qrCenterY = this._lobbyQrCenterY ?? height - 36 - (168 + 28) / 2;
    const mobileUrl = getMobileJoinUrlWithRoom(roomCode);
    const qrKey = `lobby_mobile_qr_${roomCode}`;

    if (this.lobbyQrPlaceholder) {
      this.lobbyQrPlaceholder.destroy();
      this.lobbyQrPlaceholder = null;
    }
    if (this.lobbyQrImage) {
      try {
        this.lobbyQrImage.destroy();
      } catch { /* */ }
      this.lobbyQrImage = null;
    }

    QRCode.toDataURL(mobileUrl, {
      width: 256,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: { dark: '#0a0a12', light: '#ffffff' }
    })
      .then((dataUrl) => {
        const img = new Image();
        img.onload = () => {
          try {
            if (!this.textures || !this.add) return;
            if (this.textures.exists(qrKey)) this.textures.remove(qrKey);
            this.textures.addImage(qrKey, img);
            this.lobbyQrImage = this.add
              .image(width / 2, qrCenterY, qrKey)
              .setDepth(10)
              .setDisplaySize(qrDisplay, qrDisplay);
          } catch {
            /* scène détruite */
          }
        };
        img.onerror = () => {};
        img.src = dataUrl;
      })
      .catch(() => {});
  }

  drawMobileUrl(width, height) {
    /* Cadre QR en bas d’écran ; code + QR fournis après le premier state_update serveur. */
    const bottomMargin = 36;
    const qrDisplay = 168;
    const cardPad = 14;
    const cardW = qrDisplay + cardPad * 2;
    const cardH = qrDisplay + cardPad * 2;
    const cardCenterY = height - bottomMargin - cardH / 2;
    const qrCenterY = cardCenterY;
    const cardTop = cardCenterY - cardH / 2;
    const gapHintAboveCard = 14;
    const hintY = cardTop - gapHintAboveCard;
    const codeY = hintY - 22;
    const titleY = codeY - 30;

    this._lobbyQrDisplaySize = qrDisplay;
    this._lobbyQrCenterY = qrCenterY;
    this._lastLobbyQrRoom = null;

    const title = this.add.text(width / 2, titleY, 'REJOINDRE LA PARTIE', {
      fontSize: '19px',
      fontFamily: BO2.fontUi,
      color: BO2.orange
    }).setOrigin(0.5, 1).setDepth(11);
    applyShadow(title);

    this.lobbyRoomCodeText = this.add.text(width / 2, codeY, 'CODE  ···', {
      fontSize: '22px',
      fontFamily: BO2.fontUi,
      color: BO2.white,
      letterSpacing: 6
    }).setOrigin(0.5, 1).setDepth(11);
    applyShadow(this.lobbyRoomCodeText);

    const hint = this.add.text(width / 2, hintY, 'Scannez le QR ou ouvrez la manette et saisissez le code.', {
      fontSize: '12px',
      fontFamily: BO2.fontUi,
      color: BO2.gray,
      align: 'center',
      wordWrap: { width: Math.min(480, width - 100) }
    }).setOrigin(0.5, 1).setDepth(11);
    applyShadow(hint);

    const cardX = width / 2 - cardW / 2;
    const cardY = cardTop;
    const cardGfx = this.add.graphics().setDepth(9);
    cardGfx.fillStyle(0x06060c, 0.92);
    cardGfx.fillRoundedRect(cardX, cardY, cardW, cardH, 14);
    cardGfx.lineStyle(2, BO2.orangeHex, 0.55);
    cardGfx.strokeRoundedRect(cardX, cardY, cardW, cardH, 14);

    this.lobbyQrPlaceholder = this.add.text(width / 2, qrCenterY, 'QR…', {
      fontSize: '14px',
      fontFamily: BO2.fontUi,
      color: BO2.gray
    }).setOrigin(0.5, 0.5).setDepth(10);

    if (this.lobbyState?.roomCode) {
      this.syncLobbyRoomJoin(this.lobbyState.roomCode, width, height);
    }
  }

  startGame() {
    if (!this.socket) return;
    // Gating UI (le serveur vérifie aussi)
    const state = this.lobbyState || {};
    const players = state.players || [];
    const hostId = state.hostId || null;
    const requiredPlayers = players.filter(p => p && p.id !== hostId);
    const required = requiredPlayers.length;
    const ready = requiredPlayers.filter(p => p && p.isReady).length;
    const canStart = state.roundState === 'LOBBY' && players.length >= 2 && ready >= required;
    if (!canStart) {
      this.showStartDenied(`JOUEURS PRÊTS: ${ready}/${required} — IMPOSSIBLE DE LANCER`);
      return;
    }
    this.socket.emit('start_game');
  }

  openLeaderboard(width, height) {
    if (this.leaderboardOverlay) return;

    const pad = (v, n) => String(v).padStart(n).slice(0, n);
    const padR = (v, n) => String(v).padEnd(n).slice(0, n);

    const panelW = Math.min(900, width - 80);
    const panelH = Math.min(700, height - 80);
    const panelX = width / 2;
    const panelY = height / 2;

    const overlay = this.add.rectangle(panelX, panelY, width + 100, height + 100, 0x000000, 0.75)
      .setInteractive({ useHandCursor: false })
      .setDepth(100);

    const panel = this.add.rectangle(panelX, panelY, panelW, panelH, 0x0d0d14, 0.98)
      .setStrokeStyle(3, BO2.orangeHex)
      .setDepth(101);

    const title = this.add.text(panelX, panelY - panelH / 2 + 28, 'CLASSEMENT', {
      fontSize: '26px',
      fontFamily: BO2.fontTitle,
      color: BO2.orange
    }).setOrigin(0.5).setDepth(102);
    applyShadow(title);

    const header = this.add.text(panelX - panelW / 2 + 24, panelY - panelH / 2 + 62,
      'RANG  NOM              K    D    K/D    V    L   PLANT DEFUSE  WIN%', {
      fontSize: '13px',
      fontFamily: BO2.fontUi,
      color: BO2.gray
    }).setOrigin(0, 0).setDepth(102);
    applyShadow(header);

    const loadingText = this.add.text(panelX, panelY, 'CHARGEMENT...', {
      fontSize: '16px',
      fontFamily: BO2.fontUi,
      color: BO2.gray
    }).setOrigin(0.5).setDepth(102);
    applyShadow(loadingText);

    const closeBtn = this.add.rectangle(panelX, panelY + panelH / 2 - 36, 140, 36, BO2.orangeHex, 0.95)
      .setStrokeStyle(2, 0xbbbbbb)
      .setInteractive({ useHandCursor: true })
      .setDepth(102);
    const closeText = this.add.text(panelX, panelY + panelH / 2 - 36, 'FERMER', {
      fontSize: '18px',
      fontFamily: BO2.fontUi,
      color: '#000000'
    }).setOrigin(0.5).setDepth(103);
    applyShadow(closeText);

    const lineHeight = 22;
    const tableTop = panelY - panelH / 2 + 88;
    const tableLeft = panelX - panelW / 2 + 24;
    const maxRows = 18;

    const closePanel = () => {
      if (this.leaderboardOverlay) {
        this.leaderboardOverlay.destroy();
        this.leaderboardOverlay = null;
      }
    };

    closeBtn.on('pointerover', () => closeBtn.setAlpha(1));
    closeBtn.on('pointerout', () => closeBtn.setAlpha(0.9));
    closeBtn.on('pointerdown', closePanel);
    overlay.on('pointerdown', closePanel);

    this.leaderboardOverlay = this.add.container(0, 0, [overlay, panel, title, header, loadingText, closeBtn, closeText]);
    this.leaderboardOverlay.setDepth(100);

    this.socket.emit('get_leaderboard', { limit: 50, orderBy: 'kills' }, (res) => {
      if (!this.leaderboardOverlay || !loadingText.scene) return;
      loadingText.destroy();

      const list = (res && res.leaderboard) ? res.leaderboard : [];
      const rowsContainer = this.add.container(tableLeft, tableTop).setDepth(102);
      this.leaderboardOverlay.add(rowsContainer);

      if (list.length === 0) {
        const emptyT = this.add.text(0, 0, 'AUCUNE STATISTIQUE ENREGISTRÉE.', {
          fontSize: '14px',
          fontFamily: BO2.fontUi,
          color: BO2.gray
        });
        applyShadow(emptyT);
        rowsContainer.add(emptyT);
        return;
      }

      for (let i = 0; i < Math.min(list.length, maxRows); i++) {
        const row = list[i];
        const rank = i + 1;
        const name = (row.name || 'Joueur').slice(0, 14);
        const k = row.kills != null ? row.kills : 0;
        const d = row.deaths != null ? row.deaths : 0;
        const kd = row.kd_ratio != null ? row.kd_ratio : (d > 0 ? (k / d).toFixed(2) : k);
        const w = row.wins != null ? row.wins : 0;
        const l = row.losses != null ? row.losses : 0;
        const plant = row.plants != null ? row.plants : 0;
        const defuse = row.defuses != null ? row.defuses : 0;
        const winPct = row.win_rate != null ? row.win_rate : (row.rounds_played > 0 ? ((row.wins || 0) / row.rounds_played * 100).toFixed(1) : '0');

        const line = this.add.text(0, i * lineHeight,
          `${pad(rank, 4)} ${padR(name, 16)} ${pad(k, 4)} ${pad(d, 4)} ${pad(String(kd), 6)} ${pad(w, 4)} ${pad(l, 4)} ${pad(plant, 5)} ${pad(defuse, 6)}  ${winPct}%`,
          {
            fontSize: '13px',
            fontFamily: BO2.fontUi,
            color: i < 3 ? BO2.orange : BO2.white
          }
        ).setOrigin(0, 0);
        applyShadow(line);
        rowsContainer.add(line);
      }
    });
  }
}
