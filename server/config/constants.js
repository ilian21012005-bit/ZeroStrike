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
export const ROUND_DURATION      = 115; // Phase de combat
export const BUY_PHASE_DURATION  = 15;  // Phase d'achat avant chaque round
export const ROUND_END_DURATION  = 5;   // Pause entre deux rounds
export const BOMB_TIMER          = 40;  // Compte à rebours bombe après plantation

// ── Géométrie ────────────────────────────────────────────────────────────────
export const DEFUSE_RADIUS = 108; // Rayon (px) pour désamorcer la bombe

// ── Argent ───────────────────────────────────────────────────────────────────
export const MONEY_WIN  = 3000;
export const MONEY_LOSS = 1500;
export const MONEY_KILL = 300;

// ── Victoire ─────────────────────────────────────────────────────────────────
export const ROUNDS_TO_WIN = 3; // Premier à ROUNDS_TO_WIN manches remporte le match

// ── Santé ────────────────────────────────────────────────────────────────────
export const PLAYER_MAX_HEALTH = 100;

// ── Killstreaks : paliers (kills consécutifs sans mourir) ────────────────────
export const KILLSTREAK_BOMBARDMENT = 5;  // Frappe aérienne
export const KILLSTREAK_DOGS        = 7;  // 3 mini-drones de chasse
export const KILLSTREAK_DRONE       = 10; // 1 drone tueur autonome

// ── Bombardement (5 kills) ───────────────────────────────────────────────────
export const BOMBARDMENT_RADIUS    = 120;  // Rayon de dégâts (px)
export const BOMBARDMENT_DAMAGE    = 150;  // Dégâts max dans la zone
export const BOMBARDMENT_DELAY_MS  = 5500; // Délai avant l'impact (ms)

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

// Toji — Vitesse Céleste (passif)
export const TOJI_SPEED_MULT          = 2.0;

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

// Luffy A — Haki Royal (silence de tir)
export const LUFFY_EMP_RADIUS            = 300;
export const LUFFY_EMP_DURATION_MS       = 5000;
// Luffy B — Gear 5 Géant (rayon élargi + knockback)
export const LUFFY_GEAR5_DURATION_MS     = 6000;
export const LUFFY_GEAR5_RADIUS_MULT     = 3;
