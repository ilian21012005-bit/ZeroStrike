/**
 * LobbyScene - Menu hôte style Call of Duty BO2 (Vue)
 * Joueurs à droite, choix des maps, Lancer la partie. Utilise SocketService pour le contrôleur réseau.
 */
import { getOrCreateDisplaySocket, getServerUrl } from '../services/SocketService.js';

const MAX_PLAYERS = 40;
const MAP_IDS = [
  { id: 'dust_strike', name: 'DUST STRIKE' },
  { id: 'ascension', name: 'ASCENSION' },
  { id: 'urban_strike', name: 'URBAN STRIKE' },
  { id: 'harbor_strike', name: 'HARBOR STRIKE' },
  { id: 'frost_strike', name: 'FROST STRIKE' },
  { id: 'temple_strike', name: 'TEMPLE STRIKE' },
  { id: 'random', name: 'ALÉATOIRE' }
];

const BO2 = {
  text:       '#dddddd',
  white:      '#ffffff',
  gray:       '#aaaaaa',
  orange:     '#FF6600',
  orangeHex:  0xFF6600,
  panelAlpha: 0.7,
  font:       'Teko'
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
    this.countdownText = null;
    this.chosenMapId = null;
    this.settingsOverlay = null;
    this.settingsState = {
      roundsToWin: 3,
      roundDuration: 115,
      buyPhaseDuration: 15,
      bombTimer: 40,
      startingMoney: 800,
      enablePowerUps: true
    };

    const paddingLeft = 50;
    const paddingRight = 50;
    this.leftZoneWidth = width * 0.30;
    this.rightZoneWidth = 350;
    this.leftZoneX = paddingLeft;
    this.rightZoneX = width - paddingRight - this.rightZoneWidth;

    this.connectSocket(width, height);
    this.drawBackground(width, height);
    this.drawVignette(width, height);
    this.drawTitle(width, height);
    this.drawLeftMenu(width, height);
    this.drawPlayerList(width, height);
    this.drawMapVoteBlocks(width, height);
    this.drawMobileUrl(width, height);
    this.setupGameStartListeners();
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
    this.socket.on('map_data', (data) => this.registry.set('mapData', data));
    this.socket.on('state_update', (state) => {
      this.lobbyState = state;
      if (this.playerListTitle) this.updatePlayerList();
      if (this.mapBlocks.length && state.voteCounts) this.updateMapVoteCounts(state.voteCounts);
      if (this.voteCountdownText && state.voteTimeLeft != null) {
        this.voteCountdownText.setText(`TEMPS RESTANT: ${Math.max(0, Math.ceil(state.voteTimeLeft))}`);
      }
      if (this.settingsOverlay && state.roundState !== 'LOBBY') {
        this.closeSettings();
      }
    });
  }

  setupGameStartListeners() {
    this.socket.on('countdown', (n) => this.showCountdown(n));
    this.socket.on('map_chosen', (data) => this.onMapChosen(data));
    this.socket.on('game_starting', () => {
      this.socket.off('countdown');
      this.socket.off('map_chosen');
      this.socket.off('game_starting');
      this.scene.start('GameScene');
    });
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

    // 1) Vidéo préchargée (BootScene)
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
        vid.destroy();
        this.fallbackLobbyBackground(width, height);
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

    // 2) Vidéo via loadURL (si préload a échoué)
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
        vid.destroy();
        this.fallbackLobbyBackground(width, height);
      });
      vid.loadURL(videoUrl, true);
      return;
    }

    this.fallbackLobbyBackground(width, height);
  }

  fallbackLobbyBackground(width, height) {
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
      fontFamily: BO2.font,
      color: BO2.white
    }).setOrigin(0, 0).setDepth(10);
    applyShadow(t1);
    const t2 = this.add.text(x + t1.width, y, ' / ', {
      fontSize: '52px',
      fontFamily: BO2.font,
      color: BO2.white
    }).setOrigin(0, 0).setDepth(10);
    applyShadow(t2);
    const t3 = this.add.text(x + t1.width + t2.width, y, 'Game', {
      fontSize: '52px',
      fontFamily: BO2.font,
      color: BO2.orange
    }).setOrigin(0, 0).setDepth(10);
    applyShadow(t3);
  }

  drawLeftMenu(width, height) {
    const leftX = this.leftZoneX;
    const gap = 12;
    const triSize = 8;
    let y = 140;

    const items = [
      { key: 'start', label: 'LANCER LA PARTIE', action: () => this.startGame() },
      { key: 'params', label: 'PARAMÈTRES', action: () => this.openSettings(width, height) },
      { key: 'leaderboard', label: 'CLASSEMENT', action: () => this.openLeaderboard(width, height) }
    ];

    items.forEach((item) => {
      const tri = this.add.graphics().setDepth(11);
      tri.fillStyle(BO2.orangeHex, 1);
      tri.fillTriangle(0, -4, triSize, -4, triSize / 2, 4);
      tri.setPosition(leftX, y).setVisible(false);
      const text = this.add.text(leftX + triSize + gap, y, item.label, {
        fontSize: '32px',
        fontFamily: BO2.font,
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
      y += 48;
    });
  }

  openSettings(width, height) {
    if (this.settingsOverlay || !this.socket) return;
    const w = this.leftZoneWidth + 260;
    const h = 320;
    const x = this.leftZoneX + w / 2;
    const y = height / 2;

    const container = this.add.container(x, y).setDepth(80);
    const bg = this.add.rectangle(0, 0, w, h, 0x000000, 0.9);
    bg.setStrokeStyle(2, BO2.orangeHex, 1);
    container.add(bg);

    const title = this.add.text(0, -h / 2 + 20, 'PARAMÈTRES DE PARTIE', {
      fontSize: '24px',
      fontFamily: BO2.font,
      color: BO2.white
    }).setOrigin(0.5, 0.5);
    applyShadow(title);
    container.add(title);

    const labelConfig = { fontSize: '16px', fontFamily: BO2.font, color: BO2.text };
    const inputBgColor = 0x111111;
    const startY = -h / 2 + 60;
    const lineH = 42;

    const fields = [
      { key: 'roundsToWin', label: 'Manches pour gagner (BO)', min: 1, max: 15 },
      { key: 'roundDuration', label: 'Durée manche (s)', min: 30, max: 300 },
      { key: 'buyPhaseDuration', label: 'Durée achat (s)', min: 0, max: 60 },
      { key: 'bombTimer', label: 'Timer bombe (s)', min: 10, max: 90 },
      { key: 'startingMoney', label: 'Argent départ', min: 0, max: 16000 }
    ];

    const inputRefs = {};

    fields.forEach((f, idx) => {
      const fy = startY + idx * lineH;
      const label = this.add.text(-w / 2 + 16, fy, f.label, labelConfig).setOrigin(0, 0.5);
      applyShadow(label);
      container.add(label);

      const boxW = 80;
      const box = this.add.rectangle(w / 2 - boxW / 2 - 16, fy, boxW, 26, inputBgColor, 1)
        .setOrigin(0.5, 0.5);
      box.setStrokeStyle(1, 0xffffff, 0.2);
      container.add(box);

      const value = this.settingsState[f.key];
      const text = this.add.text(box.x, box.y, String(value), {
        fontSize: '16px',
        fontFamily: BO2.font,
        color: BO2.white
      }).setOrigin(0.5, 0.5);
      applyShadow(text);
      container.add(text);

      box.setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => {
        const current = this.settingsState[f.key];
        const entered = prompt(`${f.label}`, String(current));
        if (entered == null) return;
        const num = Number(entered);
        if (!Number.isFinite(num)) return;
        const clamped = Math.max(f.min, Math.min(f.max, Math.floor(num)));
        this.settingsState[f.key] = clamped;
        text.setText(String(clamped));
      });

      inputRefs[f.key] = { box, text };
    });

    // Checkbox power-ups
    const powerY = startY + fields.length * lineH;
    const cbSize = 18;
    const cb = this.add.rectangle(-w / 2 + 24, powerY, cbSize, cbSize, 0x111111, 1).setOrigin(0, 0.5);
    cb.setStrokeStyle(1, 0xffffff, 0.3);
    container.add(cb);
    const cbMark = this.add.text(cb.x + cbSize / 2, powerY, '✓', {
      fontSize: '16px',
      fontFamily: BO2.font,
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
      cbMark.setVisible(this.settingsState.enablePowerUps);
    });

    // Boutons en bas : ANNULER / APPLIQUER
    const btnY = h / 2 - 32;
    const makeButton = (label, offsetX, onClick) => {
      const bw = 120;
      const bh = 32;
      const btnBg = this.add.rectangle(offsetX, btnY, bw, bh, 0x111111, 1).setOrigin(0.5, 0.5);
      btnBg.setStrokeStyle(2, BO2.orangeHex, 0.8);
      const btnText = this.add.text(offsetX, btnY, label, {
        fontSize: '18px',
        fontFamily: BO2.font,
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
      // Envoie des settings au serveur
      this.socket.emit('update_settings', this.settingsState);
      this.closeSettings();
    });

    this.settingsOverlay = container;
  }

  closeSettings() {
    if (!this.settingsOverlay) return;
    this.settingsOverlay.destroy(true);
    this.settingsOverlay = null;
  }

  drawPlayerList(width, height) {
    const listX = this.rightZoneX;
    const listY = 100;
    const listW = 350;
    const listH = height - 220;
    const rowHeight = 30;
    const emptyRowCount = 6;

    this.playerListTitle = this.add.text(listX, listY, '0 Joueurs (40 Max)', {
      fontSize: '22px',
      fontFamily: BO2.font,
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
    this.playerListEmptyRows = emptyRowCount;
  }

  updatePlayerList() {
    const state = this.lobbyState;
    const players = state.players || [];
    this.playerListTitle.setText(`${players.length} Joueurs (40 Max)`);

    this.playerListContainer.removeAll(true);
    this.playerListLines = [];
    const listW = this.playerListWidth;
    const rowHeight = this.playerListRowHeight;
    const rowCount = Math.max(players.length, this.playerListEmptyRows);

    for (let i = 0; i < rowCount; i++) {
      const y = i * rowHeight;
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.5);
      g.fillRect(0, y, listW, rowHeight);
      g.lineStyle(1, 0xffffff, 0.1);
      g.lineBetween(0, y + rowHeight, listW, y + rowHeight);
      this.playerListContainer.add(g);

      const hit = this.add.rectangle(listW / 2, y + rowHeight / 2, listW, rowHeight, 0x000000, 0)
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => g.setAlpha(0.85));
      hit.on('pointerout', () => g.setAlpha(1));
      this.playerListContainer.add(hit);

      const p = players[i];
      if (p) {
        const isHost = state.hostId ? p.id === state.hostId : i === 0;
        const nameColor = isHost ? BO2.orange : BO2.white;
        const label = (p.team === 'ATT' ? 'ATT' : (p.team === 'DEF' ? 'DEF' : ''));
        const name = (p.name || 'Joueur').toUpperCase();
        const leftText = label ? `[${label}] ` : '';
        const score = (p.score != null ? p.score : (p.ping != null ? p.ping : 0)).toString();

        const leftPart = this.add.text(8, y + rowHeight / 2, leftText, {
          fontSize: '16px',
          fontFamily: BO2.font,
          color: BO2.gray
        }).setOrigin(0, 0.5);
        applyShadow(leftPart);
        const namePart = this.add.text(8 + leftPart.width, y + rowHeight / 2, name, {
          fontSize: '16px',
          fontFamily: BO2.font,
          color: nameColor
        }).setOrigin(0, 0.5);
        applyShadow(namePart);
        const scorePart = this.add.text(listW - 8, y + rowHeight / 2, score, {
          fontSize: '16px',
          fontFamily: BO2.font,
          color: BO2.gray
        }).setOrigin(1, 0.5);
        applyShadow(scorePart);

        this.playerListContainer.add([leftPart, namePart, scorePart]);
      }
    }
  }

  drawMapVoteBlocks(width, height) {
    const leftX = this.leftZoneX;
    const barW = this.leftZoneWidth;
    const barH = 60;
    const gap = 6;
    const containerTop = height - 280;
    const containerH = MAP_IDS.length * barH + gap * (MAP_IDS.length - 1) + 52;

    this.add.rectangle(
      leftX + barW / 2,
      containerTop + containerH / 2,
      barW,
      containerH,
      0x000000,
      0.6
    ).setOrigin(0.5).setDepth(49);

    this.voteCountdownText = this.add.text(leftX, containerTop + 12, 'TEMPS RESTANT: 30', {
      fontSize: '20px',
      fontFamily: BO2.font,
      color: BO2.white
    }).setOrigin(0, 0).setDepth(50);
    applyShadow(this.voteCountdownText);

    const startY = containerTop + 44;

    MAP_IDS.forEach((map, i) => {
      const y = startY + i * (barH + gap);

      const g = this.add.graphics().setDepth(50);
      g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.9, 0.2, 0.9, 0.2);
      g.fillRect(leftX, y, barW, barH);
      const barOrange = this.add.rectangle(leftX, y, 5, barH, BO2.orangeHex, 1)
        .setOrigin(0, 0)
        .setDepth(50);
      const nameText = this.add.text(leftX + 18, y + barH / 2, map.name, {
        fontSize: '20px',
        fontFamily: BO2.font,
        color: BO2.text
      }).setOrigin(0, 0.5).setDepth(51);
      applyShadow(nameText);
      const voteText = this.add.text(leftX + barW - 14, y + barH / 2, '0', {
        fontSize: '18px',
        fontFamily: BO2.font,
        color: BO2.text
      }).setOrigin(1, 0.5).setDepth(51);
      applyShadow(voteText);

      this.mapBlocks.push({
        mapId: map.id,
        bg: g,
        barOrange,
        nameText,
        voteText
      });
    });

    const voteCounts = this.lobbyState.voteCounts || {};
    this.updateMapVoteCounts(voteCounts);
    this.refreshMapBlockSelection();
  }

  updateMapVoteCounts(voteCounts) {
    this.mapBlocks.forEach(block => {
      const n = voteCounts[block.mapId] != null ? voteCounts[block.mapId] : 0;
      block.voteText.setText(String(n));
    });
    this.refreshMapBlockSelection();
  }

  refreshMapBlockSelection() {
    this.mapBlocks.forEach(block => {
      const isChosen = block.mapId === this.chosenMapId;
      block.nameText.setColor(isChosen ? BO2.orange : BO2.text);
    });
  }

  showCountdown(n) {
    if (!this.countdownText) {
      this.countdownText = this.add.text(this.cameras.main.width / 2, this.cameras.main.height / 2, '', {
        fontSize: '120px',
        fontFamily: BO2.font,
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

  drawMobileUrl(width, height) {
    const serverUrl = getServerUrl();
    const mobileUrl = `${serverUrl}/mobile`;
    const mobileT = this.add.text(width / 2, height - 48, 'CONNECTEZ-VOUS: ' + mobileUrl, {
      fontSize: '14px',
      fontFamily: BO2.font,
      color: BO2.gray
    }).setOrigin(0.5).setDepth(10);
    applyShadow(mobileT);
  }

  startGame() {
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
      fontFamily: BO2.font,
      color: BO2.orange
    }).setOrigin(0.5).setDepth(102);
    applyShadow(title);

    const header = this.add.text(panelX - panelW / 2 + 24, panelY - panelH / 2 + 62,
      'RANG  NOM              K    D    K/D    V    L   PLANT DEFUSE  WIN%', {
      fontSize: '13px',
      fontFamily: BO2.font,
      color: BO2.gray
    }).setOrigin(0, 0).setDepth(102);
    applyShadow(header);

    const loadingText = this.add.text(panelX, panelY, 'CHARGEMENT...', {
      fontSize: '16px',
      fontFamily: BO2.font,
      color: BO2.gray
    }).setOrigin(0.5).setDepth(102);
    applyShadow(loadingText);

    const closeBtn = this.add.rectangle(panelX, panelY + panelH / 2 - 36, 140, 36, BO2.orangeHex, 0.9)
      .setStrokeStyle(2, 0xffaa44)
      .setInteractive({ useHandCursor: true })
      .setDepth(102);
    const closeText = this.add.text(panelX, panelY + panelH / 2 - 36, 'FERMER', {
      fontSize: '18px',
      fontFamily: BO2.font,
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
          fontFamily: BO2.font,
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
            fontFamily: BO2.font,
            color: i < 3 ? BO2.orange : BO2.white
          }
        ).setOrigin(0, 0);
        applyShadow(line);
        rowsContainer.add(line);
      }
    });
  }
}
