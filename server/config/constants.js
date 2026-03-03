/**
 * Constantes de jeu (durées, rayons, argent, victoire)
 * Spawns : définis par la carte dans server/models/Map.js (MAP_DATA.spawnCT / spawnT)
 */
export const ROUND_DURATION = 115;       // ACTION_PHASE (combat)
export const BUY_PHASE_DURATION = 15;
export const ROUND_END_DURATION = 5;
export const BOMB_TIMER = 40;
export const DEFUSE_RADIUS = 108;
export const FIRE_COOLDOWN_MS = 120;     // fallback (arme = PISTOL)

/** Argent */
export const MONEY_WIN = 3000;
export const MONEY_LOSS = 1500;
export const MONEY_KILL = 300;

/** Match : premier à ROUNDS_TO_WIN manches gagnantes */
export const ROUNDS_TO_WIN = 3;

/** Points de vie joueur */
export const PLAYER_MAX_HEALTH = 100;

/** Killstreaks : paliers (kills sans mourir) */
export const KILLSTREAK_BOMBARDMENT = 5;
export const KILLSTREAK_DOGS = 7;   // 3 mini-drones (ex-chiens)
export const KILLSTREAK_DRONE = 10; // 1 drone tueur

/** Bombardement : rayon dégâts (px), dégâts dans la zone, délai avant impact (ms) */
export const BOMBARDMENT_RADIUS = 120;
export const BOMBARDMENT_DAMAGE = 150;
export const BOMBARDMENT_DELAY_MS = 5500;

/** Mini-drones (7 kills) : nombre, vitesse (ralentie), dégâts au contact, PV, cooldown, durée */
export const STREAK_DOGS_COUNT = 3;
export const STREAK_DOGS_SPEED = 95;
export const STREAK_DOGS_DAMAGE = 35;
export const STREAK_DOGS_BITE_COOLDOWN_MS = 800;
export const STREAK_DOGS_LIFETIME_SEC = 25;
export const STREAK_MINI_DRONE_HP = 40;

/** Drone tueur (10 kills) : vitesse, dégâts par tir, PV, cooldown, durée */
export const STREAK_DRONE_SPEED = 200;
export const STREAK_DRONE_DAMAGE = 30;
export const STREAK_DRONE_FIRE_COOLDOWN_MS = 450;
export const STREAK_DRONE_LIFETIME_SEC = 20;
export const STREAK_DRONE_RADIUS = 14;
export const STREAK_DRONE_HP = 80;

/** Pouvoirs de héros */
// Gojo : gel global de tous les ennemis (ms)
export const GOJO_FREEZE_DURATION_MS = 4000;
// Sukuna : zone démoniaque (rayon px, durée sec, dégâts par seconde)
export const SUKUNA_ZONE_RADIUS = 220;
export const SUKUNA_ZONE_DURATION_SEC = 10;
export const SUKUNA_ZONE_DPS = 40;
