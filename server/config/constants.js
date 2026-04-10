/**
 * Constantes de jeu — toutes les valeurs numériques clés en un seul endroit.
 *
 * Modifier ici pour tuner le gameplay sans toucher à la logique.
 * Note : certaines valeurs sont surchargées par `gameService.settings`
 *        quand le host modifie les paramètres via l'écran de lobby.
 *
 * Spawns : définis par la carte dans server/models/Map.js (spawnCT / spawnT).
 */

// ── Durées de phase (secondes) ───────────────────────────────────────────────
/** Compte à rebours affiché côté display pour le vote de carte en lobby (cosmétique) */
export const MAP_LOBBY_VOTE_DISPLAY_SEC = 120;

/**
 * Secondes affichées (N…0) après « Lancer la partie » sur le grand écran :
 * tirage des équipes puis compte à rebours avant le choix de carte.
 */
export const LOBBY_PRESTART_COUNTDOWN_SEC = 10;

/** Phase de combat : rythme légèrement plus serré qu’un FPS AAA pour garder la tension en LAN */
export const ROUND_DURATION      = 105;
export const BUY_PHASE_DURATION  = 14;  // Moins d’attente morte avant l’action
export const ROUND_END_DURATION  = 5;   // Pause entre deux rounds
export const BOMB_TIMER          = 38;  // CT un peu plus pénalisés s’ils retardent le retake

// ── Géométrie ────────────────────────────────────────────────────────────────
/** Rayon un peu plus large : défuse moins frustrant sur manette / grand écran */
export const DEFUSE_RADIUS = 118;

// ── Argent — récompense un peu mieux les frags et les rounds gagnés (économie plus lisible) ──
export const MONEY_WIN  = 3100;
export const MONEY_LOSS = 1400;
export const MONEY_KILL = 325;

/** DM : premier équipe à N kills remporte la manche (0 = désactivé, fin uniquement au timer) */
export const DM_KILL_LIMIT_DEFAULT = 30;

/** Bonus $ selon les manches perdues d’affilée (index = streak 0..5) — style CS loss bonus */
export const LOSS_STREAK_BONUS = [0, 500, 1000, 1500, 2000, 2400];

/** Argent bonus pour tous à l’entrée en prolongation (score à égalité au « match point ») */
export const OVERTIME_BONUS_MONEY = 2000;

// ── Précision : dispersion supplémentaire si tir en mouvement (rad max à vitesse pleine) ──
export const MOVE_INACCURACY_MAX_RAD = 0.1;
/** Sniper : pénalité mobilité plus forte (style CS AWP) */
export const MOVE_INACCURACY_SNIPER_MULT = 1.4;

/** Rafale (spray) : accumulation angulaire par coup — multipliée par le profil (Fun / Compète / …) */
export const SPRAY_PER_SHOT_RAD_BASE = 0.017;
/** Plafond de spray (rad) avant tuning preset */
export const SPRAY_MAX_RAD_BASE = 0.092;
/** Récupération de précision : rad/s en phase d’action (hors cadence de tir) */
export const SPRAY_DECAY_PER_SEC_BASE = 0.44;

// ── Victoire ─────────────────────────────────────────────────────────────────
export const ROUNDS_TO_WIN = 3; // Premier à ROUNDS_TO_WIN manches remporte le match

// ── Santé ────────────────────────────────────────────────────────────────────
export const PLAYER_MAX_HEALTH = 100;

// ── Killstreaks : paliers un cran plus haut + dégâts bombardement un peu réduits (moins de swing) ──
export const KILLSTREAK_BOMBARDMENT = 6;
export const KILLSTREAK_DOGS        = 8;
export const KILLSTREAK_DRONE       = 11;

// ── Bombardement ─────────────────────────────────────────────────────────────
export const BOMBARDMENT_RADIUS    = 120;
export const BOMBARDMENT_DAMAGE    = 128;
export const BOMBARDMENT_DELAY_MS  = 5500;

// ── Mini-drones (7 kills) ────────────────────────────────────────────────────
export const STREAK_DOGS_COUNT          = 3;
export const STREAK_DOGS_SPEED          = 95;  // px/s
export const STREAK_DOGS_DAMAGE         = 35;
export const STREAK_DOGS_BITE_COOLDOWN_MS = 800;
export const STREAK_DOGS_LIFETIME_SEC   = 25;
export const STREAK_MINI_DRONE_HP       = 40;  // PV de chaque mini-drone

// ── Drone tueur (10 kills) ───────────────────────────────────────────────────
export const STREAK_DRONE_SPEED          = 200; // px/s
export const STREAK_DRONE_DAMAGE         = 30;
export const STREAK_DRONE_FIRE_COOLDOWN_MS = 450;
export const STREAK_DRONE_LIFETIME_SEC   = 20;
export const STREAK_DRONE_RADIUS         = 14;  // Rayon de collision (px)
export const STREAK_DRONE_HP             = 80;

// ── Pouvoirs de héros ────────────────────────────────────────────────────────

// Gojo A — Sphère Infinie (gel global)
export const GOJO_FREEZE_DURATION_MS  = 4000;
// Gojo B — Violet Creux (orbe one-shot)
export const GOJO_VIOLET_DAMAGE       = 999;
export const GOJO_VIOLET_RADIUS       = 40;
export const GOJO_VIOLET_SPEED        = 650;

// Sukuna A — Autel Démoniaque (zone DoT)
export const SUKUNA_ZONE_RADIUS       = 220;
export const SUKUNA_ZONE_DURATION_SEC = 10;
export const SUKUNA_ZONE_DPS          = 40;
// Sukuna B — Dismantle (projectiles en éventail)
export const SUKUNA_DISMANTLE_COUNT   = 5;
export const SUKUNA_DISMANTLE_DAMAGE  = 55;
export const SUKUNA_DISMANTLE_SPEED   = 720;
export const SUKUNA_DISMANTLE_SPREAD  = 0.6;

// Toji — Vitesse Céleste (passif)
export const TOJI_SPEED_MULT          = 2.0;
// Toji A — Restriction Céleste (burst de vitesse)
export const TOJI_BURST_DURATION_MS   = 2500;
export const TOJI_BURST_SPEED_MULT    = 2.5;
// Toji B — Nuage Enjoué (projectile)
export const TOJI_WEAPON_DAMAGE       = 70;
export const TOJI_WEAPON_SPEED        = 580;
export const TOJI_WEAPON_RADIUS       = 28;

// Jotaro A — ORA Rush (dash + stun)
export const JOTARO_DASH_DIST         = 200;
export const JOTARO_STUN_RADIUS       = 70;
export const JOTARO_STUN_DURATION_MS  = 1500;
// Jotaro B — Za Warudo Local (gel local)
export const JOTARO_WARUDO_RADIUS     = 160;
export const JOTARO_WARUDO_DURATION_MS = 1500;

// Dio A — Za Warudo (gel global + couteaux)
export const DIO_WARUDO_DURATION_MS   = 2000;
export const DIO_KNIFE_COUNT          = 15;
// Dio B — Road Roller (AoE dégâts + stun)
export const DIO_ROADROLLER_RADIUS    = 180;
export const DIO_ROADROLLER_DAMAGE    = 90;
export const DIO_ROADROLLER_STUN_MS   = 1200;

// Naruto A — Multi-Clonage (2 clones IA)
export const NARUTO_CLONE_COUNT         = 2;
export const NARUTO_CLONE_SPEED         = 190;
export const NARUTO_CLONE_LIFETIME_SEC  = 15;
export const NARUTO_CLONE_EXPLODE_RADIUS = 50;
export const NARUTO_CLONE_EXPLODE_DAMAGE = 40;
// Naruto B — Rasengan (projectile lent knockback)
export const NARUTO_RASENGAN_DAMAGE     = 80;
export const NARUTO_RASENGAN_SPEED      = 180;
export const NARUTO_RASENGAN_RADIUS     = 35;

// Itachi A — Amaterasu (flammes sol persistantes)
export const ITACHI_FLAME_COUNT         = 3;
export const ITACHI_FLAME_RADIUS        = 55;
export const ITACHI_FLAME_DURATION_SEC  = 10;
export const ITACHI_FLAME_DPS           = 30;
// Itachi B — Tsukuyomi (contrôles inversés)
export const ITACHI_REVERSE_RADIUS      = 200;
export const ITACHI_REVERSE_DURATION_MS = 3000;

// Goku A — Kamehameha (laser perçant)
export const GOKU_LASER_DAMAGE          = 120;
export const GOKU_LASER_WIDTH           = 32;

// Killua A — Godspeed (invincible + traînée électrique)
export const KILLUA_GODSPEED_DURATION_MS = 4000;
export const KILLUA_TRAIL_RADIUS         = 25;
export const KILLUA_TRAIL_DAMAGE         = 15;
export const KILLUA_TRAIL_LIFETIME_MS    = 2000;
// Killua B — Palm Électrique (AoE stun)
export const KILLUA_PALM_RADIUS          = 180;
export const KILLUA_PALM_DAMAGE          = 60;
export const KILLUA_PALM_STUN_MS         = 1000;

// Megumi A — Chimera Shadow Garden (zone ombres)
export const MEGUMI_SHADOW_RADIUS        = 200;
export const MEGUMI_SHADOW_DURATION_SEC  = 8;
export const MEGUMI_SHADOW_DPS           = 25;
// Megumi B — Divine Dog (projectile)
export const MEGUMI_DOG_DAMAGE           = 50;
export const MEGUMI_DOG_SPEED             = 550;
export const MEGUMI_DOG_RADIUS            = 20;

// Mahito A — Self-Embodiment of Perfection (zone)
export const MAHITO_ZONE_RADIUS          = 190;
export const MAHITO_ZONE_DURATION_SEC    = 9;
export const MAHITO_ZONE_DPS             = 35;
// Mahito B — Idle Transfiguration (projectile touch)
export const MAHITO_TOUCH_DAMAGE         = 65;
export const MAHITO_TOUCH_SPEED           = 500;
export const MAHITO_TOUCH_RADIUS          = 24;

// Jogo A — Coffin of the Iron Mountain (zone flammes)
export const JOGO_ZONE_RADIUS            = 210;
export const JOGO_ZONE_DURATION_SEC     = 8;
export const JOGO_ZONE_DPS               = 38;
// Jogo B — Meteor (projectile)
export const JOGO_METEOR_DAMAGE          = 75;
export const JOGO_METEOR_SPEED            = 480;
export const JOGO_METEOR_RADIUS           = 32;

// Hakari A — Idle Death Gamble (zone)
export const HAKARI_ZONE_RADIUS          = 180;
export const HAKARI_ZONE_DURATION_SEC   = 7;
export const HAKARI_ZONE_DPS             = 20;
// Hakari B — Jackpot (invincibilité)
export const HAKARI_JACKPOT_DURATION_MS  = 3500;

// Higuruma A — Deadly Sentencing (zone confiscation = silence)
export const HIGURUMA_ZONE_RADIUS        = 200;
export const HIGURUMA_ZONE_DURATION_SEC = 8;
export const HIGURUMA_SILENCE_DURATION_MS = 6000;
// Higuruma B — Judgeman Execution (AoE dégâts)
export const HIGURUMA_EXEC_RADIUS        = 160;
export const HIGURUMA_EXEC_DAMAGE       = 85;

// Yuta A — Domain Expansion (zone)
export const YUTA_ZONE_RADIUS            = 190;
export const YUTA_ZONE_DURATION_SEC     = 8;
export const YUTA_ZONE_DPS               = 30;
// Yuta B — Rika (projectile)
export const YUTA_RIKA_DAMAGE            = 80;
export const YUTA_RIKA_SPEED             = 600;
export const YUTA_RIKA_RADIUS            = 30;

// Tanjiro A — Sun Breathing (laser)
export const TANJIRO_SUN_DAMAGE          = 100;
export const TANJIRO_SUN_WIDTH           = 28;
// Tanjiro B — Water Breathing (projectile)
export const TANJIRO_WATER_DAMAGE        = 55;
export const TANJIRO_WATER_SPEED         = 520;
export const TANJIRO_WATER_RADIUS        = 22;

// Zoro A — Three Thousand Worlds (dash + dégâts)
export const ZORO_DASH_DIST              = 220;
export const ZORO_DASH_DAMAGE            = 45;
export const ZORO_DASH_RADIUS            = 80;
// Zoro B — Oni Giri (projectile)
export const ZORO_ONI_DAMAGE             = 70;
export const ZORO_ONI_SPEED               = 620;
export const ZORO_ONI_RADIUS             = 26;

// Ichigo A — Getsuga Tensho (projectile)
export const ICHIGO_GETSUGA_DAMAGE       = 90;
export const ICHIGO_GETSUGA_SPEED        = 680;
export const ICHIGO_GETSUGA_RADIUS       = 35;
// Ichigo B — Bankai (burst vitesse)
export const ICHIGO_BANKAI_DURATION_MS   = 3000;
export const ICHIGO_BANKAI_SPEED_MULT    = 2.2;

// Luffy A — Haki Royal (silence de tir)
export const LUFFY_EMP_RADIUS            = 300;
export const LUFFY_EMP_DURATION_MS       = 5000;
// Luffy B — Gear 5 Géant (rayon élargi + knockback)
export const LUFFY_GEAR5_DURATION_MS     = 6000;
export const LUFFY_GEAR5_RADIUS_MULT     = 3;
