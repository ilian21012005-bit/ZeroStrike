/**
 * Contrôleur : écran de jeu (joysticks, boutons d'action, HUD, shop, bouton contextuel)
 * Reçoit game_phase, ui_update, context_update et envoie input_move, input_aim, input_action, shop_buy
 */
import nipplejs from 'nipplejs';
import { getCommentBarInCombat } from '../../utils/mobilePreferences.js';
import { setupDisconnectOverlay } from './connectionUi.js';

const SHOP_WEAPONS = [
  { id: 'PISTOL', name: 'Pistolet', price: 0 },
  { id: 'SMG', name: 'SMG', price: 1500 },
  { id: 'RIFLE', name: 'Fusil', price: 2900 },
  { id: 'SNIPER', name: 'Sniper', price: 4500 },
  { id: 'SHOTGUN', name: 'Shotgun', price: 2000 }
];

/** Roster des héros (Battlefront-style) */
const HEROES_ROSTER = [
  { id: 'gojo', name: 'Satoru Gojo', cost: 2500, color: '#4FC3F7' },
  { id: 'sukuna', name: 'Sukuna', cost: 2600, color: '#F06292' },
  { id: 'megumi', name: 'Megumi Fushiguro', cost: 2100, color: '#5C6BC0' },
  { id: 'mahito', name: 'Mahito', cost: 2300, color: '#8D6E63' },
  { id: 'jogo', name: 'Jogo', cost: 2300, color: '#FF9800' },
  { id: 'hakari', name: 'Hakari', cost: 2400, color: '#FDD835' },
  { id: 'higuruma', name: 'Higuruma', cost: 2200, color: '#795548' },
  { id: 'yuta', name: 'Yuta Okkotsu', cost: 2500, color: '#9E9E9E' },
  { id: 'tanjiro', name: 'Tanjiro', cost: 2000, color: '#FF6F00' },
  { id: 'zoro', name: 'Roronoa Zoro', cost: 2100, color: '#4CAF50' },
  { id: 'ichigo', name: 'Ichigo Kurosaki', cost: 2300, color: '#9C27B0' },
  { id: 'toji', name: 'Toji Fushiguro', cost: 2300, color: '#A5D6A7' },
  { id: 'jotaro', name: 'Jotaro', cost: 2400, color: '#90CAF9' },
  { id: 'dio', name: 'Dio', cost: 2600, color: '#FFEE58' },
  { id: 'naruto', name: 'Naruto', cost: 2200, color: '#FFB74D' },
  { id: 'itachi', name: 'Itachi', cost: 2500, color: '#CE93D8' },
  { id: 'goku', name: 'Goku', cost: 2800, color: '#FF8A65' },
  { id: 'killua', name: 'Killua', cost: 2400, color: '#81D4FA' },
  { id: 'luffy', name: 'Luffy', cost: 2300, color: '#FFAB91' }
];

const healthEl = document.getElementById('health');
const ammoEl = document.getElementById('ammo');
const ammoReserveEl = document.getElementById('ammo-reserve');
const moneyEl = document.getElementById('money');
const statusEl = document.getElementById('status');
const powerupToastEl = document.getElementById('powerup-toast');
const shopOverlay = document.getElementById('shop-overlay');
const shopMoneyEl = document.getElementById('shop-money');
const shopWeaponsEl = document.getElementById('shop-weapons');
const actionBtn = document.getElementById('action-btn');
const heroRosterEl = document.getElementById('hero-roster');
const heroGridEl = document.getElementById('hero-grid');
const heroPowerBtn  = document.getElementById('hero-power-btn');
const heroPowerBBtn = document.getElementById('hero-power-b-btn');

let leftStick = null;
let rightStick = null;
let currentContext = { canPlant: false, canDefuse: false, needReload: false };
let currentMoney = 800;
let powerupToastTimer = null;
let currentWeapon = 'PISTOL';
let currentKillstreak = 0;
let streakAvailable = { BOMBARDMENT: false, DOGS: false, DRONE: false };
let contextPollInterval = null;
let lockedHeroes = {};

const KILLSTREAK_BOMBARDMENT = 5;
const KILLSTREAK_DOGS = 7;
const KILLSTREAK_DRONE = 10;

const killstreakDisplayEl = document.getElementById('killstreak-display');
const streakBombardmentBtn = document.getElementById('streak-bombardment');
const streakDogsBtn = document.getElementById('streak-dogs');
const streakDroneBtn = document.getElementById('streak-drone');
const bombardmentZonesEl = document.getElementById('bombardment-zones');
const mobileLobbyEl = document.getElementById('mobile-lobby');
const mobileLobbySettingsEl = document.getElementById('mobile-lobby-settings');
const mobileLobbyPlayerCountEl = document.getElementById('mobile-lobby-player-count');
const mobileQuitBtn = document.getElementById('mobile-quit-btn');
const hudHealthBarEl = document.getElementById('hud-health-bar');

// Cartes de vote de map hardcodées dans le HTML
const mapCardDust      = document.querySelector('.map-card.map-dust');
const mapCardAscension = document.querySelector('.map-card.map-ascension');
const mapCardRandom    = document.querySelector('.map-card.map-random');
const voteCountDust      = document.getElementById('vote-count-dust');
const voteCountAscension = document.getElementById('vote-count-ascension');
const voteCountRandom    = document.getElementById('vote-count-random');

let isHost = false;
let currentRoundState = 'LOBBY';
let myHeroId = null;
let myMapVote = null; // mapId pour lequel ce joueur a voté

// Héros avec pouvoir B défini
const HEROES_WITH_B_POWER = new Set(['gojo', 'jotaro', 'itachi', 'goku', 'killua', 'luffy', 'naruto', 'dio', 'sukuna', 'toji', 'megumi', 'mahito', 'jogo', 'hakari', 'higuruma', 'yuta', 'tanjiro', 'zoro', 'ichigo']);

const POWERUP_LABELS = {
  heal:      '❤️ +40 HP',
  speed:     '⚡ SPEED x1.5',
  damage:    '🔥 DAMAGE x1.5',
  shield:    '🛡️ SHIELD +50',
  multishot: '🔫 MULTISHOT',
  ricochet:  '💥 RICOCHET',
  ghost:     '👻 GHOST',
  magnet:    '🧲 MAGNET'
};

function showPowerupToast(type) {
  if (!powerupToastEl) return;
  if (powerupToastTimer) clearTimeout(powerupToastTimer);
  const label = POWERUP_LABELS[type] || `✨ ${type.toUpperCase()}`;
  powerupToastEl.textContent = label;
  powerupToastEl.dataset.type = type;
  powerupToastEl.classList.remove('hidden');
  if (navigator.vibrate) navigator.vibrate([30, 20, 30]);
  powerupToastTimer = setTimeout(() => {
    powerupToastEl.classList.add('hidden');
    powerupToastTimer = null;
  }, 2500);
}

function updateUI(data) {
  if (data.health !== undefined && healthEl) {
    const hp = Math.max(0, data.health);
    healthEl.textContent = hp;
    // Barre de vie : rouge sous 30%, jaune sous 60%, vert sinon
    if (hudHealthBarEl) {
      const pct = Math.min(100, hp);
      hudHealthBarEl.style.width = `${pct}%`;
      hudHealthBarEl.style.background =
        hp <= 30 ? 'linear-gradient(90deg,#ff2222,#cc0000)' :
        hp <= 60 ? 'linear-gradient(90deg,#ffcc00,#ff9900)' :
                   'linear-gradient(90deg,#00ff88,#00cc66)';
    }
  }
  if (data.ammo !== undefined && ammoEl) ammoEl.textContent = data.ammo;
  if (data.ammoReserve !== undefined && ammoReserveEl) ammoReserveEl.textContent = data.ammoReserve;
  if (data.money !== undefined) {
    currentMoney = data.money;
    if (moneyEl) moneyEl.textContent = data.money;
    if (shopMoneyEl) shopMoneyEl.textContent = data.money;
    updateHeroRosterUI(); // recalcule l'abordabilité des héros
  }
  if (data.currentWeapon !== undefined) currentWeapon = data.currentWeapon;
  if (data.killstreak !== undefined) currentKillstreak = data.killstreak;
  if (data.streakAvailable !== undefined) streakAvailable = data.streakAvailable;
  if (data.isDead !== undefined && statusEl) {
    statusEl.textContent = data.isDead ? 'MORT - Prochain round' : '';
  }
  if (data.powerUpCollected) {
    showPowerupToast(data.powerUpCollected);
  }
  refreshShopButtons();
  refreshStreakUI();
}

function refreshStreakUI() {
  if (killstreakDisplayEl) {
    killstreakDisplayEl.textContent = `${currentKillstreak} / ${KILLSTREAK_BOMBARDMENT}`;
  }
  if (streakBombardmentBtn) {
    streakBombardmentBtn.disabled = !streakAvailable.BOMBARDMENT;
    streakBombardmentBtn.classList.toggle('ready', streakAvailable.BOMBARDMENT);
  }
  if (streakDogsBtn) {
    streakDogsBtn.disabled = !streakAvailable.DOGS;
    streakDogsBtn.classList.toggle('ready', streakAvailable.DOGS);
  }
  if (streakDroneBtn) {
    streakDroneBtn.disabled = !streakAvailable.DRONE;
    streakDroneBtn.classList.toggle('ready', streakAvailable.DRONE);
  }
  if (bombardmentZonesEl) bombardmentZonesEl.classList.add('hidden');
}

function refreshHeroPowerButtons() {
  const hasHero = !!myHeroId;
  if (heroPowerBtn) heroPowerBtn.classList.toggle('hidden', !hasHero);
  const hasBPower = hasHero && HEROES_WITH_B_POWER.has(myHeroId);
  if (heroPowerBBtn) heroPowerBBtn.classList.toggle('hidden', !hasBPower);
  if (heroPowerBtn && myHeroId) {
    const heroName = myHeroId.charAt(0).toUpperCase() + myHeroId.slice(1);
    heroPowerBtn.textContent = `${heroName.toUpperCase()} A`;
    if (hasBPower) heroPowerBBtn.textContent = `${heroName.toUpperCase()} B`;
  } else if (heroPowerBtn) {
    heroPowerBtn.textContent = 'POUVOIR A';
  }
}

function refreshShopButtons() {
  const btns = shopWeaponsEl?.querySelectorAll('.shop-weapon-btn');
  btns?.forEach((btn) => {
    const weaponId = btn.dataset.weaponId;
    const price = Number(btn.dataset.price);
    const name = btn.dataset.name || weaponId;
    const isEquipped = weaponId === currentWeapon;
    if (isEquipped) {
      btn.textContent = `REVENDRE (+$${price})`;
      btn.disabled = false;
      btn.classList.remove('disabled');
      btn.classList.add('equipped');
    } else {
      btn.textContent = `${name} ($${price})`;
      btn.disabled = price > currentMoney;
      btn.classList.toggle('disabled', price > currentMoney);
      btn.classList.remove('equipped');
    }
  });
}

function initJoysticks(socket) {
  const leftZone = document.getElementById('joystick-left');
  const rightZone = document.getElementById('joystick-right');
  if (!leftZone || !rightZone) return;

  leftStick?.destroy?.();
  rightStick?.destroy?.();

  leftStick = nipplejs.create({
    zone: leftZone,
    mode: 'static',
    position: { left: '50%', top: '50%' },
    color: '#00ffff',
    size: 120,
    threshold: 0.05,
    lockX: false,
    lockY: false
  });

  const DEADZONE_PX = 6;
  const MAX_DIST_PX = 55; // zone 150px → rayon ~75, on vise ~55 pour force max

  leftStick.on('start', () => {
    if (socket?.connected) socket.emit('input_move', { angle: 0, force: 0 });
  });

  leftStick.on('move', (evt, data) => {
    if (!socket?.connected) return;
    const dist = Number(data?.distance ?? 0);
    if (!Number.isFinite(dist) || dist < DEADZONE_PX) {
      socket.emit('input_move', { angle: 0, force: 0 });
      return;
    }
    const vx = Number(data?.vector?.x ?? 0);
    const vy = Number(data?.vector?.y ?? 0);
    const angle = Math.atan2(vy, vx);
    const force = Math.max(0, Math.min(1, dist / MAX_DIST_PX));
    socket.emit('input_move', { angle: Number.isFinite(angle) ? angle : 0, force });
  });

  leftStick.on('end', () => {
    if (socket?.connected) socket.emit('input_move', { angle: 0, force: 0 });
  });

  rightStick = nipplejs.create({
    zone: rightZone,
    mode: 'static',
    position: { left: '50%', top: '50%' },
    color: '#ff4500',
    size: 120,
    threshold: 0.05,
    lockX: false,
    lockY: false
  });

  // Visée : vecteur (comme left stick)
  rightStick.on('move', (evt, data) => {
    if (!socket?.connected) return;
    const vx = Number(data?.vector?.x ?? 0);
    const vy = Number(data?.vector?.y ?? 0);
    if (Math.abs(vx) < 0.01 && Math.abs(vy) < 0.01) return;
    const angle = Math.atan2(vy, vx);
    socket.emit('input_aim', { angle: Number.isFinite(angle) ? angle : 0 });
  });
}

/** Met à jour les cartes de vote du lobby (vote actif, en tête, compteurs) */
function syncLobbyMapCards(voteCounts = {}) {
  const cards = [
    { el: mapCardDust,      id: 'dust_strike', countEl: voteCountDust },
    { el: mapCardAscension, id: 'ascension',   countEl: voteCountAscension },
    { el: mapCardRandom,    id: 'random',      countEl: voteCountRandom }
  ];

  // Trouver la carte en tête
  let maxVotes = 0;
  let leadingId = null;
  cards.forEach(({ id }) => {
    const n = voteCounts[id] ?? 0;
    if (n > maxVotes) { maxVotes = n; leadingId = id; }
  });

  cards.forEach(({ el, id, countEl }) => {
    if (!el) return;
    const n = voteCounts[id] ?? 0;
    if (countEl) countEl.textContent = String(n);
    el.classList.toggle('voted',   id === myMapVote);
    el.classList.toggle('leading', id === leadingId && maxVotes > 0);
  });
}

function setShopVisible(visible) {
  if (shopOverlay) shopOverlay.classList.toggle('hidden', !visible);
  if (heroRosterEl) heroRosterEl.classList.toggle('hidden', !visible);
}

function buildShopWeapons(socket) {
  if (!shopWeaponsEl) return;
  shopWeaponsEl.innerHTML = '';
  for (const w of SHOP_WEAPONS) {
    const btn = document.createElement('button');
    btn.className = 'shop-weapon-btn';
    btn.dataset.weaponId = w.id;
    btn.dataset.price = w.price;
    btn.dataset.name = w.name;
    btn.textContent = `${w.name} ($${w.price})`;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const equipped = w.id === currentWeapon;
      if (!equipped && w.price > currentMoney) return;
      socket?.emit('shop_buy', { weaponId: w.id });
    }, { passive: false });
    shopWeaponsEl.appendChild(btn);
  }
  refreshShopButtons();
}

const commentBarEl = document.getElementById('comment-bar');

/**
 * Affiche ou masque la barre commentaire pendant ACTION_PHASE selon la préférence locale.
 * (En lobby, le masquage est géré par le CSS :has(#mobile-lobby).)
 */
function syncCommentBarVisibility(roundState) {
  if (!commentBarEl) return;
  const showInCombat = getCommentBarInCombat();
  const hideForCombat = roundState === 'ACTION_PHASE' && !showInCombat;
  commentBarEl.classList.toggle('comment-bar--hidden-action', hideForCombat);
}

function initCommentBar(socket) {
  const input = document.getElementById('comment-input');
  const sendBtn = document.getElementById('comment-send');
  if (!input || !sendBtn) return;

  const send = () => {
    const text = (input.value || '').trim();
    if (!text || !socket?.connected) return;
    socket.emit('player_comment', { text: text.slice(0, 60) });
    input.value = '';
  };

  sendBtn.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    send();
  }, { passive: false });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      send();
    }
  });
}

function buildHeroRoster(socket) {
  if (!heroGridEl) return;
  heroGridEl.innerHTML = '';
  HEROES_ROSTER.forEach((hero) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'hero-card';
    card.dataset.heroId = hero.id;
    card.style.borderColor = hero.color;
    card.style.boxShadow = `0 0 16px ${hero.color}55`;
    card.style.backgroundImage = `linear-gradient(135deg, ${hero.color}22, #050510)`;

    const title = document.createElement('div');
    title.className = 'hero-card-title';
    title.textContent = hero.name;

    const cost = document.createElement('div');
    cost.className = 'hero-card-cost';
    cost.textContent = `${hero.cost} pts`;

    card.appendChild(title);
    card.appendChild(cost);

    card.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (card.classList.contains('disabled')) return;
      if (currentMoney < hero.cost) return;
      socket?.emit('hero_select', { heroId: hero.id });
    }, { passive: false });

    heroGridEl.appendChild(card);
  });
  updateHeroRosterUI();
}

function updateHeroRosterUI() {
  if (!heroGridEl) return;
  const cards = heroGridEl.querySelectorAll('.hero-card');
  cards.forEach((card) => {
    const heroId = card.dataset.heroId;
    const hero = HEROES_ROSTER.find((h) => h.id === heroId);
    const isLocked = !!lockedHeroes[heroId];
    const tooExpensive = hero && hero.cost > currentMoney;
    // .locked = héros pris par quelqu'un (affiche "PRIS")
    card.classList.toggle('locked', isLocked);
    // .disabled = grisé (trop cher ou pris) mais sans texte "PRIS"
    card.classList.toggle('disabled', isLocked || tooExpensive);
  });
}

function updateActionButton() {
  if (!actionBtn) return;
  if (currentContext.canDefuse) {
    actionBtn.textContent = 'DEFUSE';
    actionBtn.dataset.action = 'DEFUSE';
  } else if (currentContext.canPlant) {
    actionBtn.textContent = 'PLANT';
    actionBtn.dataset.action = 'PLANT';
  } else if (currentContext.needReload) {
    actionBtn.textContent = 'RELOAD';
    actionBtn.dataset.action = 'RELOAD';
  } else {
    actionBtn.textContent = '—';
    actionBtn.dataset.action = '';
  }
}

function initButtons(socket) {
  const shootBtn = document.getElementById('btn-shoot');
  shootBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    socket?.emit('input_action', { type: 'SHOOT', data: {} });
  }, { passive: false });

  actionBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    const action = actionBtn?.dataset.action;
    if (action) socket?.emit('input_action', { type: action, data: {} });
  }, { passive: false });

  heroPowerBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    socket?.emit('input_action', { type: 'HERO_POWER', data: {} });
  }, { passive: false });

  heroPowerBBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    socket?.emit('input_action', { type: 'HERO_POWER_B', data: {} });
  }, { passive: false });

  buildShopWeapons(socket);

  // Vote de map — petits boutons dans #vote-maps (visible pendant la partie / hors lobby)
  const voteDust = document.getElementById('vote-dust');
  const voteAscension = document.getElementById('vote-ascension');
  const voteRandom = document.getElementById('vote-random');
  const syncSmallVoteButtons = (mapId) => {
    voteDust?.classList.toggle('selected', mapId === 'dust_strike');
    voteAscension?.classList.toggle('selected', mapId === 'ascension');
    voteRandom?.classList.toggle('selected', mapId === 'random');
  };
  const voteMap = (mapId) => (e) => {
    e?.preventDefault();
    socket?.emit('vote_map', { mapId });
    myMapVote = mapId;
    syncSmallVoteButtons(mapId);
    syncLobbyMapCards();
  };
  voteDust?.addEventListener('pointerdown', voteMap('dust_strike'), { passive: false });
  voteAscension?.addEventListener('pointerdown', voteMap('ascension'), { passive: false });
  voteRandom?.addEventListener('pointerdown', voteMap('random'), { passive: false });

  // Vote de map — grandes cartes dans le lobby
  [mapCardDust, mapCardAscension, mapCardRandom].forEach((card) => {
    if (!card) return;
    card.addEventListener('pointerdown', (e) => {
      e?.preventDefault();
      const mapId = card.dataset.mapid;
      socket?.emit('vote_map', { mapId });
      myMapVote = mapId;
      syncSmallVoteButtons(mapId);
      syncLobbyMapCards();
    }, { passive: false });
  });

  streakBombardmentBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    if (!streakAvailable.BOMBARDMENT) return;
    bombardmentZonesEl?.classList.toggle('hidden', false);
  }, { passive: false });
  streakDogsBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    if (streakAvailable.DOGS) socket?.emit('streak_activate', { streakType: 'DOGS' });
  }, { passive: false });
  streakDroneBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    if (streakAvailable.DRONE) socket?.emit('streak_activate', { streakType: 'DRONE' });
  }, { passive: false });
  bombardmentZonesEl?.querySelectorAll('.zone-btn').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e?.preventDefault();
      const zone = btn.dataset.zone || 'MID';
      if (streakAvailable.BOMBARDMENT) socket?.emit('streak_activate', { streakType: 'BOMBARDMENT', zone });
      bombardmentZonesEl?.classList.add('hidden');
    }, { passive: false });
  });
}

function setupSocketListeners(socket) {
  if (!socket) return;
  socket.on('haptic', (payload) => {
    if (typeof navigator.vibrate !== 'function') return;
    if (payload && Array.isArray(payload.pattern)) {
      navigator.vibrate(payload.pattern);
    } else {
      const d = payload?.duration ?? 50;
      navigator.vibrate(d);
    }
  });
  socket.on('ui_update', updateUI);
  socket.on('game_phase', ({ roundState }) => {
    currentRoundState = roundState;
    setShopVisible(roundState === 'BUY_PHASE');

    // Vote map : uniquement en lobby (évite l'écran \"choix map\" pendant une reconnexion en cours de manche)
    document.getElementById('vote-maps')?.classList.toggle('hidden', roundState !== 'LOBBY');

    syncCommentBarVisibility(roundState);

    if (roundState === 'ACTION_PHASE') {
      if (!contextPollInterval) {
        contextPollInterval = setInterval(() => socket.emit('get_context'), 500);
      }
    } else {
      if (contextPollInterval) {
        clearInterval(contextPollInterval);
        contextPollInterval = null;
      }
    }
  });
  socket.on('sync_roster', (payload) => {
    lockedHeroes = payload?.lockedHeroes || {};
    // Déduire notre héros en cherchant notre socket.id dans lockedHeroes
    myHeroId = null;
    for (const [hId, pId] of Object.entries(lockedHeroes)) {
      if (pId === socket.id) { myHeroId = hId; break; }
    }
    updateHeroRosterUI();
    refreshHeroPowerButtons();
  });
  socket.on('lobby_state', (state) => {
    if (!state) return;
    const { roundState, voteCounts, hostId, settings, playerCount } = state;
    isHost = !!(hostId && hostId === socket.id);
    currentRoundState = roundState;

    // Bouton quitter : visible hors lobby (host mobile seulement)
    if (mobileQuitBtn) {
      const inGame = roundState !== 'LOBBY' && roundState !== 'MATCH_OVER';
      mobileQuitBtn.classList.toggle('hidden', !(inGame && isHost));
    }

    if (roundState === 'LOBBY') {
      mobileLobbyEl?.classList.remove('hidden');
      syncCommentBarVisibility(roundState);
    } else {
      mobileLobbyEl?.classList.add('hidden');
      syncCommentBarVisibility(roundState);
      return;
    }

    // Compteur de joueurs
    if (mobileLobbyPlayerCountEl && playerCount != null) {
      mobileLobbyPlayerCountEl.textContent = `${playerCount} joueur${playerCount > 1 ? 's' : ''}`;
    }

    // Résumé des paramètres
    if (mobileLobbySettingsEl && settings) {
      mobileLobbySettingsEl.textContent =
        `BO${settings.roundsToWin} · ${settings.roundDuration}s · ` +
        `Achat ${settings.buyPhaseDuration}s · $${settings.startingMoney}` +
        (settings.enablePowerUps ? ' · PU ON' : '');
    }

    // Mise à jour des cartes de vote (compteurs + en tête + mon vote)
    syncLobbyMapCards(voteCounts || {});
  });
  socket.on('context_update', (ctx) => {
    currentContext = ctx;
    updateActionButton();
  });
}

/**
 * Initialise l'écran de jeu après un join réussi (joysticks, boutons, listeners)
 * @param {import('socket.io-client').Socket} socket
 * @param {Object} [initialUI] - Données ui_update initiales (ammo, money, etc.)
 */
export function initGameController(socket, initialUI) {
  // Reconnexion : forcer un état UI neutre avant les events serveur
  mobileLobbyEl?.classList.add('hidden');
  document.getElementById('vote-maps')?.classList.add('hidden');

  if (initialUI) {
    updateUI(initialUI);
    if (initialUI.roundState === 'BUY_PHASE') setShopVisible(true);
    if (initialUI.roundState) {
      currentRoundState = initialUI.roundState;
      syncCommentBarVisibility(initialUI.roundState);
    }
  }
  setupSocketListeners(socket);
  initJoysticks(socket);
  initButtons(socket);
  initCommentBar(socket);
  buildHeroRoster(socket);
  updateActionButton();

  // Bouton QUITTER LA PARTIE (host mobile uniquement — retour au lobby)
  let quitTaps = 0;
  let quitTimer = null;
  setupDisconnectOverlay(socket);

  mobileQuitBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    if (!isHost || currentRoundState === 'LOBBY') return;
    quitTaps++;
    if (quitTaps === 1) {
      mobileQuitBtn.textContent = '?';
        quitTimer = setTimeout(() => {
        quitTaps = 0;
        mobileQuitBtn.textContent = '✕';
      }, 3000);
    } else if (quitTaps >= 2) {
      clearTimeout(quitTimer);
      quitTaps = 0;
      mobileQuitBtn.textContent = '↩';
      socket.emit('force_lobby', (res) => {
        if (!res?.ok) {
          mobileQuitBtn.textContent = '✕';
          if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
        }
      });
    }
  }, { passive: false });
}
