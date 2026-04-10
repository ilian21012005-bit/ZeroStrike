/**
 * Vérifie que les grilles S&D générées se parsent correctement (sites, spawns 20v20).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAP_LIST, parseGrid } from '../server/models/Maps.js';

const GRID_ROWS = 45;
const GRID_COLS = 80;
/** Marge pour 20 joueurs par équipe + dispersion */
const MIN_SPAWN_PER_TEAM = 40;

describe('Maps — grilles générées (80×45)', () => {
  for (const m of MAP_LIST) {
    it(`${m.id}: dimensions, sites A/B, zones de spawn`, () => {
      const grid = m.grid;
      assert.equal(grid.length, GRID_ROWS, 'nombre de lignes');
      assert.ok(grid.every((row) => row.length === GRID_COLS), 'largeur uniforme 80');

      const d = parseGrid(grid);
      assert.equal(d.bombSites.length, 2);
      const siteIds = [...d.bombSites.map((b) => b.id)].sort().join('');
      assert.equal(siteIds, 'AB');

      assert.ok(
        d.spawnCTPoints.length >= MIN_SPAWN_PER_TEAM,
        `spawn DEF (CT): ${d.spawnCTPoints.length} < ${MIN_SPAWN_PER_TEAM}`
      );
      assert.ok(
        d.spawnTPoints.length >= MIN_SPAWN_PER_TEAM,
        `spawn ATT (T): ${d.spawnTPoints.length} < ${MIN_SPAWN_PER_TEAM}`
      );

      assert.ok(d.walls.length > 200, 'murs/obstacles présents');
      assert.equal(d.width, 1920);
      assert.equal(d.height, 1080);
    });
  }
});
