/**
 * Modèle : Données de la carte (géométrie, murs, sites bombe, spawns)
 * Source réelle : MongoDB via server/models/Maps.js
 */
import { getMapData, MAP_LIST } from './Maps.js';

const DEFAULT_MAP_ID = 'dust_strike';

// Pour compatibilité : conservé, mais devient une Promise si utilisé.
export const MAP_DATA = getMapData(DEFAULT_MAP_ID);

export function getBombSitesFromData(mapData) {
  return (mapData && mapData.bombSites) ? mapData.bombSites : [];
}

export { MAP_LIST, getMapData };
