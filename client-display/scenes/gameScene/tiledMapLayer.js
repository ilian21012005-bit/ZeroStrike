/**
 * Rendu aligné sur Tiled : TMJ sous /maps/tiled/.
 *
 * Phaser 3 ignore les tilesets avec seulement "source": ".tsx" (voir ParseTilesets.js) :
 * sans fusion, les GID ne correspondent pas aux bonnes textures → tuiles incohérentes.
 * On charge le TMJ en fetch, on intègre chaque TSX comme tileset embarqué, puis on charge
 * les PNG et on appelle addTilesetImage pour chaque nom de tileset.
 */
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../../config/constants.js';
import { TILED_MAP_SPECS } from '../../../shared/tiledMapSpec.js';

const TILED_JSON_FORMAT = 1;

/** Calques exclus (logique / gameplay, pas le décor). */
const LAYER_SKIP = /spawn|bombe|logic/i;

/**
 * Résout un chemin relatif par rapport au dossier d’un fichier (URL path).
 * @param {string} fileUrl — ex. /maps/tiled/tilesets/dist2.tmj
 * @param {string} relative — ex. ../images/foo.png ou Dist2.tsx
 */
function resolveAgainstFileDir(fileUrl, relative) {
  if (!relative) return relative;
  if (relative.startsWith('/')) return relative;
  const dir = fileUrl.slice(0, fileUrl.lastIndexOf('/') + 1);
  const parts = dir.split('/').filter((p) => p.length > 0);
  for (const seg of relative.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.' && seg !== '') parts.push(seg);
  }
  return `/${parts.join('/')}`;
}

/**
 * Résout la source d’image d’un TSX/TMJ vers une URL fetchable par le navigateur.
 * Chemins Windows absolus vers …/Kenney/… → /Kenney/… (static Express).
 */
function resolveTiledImagePath(imageSource, fileUrl) {
  if (!imageSource) return imageSource;
  if (imageSource.startsWith('/')) return imageSource;
  const normalized = imageSource.replace(/\\/g, '/');
  if (/^[a-zA-Z]:\//.test(normalized)) {
    const idx = normalized.toLowerCase().indexOf('/kenney/');
    if (idx >= 0) return normalized.slice(idx);
  }
  return resolveAgainstFileDir(fileUrl, normalized);
}

/**
 * Parse minimal d’un .tsx (XML) vers un objet tileset Tiled JSON embarqué.
 * @param {string} tsxXml
 * @param {number} firstgid
 * @param {string} tsxUrl — URL absolue path du fichier .tsx
 */
function tsxToEmbeddedTileset(tsxXml, firstgid, tsxUrl) {
  const doc = new DOMParser().parseFromString(tsxXml, 'text/xml');
  const err = doc.querySelector('parsererror');
  if (err) {
    throw new Error(`[tiledMapLayer] TSX XML invalide : ${tsxUrl}`);
  }
  const root = doc.querySelector('tileset');
  if (!root) {
    throw new Error(`[tiledMapLayer] Pas de <tileset> dans ${tsxUrl}`);
  }
  const img = root.querySelector('image');
  if (!img) {
    throw new Error(`[tiledMapLayer] Pas de <image> dans ${tsxUrl}`);
  }
  const name = root.getAttribute('name') || 'tileset';
  const tilewidth = parseInt(root.getAttribute('tilewidth') || '32', 10);
  const tileheight = parseInt(root.getAttribute('tileheight') || '32', 10);
  const margin = parseInt(root.getAttribute('margin') || '0', 10);
  const spacing = parseInt(root.getAttribute('spacing') || '0', 10);
  let tilecount = parseInt(root.getAttribute('tilecount') || '0', 10);
  let columns = parseInt(root.getAttribute('columns') || '0', 10);
  const imagewidth = parseInt(img.getAttribute('width') || '0', 10);
  const imageheight = parseInt(img.getAttribute('height') || '0', 10);
  const srcRel = img.getAttribute('source');
  if (!srcRel) {
    throw new Error(`[tiledMapLayer] Image sans source dans ${tsxUrl}`);
  }
  const imagePath = resolveTiledImagePath(srcRel, tsxUrl);

  if (!tilecount || !columns) {
    const cellW = tilewidth + spacing;
    const cellH = tileheight + spacing;
    if (imagewidth > 0 && imageheight > 0 && cellW > 0 && cellH > 0) {
      columns = Math.floor((imagewidth - 2 * margin + spacing) / cellW);
      const rows = Math.floor((imageheight - 2 * margin + spacing) / cellH);
      tilecount = columns * rows;
    }
  }

  return {
    firstgid,
    name,
    tilewidth,
    tileheight,
    tilecount,
    columns,
    margin,
    spacing,
    image: imagePath,
    imagewidth,
    imageheight
  };
}

/**
 * Copie la carte et remplace les entrées { source: "X.tsx" } par des tilesets embarqués.
 * @param {string} tmjUrl
 * @param {object} mapJson
 */
async function mergeExternalTilesets(tmjUrl, mapJson) {
  const out = { ...mapJson, tilesets: [] };

  for (const ts of mapJson.tilesets || []) {
    if (ts.image && !ts.source) {
      const embedded = { ...ts };
      if (embedded.image && !String(embedded.image).startsWith('/')) {
        embedded.image = resolveTiledImagePath(String(embedded.image), tmjUrl);
      }
      out.tilesets.push(embedded);
      continue;
    }
    if (ts.source) {
      const tsxUrl = resolveAgainstFileDir(tmjUrl, ts.source);
      const res = await fetch(tsxUrl);
      if (!res.ok) {
        throw new Error(`[tiledMapLayer] TSX introuvable : ${tsxUrl} (${res.status})`);
      }
      const xml = await res.text();
      const embedded = tsxToEmbeddedTileset(xml, ts.firstgid, tsxUrl);
      out.tilesets.push(embedded);
    }
  }
  return out;
}

/**
 * @param {string} mapId
 * @returns {string | null}
 */
export function resolveTmjUrl(mapId) {
  const spec = TILED_MAP_SPECS[mapId];
  if (!spec) return null;
  const rel = spec.file || (spec.fallbackPaths && spec.fallbackPaths[0]);
  if (!rel) return null;
  return `/maps/tiled/${rel.replace(/^\//, '')}`;
}

/**
 * @param {string} mapId
 * @returns {boolean}
 */
export function supportsTiledVisual(mapId) {
  return resolveTmjUrl(mapId) != null;
}

/**
 * Les TilemapLayer ne doivent pas être ajoutés à un Container Phaser (doc officielle) :
 * ils restent sur la display list de la scène. On leur applique le même scale que `rootScale`.
 * @param {Phaser.Scene} scene
 */
export function applyTiledWorldScale(scene) {
  const sx = scene.scale.width / GAME_WIDTH;
  const sy = scene.scale.height / GAME_HEIGHT;
  for (const l of scene.tiledLayerSprites || []) {
    if (l && !l.destroyed) {
      l.setScale(sx, sy);
      l.setPosition(0, 0);
    }
  }
}

/**
 * @param {Phaser.Scene} scene
 */
export function destroyTiledVisual(scene) {
  if (scene.tiledLayerSprites?.length) {
    for (const l of scene.tiledLayerSprites) {
      if (l && !l.destroyed && typeof l.destroy === 'function') l.destroy();
    }
  }
  scene.tiledLayerSprites = [];
  if (scene.tiledPhaserMap) {
    try {
      scene.tiledPhaserMap.destroy();
    } catch {
      /* noop */
    }
    scene.tiledPhaserMap = null;
  }
  scene.registry.set('tiledMapActive', false);
}

/**
 * @param {Phaser.Scene} scene
 * @param {string} mapCacheKey
 * @param {{ name: string, texKey: string }[]} bindings
 */
function buildLayers(scene, mapCacheKey, bindings, mergedTilesets) {
  const map = scene.make.tilemap({ key: mapCacheKey });
  scene.tiledPhaserMap = map;
  if (!scene.tiledLayerSprites) scene.tiledLayerSprites = [];

  const byName = new Map(
    (mergedTilesets || []).filter((t) => t && t.name).map((t) => [t.name, t])
  );

  for (const { name, texKey } of bindings) {
    const ts = byName.get(name);
    const tw = ts?.tilewidth;
    const th = ts?.tileheight;
    const margin = ts?.margin ?? 0;
    const spacing = ts?.spacing ?? 0;
    const added =
      Number.isFinite(tw) && Number.isFinite(th) && tw > 0 && th > 0
        ? map.addTilesetImage(name, texKey, tw, th, margin, spacing)
        : map.addTilesetImage(name, texKey);
    if (!added) {
      throw new Error(
        `[tiledMapLayer] addTilesetImage a échoué pour « ${name} » (clé ${texKey}). Texture absente ou nom de tileset incohérent avec le TMJ.`
      );
    }
  }

  let depth = -11;
  for (let i = 0; i < map.layers.length; i++) {
    const ld = map.layers[i];
    if (!ld || ld.type !== 'tilelayer') continue;
    if (ld.visible === false) continue;
    if (LAYER_SKIP.test(ld.name || '')) continue;
    const layer = map.createLayer(ld.name, map.tilesets, 0, 0);
    if (!layer) continue;
    const rawOp = ld.opacity != null ? Number(ld.opacity) : 1;
    layer.setAlpha(
      Number.isFinite(rawOp) ? Math.max(0, Math.min(1, rawOp)) : 1
    );
    layer.setDepth(depth);
    // Calques redimensionnés au viewport : le culling caméra + scale peut exclure toutes les tuiles.
    layer.setSkipCull(true);
    depth += 0.5;
    scene.tiledLayerSprites.push(layer);
  }
}

/**
 * @param {Phaser.Scene} scene
 * @param {string} mapId
 * @param {() => void} [onSuccess]
 * @param {(err: Error) => void} [onFail]
 */
export function loadTiledMap(scene, mapId, onSuccess, onFail) {
  const tmjUrl = resolveTmjUrl(mapId);
  if (!tmjUrl) {
    onFail?.(new Error(`[tiledMapLayer] Aucun TMJ pour mapId=${mapId}`));
    return;
  }
  const mapCacheKey = `zs_tiled_${mapId}`;

  destroyTiledVisual(scene);
  if (scene.cache.tilemap.exists(mapCacheKey)) {
    scene.cache.tilemap.remove(mapCacheKey);
  }

  let loadFailed = false;
  const fail = (err) => {
    if (loadFailed) return;
    loadFailed = true;
    destroyTiledVisual(scene);
    onFail?.(err instanceof Error ? err : new Error(String(err)));
  };

  (async () => {
    try {
      const res = await fetch(tmjUrl);
      if (!res.ok) {
        throw new Error(`[tiledMapLayer] TMJ ${tmjUrl} : ${res.status}`);
      }
      const rawJson = await res.json();
      const merged = await mergeExternalTilesets(tmjUrl, rawJson);

      /** @type {{ name: string, texKey: string }[]} */
      const bindings = [];
      const urlToTexKey = new Map();
      let texIdx = 0;

      for (const ts of merged.tilesets || []) {
        if (!ts.image || !ts.name) continue;
        const url = ts.image.startsWith('/') ? ts.image : `/${ts.image}`;
        let texKey = urlToTexKey.get(url);
        if (!texKey) {
          texKey = `zs_ts_${mapId}_${texIdx}`;
          texIdx += 1;
          urlToTexKey.set(url, texKey);
          scene.load.image(texKey, url);
        }
        bindings.push({ name: ts.name, texKey });
      }

      const onComplete = () => {
        if (loadFailed) return;
        try {
          scene.cache.tilemap.add(mapCacheKey, {
            format: TILED_JSON_FORMAT,
            data: merged
          });
          buildLayers(scene, mapCacheKey, bindings, merged.tilesets);
          applyTiledWorldScale(scene);
          scene.registry.set('tiledMapActive', true);
          onSuccess?.();
        } catch (e) {
          fail(e instanceof Error ? e : new Error(String(e)));
        }
      };

      scene.load.once(Phaser.Loader.Events.COMPLETE, onComplete);
      scene.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => {
        fail(new Error(`[tiledMapLayer] Échec chargement : ${file?.src ?? file}`));
      });
      scene.load.start();
    } catch (e) {
      fail(e instanceof Error ? e : new Error(String(e)));
    }
  })();
}
