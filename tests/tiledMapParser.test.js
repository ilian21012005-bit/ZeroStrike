/**
 * Parseur Tiled serveur — aligné avec dist2.tmj.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mapDataForSocket } from '../server/models/maps/Maps.js';
import { parseTiledMapFile, resolveTiledMapPath } from '../server/models/maps/tiledMapParser.js';

describe('tiledMapParser', () => {
  it('parse dist2.tmj → mapData + mapDataForSocket inclut Tiled', () => {
    const abs = resolveTiledMapPath('dist2.tmj');
    const d = parseTiledMapFile(abs, {
      mapId: 'dist2',
      tiledMapPath: '/maps/tiled/tilesets/dist2.tmj',
    });
    assert.equal(d.mapId, 'dist2');
    assert.equal(d.tiledNativeRender, true);
    assert.ok(Array.isArray(d.walls) && d.walls.length > 0);
    assert.equal(d.bombSites.length, 2);

    const sock = mapDataForSocket('dist2', d, d.walls);
    assert.equal(sock.tiledNativeRender, true);
    assert.ok(sock.tiledMapPath.endsWith('dist2.tmj'));
    assert.ok(sock.freeCells.length > 100);
  });
});
