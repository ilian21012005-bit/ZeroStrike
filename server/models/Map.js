/**
 * Modèle : Données de la carte (géométrie, murs, sites bombe, spawns)
 * Source : server/models/Maps.js (grilles ASCII Dust Strike / Ascension)
 */
import { getMapData, MAP_LIST } from './Maps.js';

const DEFAULT_MAP_ID = 'dust_strike';

/** Carte courante (utilisée au premier chargement) */
export const MAP_DATA = getMapData(DEFAULT_MAP_ID);

export function getBombSites() {
  return MAP_DATA.bombSites || [];
}

export { MAP_LIST, getMapData };
