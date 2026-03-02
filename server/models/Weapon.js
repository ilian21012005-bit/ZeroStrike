/**
 * Dictionnaire des armes (GDD Tactical Shooter)
 * price, damage, fireCooldownMs, projectileSpeed, projectileRadius, pellets (SHOTGUN only)
 */
export const WEAPONS = {
  PISTOL: {
    id: 'PISTOL',
    name: 'Pistolet',
    price: 0,
    damage: 25,
    fireCooldownMs: 250,
    projectileSpeed: 800,
    projectileRadius: 4,
    pellets: 1,
    magSize: 12,
    reserveMax: 48
  },
  SMG: {
    id: 'SMG',
    name: 'SMG',
    price: 1500,
    damage: 20,
    fireCooldownMs: 90,
    projectileSpeed: 900,
    projectileRadius: 4,
    pellets: 1,
    magSize: 30,
    reserveMax: 120
  },
  RIFLE: {
    id: 'RIFLE',
    name: 'Fusil',
    price: 2900,
    damage: 35,
    fireCooldownMs: 120,
    projectileSpeed: 1200,
    projectileRadius: 4,
    pellets: 1,
    magSize: 30,
    reserveMax: 90
  },
  SNIPER: {
    id: 'SNIPER',
    name: 'Sniper',
    price: 4500,
    damage: 100,
    fireCooldownMs: 1500,
    projectileSpeed: 2500,
    projectileRadius: 2,
    pellets: 1,
    magSize: 5,
    reserveMax: 30
  },
  SHOTGUN: {
    id: 'SHOTGUN',
    name: 'Shotgun',
    price: 2000,
    damage: 15,
    fireCooldownMs: 800,
    projectileSpeed: 900,
    projectileRadius: 4,
    pellets: 5,
    magSize: 8,
    reserveMax: 32
  }
};

export const DEFAULT_WEAPON_ID = 'PISTOL';

export function getWeapon(weaponId) {
  return WEAPONS[weaponId] || WEAPONS[DEFAULT_WEAPON_ID];
}
