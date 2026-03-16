/**
 * Contrôleur : écran de jeu (joysticks, boutons d'action, HUD, shop, bouton contextuel)
 * Reçoit game_phase, ui_update, context_update et envoie input_move, input_aim, input_action, shop_buy
 */
import nipplejs from 'nipplejs';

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
const mobileLobbyMapsEl = document.getElementById('mobile-lobby-maps');
const mobileStartBtn = document.getElementById('mobile-start-btn');
const mobileParamsBtn = document.getElementById('mobile-params-btn');
const mobileQuitBtn = document.getElementById('mobile-quit-btn');

let isHost = false;
let currentRoundState = 'LOBBY';
let myHeroId = null; // héros sélectionné par ce joueur

// Héros avec pouvoir B défini
const HEROES_WITH_B_POWER = new Set(['gojo', 'jotaro', 'itachi', 'goku', 'killua', 'luffy', 'naruto', 'dio']);

function updateUI(data) {
  if (data.health !== undefined && healthEl) healthEl.textContent = Math.max(0, data.health);
  if (data.ammo !== undefined && ammoEl) ammoEl.textContent = data.ammo;
  if (data.ammoReserve !== undefined && ammoReserveEl) ammoReserveEl.textContent = data.ammoReserve;
  if (data.money !== undefined) {
    currentMoney = data.money;
    if (moneyEl) moneyEl.textContent = `$${data.money}`;
    if (shopMoneyEl) shopMoneyEl.textContent = `$${data.money}`;
    updateHeroRosterUI(); // recalcule l'abordabilité des héros
  }
  if (data.currentWeapon !== undefined) currentWeapon = data.currentWeapon;
  if (data.killstreak !== undefined) currentKillstreak = data.killstreak;
  if (data.streakAvailable !== undefined) streakAvailable = data.streakAvailable;
  if (data.isDead !== undefined && statusEl) {
    statusEl.textContent = data.isDead ? 'MORT - Prochain round' : '';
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
    threshold: 0.1
  });

  leftStick.on('move', (evt, data) => {
    if (!socket?.connected) return;
    const rawAngle = (data.angle?.radian != null) ? data.angle.radian : 0;
    const angle = -rawAngle;
    // data.force est déjà normalisé 0-1 par nipplejs (data.distance est en pixels)
    const force = Math.min(Math.max(0, Number(data.force ?? 0)), 1);
    socket.emit('input_move', { angle, force });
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
    threshold: 0.1
  });

  rightStick.on('move', (evt, data) => {
    if (!socket?.connected) return;
    const rawAngle = (data.angle?.radian != null) ? data.angle.radian : 0;
    socket.emit('input_aim', { angle: -rawAngle });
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

  const voteDust = document.getElementById('vote-dust');
  const voteAscension = document.getElementById('vote-ascension');
  const voteRandom = document.getElementById('vote-random');
  const voteMap = (mapId) => (e) => {
    e?.preventDefault();
    socket?.emit('vote_map', { mapId });
    voteDust?.classList.toggle('selected', mapId === 'dust_strike');
    voteAscension?.classList.toggle('selected', mapId === 'ascension');
    voteRandom?.classList.toggle('selected', mapId === 'random');
  };
  voteDust?.addEventListener('pointerdown', voteMap('dust_strike'), { passive: false });
  voteAscension?.addEventListener('pointerdown', voteMap('ascension'), { passive: false });
  voteRandom?.addEventListener('pointerdown', voteMap('random'), { passive: false });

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
  socket.on('haptic', ({ duration }) => {
    if (navigator.vibrate) navigator.vibrate(duration || 50);
  });
  socket.on('ui_update', updateUI);
  socket.on('game_phase', ({ roundState }) => {
    setShopVisible(roundState === 'BUY_PHASE');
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
    const { roundState, maps, voteCounts, hostId, settings } = state;
    isHost = !!(hostId && hostId === socket.id);
    currentRoundState = roundState;

    // Bouton quitter : visible hors lobby (host seulement)
    if (mobileQuitBtn) {
      const inGame = roundState !== 'LOBBY' && roundState !== 'MATCH_OVER';
      mobileQuitBtn.classList.toggle('hidden', !(inGame && isHost));
    }

    if (roundState === 'LOBBY') {
      mobileLobbyEl?.classList.remove('hidden');
    } else {
      mobileLobbyEl?.classList.add('hidden');
      return;
    }

    if (mobileLobbySettingsEl && settings) {
      mobileLobbySettingsEl.textContent =
        `Mode: ${settings.mode || 'SND'} | BO${settings.roundsToWin} | ` +
        `Manche: ${settings.roundDuration}s | Achat: ${settings.buyPhaseDuration}s | ` +
        `$Start: ${settings.startingMoney}` +
        (settings.enablePowerUps ? ' | Power-ups ON' : '');
      // Synchroniser le panel paramètres avec les valeurs actuelles
      if (sMode)     sMode.value     = settings.mode || 'SND';
      if (sRounds)   sRounds.value   = settings.roundsToWin ?? 3;
      if (sRoundDur) sRoundDur.value = settings.roundDuration ?? 115;
      if (sBuy)      sBuy.value      = settings.buyPhaseDuration ?? 15;
      if (sMoney)    sMoney.value    = settings.startingMoney ?? 800;
      if (sPowerups) sPowerups.value = settings.enablePowerUps ? '1' : '0';
    }

    if (mobileLobbyMapsEl && Array.isArray(maps)) {
      mobileLobbyMapsEl.innerHTML = '';
      maps.forEach((m) => {
        const b = document.createElement('button');
        b.textContent = `${m.name} (${voteCounts?.[m.id] || 0})`;
        b.className = 'vote-btn';
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          socket.emit('vote_map', { mapId: m.id });
        }, { passive: false });
        mobileLobbyMapsEl.appendChild(b);
      });
    }

    if (mobileStartBtn && mobileParamsBtn) {
      mobileStartBtn.disabled = !isHost;
      mobileParamsBtn.disabled = !isHost;
    }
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
  if (initialUI) {
    updateUI(initialUI);
    if (initialUI.roundState === 'BUY_PHASE') setShopVisible(true);
  }
  setupSocketListeners(socket);
  initJoysticks(socket);
  initButtons(socket);
  buildHeroRoster(socket);
  updateActionButton();

  mobileStartBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    if (!isHost) return;
    socket.emit('start_game');
  }, { passive: false });

  const settingsPanel = document.getElementById('settings-panel');
  const sApply   = document.getElementById('s-apply');
  const sCancel  = document.getElementById('s-cancel');
  const sMode    = document.getElementById('s-mode');
  const sRounds  = document.getElementById('s-rounds');
  const sRoundDur = document.getElementById('s-round-dur');
  const sBuy     = document.getElementById('s-buy');
  const sMoney   = document.getElementById('s-money');
  const sPowerups = document.getElementById('s-powerups');

  mobileParamsBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    if (!isHost) return;
    settingsPanel?.classList.remove('hidden');
  }, { passive: false });

  sCancel?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    settingsPanel?.classList.add('hidden');
  }, { passive: false });

  sApply?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    const data = {
      mode:            sMode?.value || 'SND',
      roundsToWin:     parseInt(sRounds?.value) || 3,
      roundDuration:   parseInt(sRoundDur?.value) || 115,
      buyPhaseDuration: parseInt(sBuy?.value) || 15,
      startingMoney:   parseInt(sMoney?.value) || 800,
      enablePowerUps:  sPowerups?.value === '1'
    };
    socket.emit('update_settings', data);
    settingsPanel?.classList.add('hidden');
  }, { passive: false });

  // Bouton QUITTER LA PARTIE (host mobile uniquement)
  let quitTaps = 0;
  let quitTimer = null;
  mobileQuitBtn?.addEventListener('pointerdown', (e) => {
    e?.preventDefault();
    if (!isHost || currentRoundState === 'LOBBY') return;
    quitTaps++;
    if (quitTaps === 1) {
      mobileQuitBtn.textContent = 'CONFIRMER?';
      quitTimer = setTimeout(() => {
        quitTaps = 0;
        mobileQuitBtn.textContent = '✕ QUITTER';
      }, 3000);
    } else if (quitTaps >= 2) {
      clearTimeout(quitTimer);
      quitTaps = 0;
      mobileQuitBtn.textContent = '✕ RETOUR...';
      socket.emit('force_lobby');
    }
  }, { passive: false });
}
