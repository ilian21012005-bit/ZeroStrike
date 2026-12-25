import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

test('nipplejs v1 expose create() (import ESM)', async () => {
  const prevWindow = globalThis.window;
  globalThis.window = {
    scrollX: 0,
    scrollY: 0,
    addEventListener() {},
    removeEventListener() {},
  };
  try {
    const mod = await import('nipplejs');
    const nipplejs = mod.default;
    assert.equal(typeof nipplejs?.create, 'function');
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }
  }
});

test('GameController utilise la signature nipplejs v1 (evt.data)', () => {
  const controllerPath = resolve(
    import.meta.dirname,
    '../client-mobile/js/controllers/GameController.js'
  );
  const source = readFileSync(controllerPath, 'utf8');

  assert.doesNotMatch(source, /leftStick\.on\(\s*'move'\s*,\s*\(\s*evt\s*,\s*data\s*\)/);
  assert.doesNotMatch(source, /rightStick\.on\(\s*'move'\s*,\s*\(\s*evt\s*,\s*data\s*\)/);
  assert.match(source, /leftStick\.on\(\s*'move'\s*,\s*\(\s*evt\s*\)\s*=>\s*\{\s*const data = evt\?\.data;/);
  assert.match(source, /rightStick\.on\(\s*'move'\s*,\s*\(\s*evt\s*\)\s*=>\s*\{\s*const data = evt\?\.data;/);
});
