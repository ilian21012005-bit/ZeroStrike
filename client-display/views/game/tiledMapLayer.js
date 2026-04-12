/**
 * Rendu Phaser Tilemaps à partir du JSON Tiled (.tmj) — aligné serveur (même fichier).
 *
 * Les TilemapLayer ne sont pas ajoutés à rootScale : Phaser ne les dessine pas correctement
 * dans un Container WebGL ; ils restent sur la scène avec le même scale que le viewport.
 */
import { GAME_WIDTH, GAME_HEIGHT } from '../../config/constants.js';
import {
  TILED_DRAW_LAYER_NAMES,
  TILED_EXTERNAL_TILESET_EMBED,
  TILED_MAP_TILESETS,
} from '../../config/tiledTilesetAssets.js';

const JSON_CACHE_KEY = '_zs_tiled_map_json';

/**
 * Remplace les entrées `"source":"*.tsx"` par un bloc tileset inline : Phaser ignore les externes.
 * @param {object} mapJson
 */
function inlineExternalTilesetsForPhaser(mapJson) {
  if (!mapJson?.tilesets?.length) return mapJson;
  for (const ts of mapJson.tilesets) {
    if (!ts.source) continue;
    const file = String(ts.source).replace(/^.*[/\\]/, '').toLowerCase();
    const meta = TILED_EXTERNAL_TILESET_EMBED[file];
    if (!meta) {
      console.warn('[tiledMapLayer] Tileset externe non référencé dans TILED_EXTERNAL_TILESET_EMBED:', ts.source);
      continue;
    }
    const firstgid = ts.firstgid;
    Object.assign(ts, meta, { firstgid });
    delete ts.source;
  }
  return mapJson;
}

/** @param {Phaser.Scene} scene */
export function syncTiledMapLayersScale(scene) {
  if (!scene.tiledMapLayers?.length) return;
  const sx = scene.scale.width / GAME_WIDTH;
  const sy = scene.scale.height / GAME_HEIGHT;
  for (const lyr of scene.tiledMapLayers) {
    if (lyr && !lyr.destroyed) lyr.setScale(sx, sy);
  }
}

/**
 * @param {Phaser.Scene} scene
 */
export function clearTiledMap(scene) {
  scene.tiledMapLayers = [];
  if (scene.tiledPhaserMap && typeof scene.tiledPhaserMap.destroy === 'function') {
    scene.tiledPhaserMap.destroy();
  }
  scene.tiledPhaserMap = null;
}

/**
 * Charge JSON + images puis crée les calques. Appelle onReady après création (sync ou après Loader).
 * @param {Phaser.Scene} scene
 * @param {() => void} [onReady]
 */
export function startTiledMapLoad(scene, onReady) {
  clearTiledMap(scene);

  const md = scene.registry.get('mapData');
  if (!md?.tiledMapPath || !md.mapId) {
    throw new Error('[tiledMapLayer] mapData.tiledMapPath / mapId requis.');
  }

  const defs = TILED_MAP_TILESETS[md.mapId];
  if (!defs?.length) {
    throw new Error(`[tiledMapLayer] Aucune entrée TILED_MAP_TILESETS pour mapId="${md.mapId}".`);
  }

  const build = () => {
    const raw = scene.cache.json.get(JSON_CACHE_KEY);
    if (!raw) {
      console.error('[tiledMapLayer] JSON carte absent du cache Phaser.');
      onReady?.();
      return;
    }

    const json =
      typeof structuredClone === 'function'
        ? structuredClone(raw)
        : JSON.parse(JSON.stringify(raw));
    inlineExternalTilesetsForPhaser(json);

    const map = scene.make.tilemap({ data: json });
    scene.tiledPhaserMap = map;
    scene.tiledMapLayers = [];

    const tilesets = [];
    for (const d of defs) {
      const ts = map.addTilesetImage(
        d.tilesetName,
        d.textureKey,
        d.tileWidth,
        d.tileHeight,
        0,
        0,
        d.firstGid
      );
      if (!ts) {
        throw new Error(`[tiledMapLayer] addTilesetImage a échoué pour "${d.tilesetName}".`);
      }
      tilesets.push(ts);
    }

    let depth = -12;
    const draw = new Set(TILED_DRAW_LAYER_NAMES.map((n) => n.toLowerCase()));

    for (const layerData of json.layers) {
      if (layerData.type !== 'tilelayer') continue;
      const n = String(layerData.name);
      if (!draw.has(n.toLowerCase())) continue;

      const layer = map.createLayer(n, tilesets, 0, 0);
      if (!layer) continue;
      layer.setDepth(depth);
      // Rester sur la liste d’affichage de la scène (pas rootScale) — sinon rendu vide.
      scene.tiledMapLayers.push(layer);
      depth += 4;
    }

    syncTiledMapLayersScale(scene);

    onReady?.();
  };

  scene.load.json(JSON_CACHE_KEY, md.tiledMapPath);
  for (const d of defs) {
    if (!scene.textures.exists(d.textureKey)) {
      scene.load.image(d.textureKey, d.url);
    }
  }

  scene.load.once(Phaser.Loader.Events.COMPLETE, build);
  scene.load.start();
}
