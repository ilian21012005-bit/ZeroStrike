import { test, expect } from '@playwright/test';

test('GET /health — service joignable et en-têtes sécurité présents', async ({ request }) => {
  const res = await request.get('/health');
  expect(res.status()).toBe(200);
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  expect(res.headers()['x-frame-options']).toBe('SAMEORIGIN');
  expect(res.headers()['referrer-policy']).toBe('no-referrer');
  expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(res.headers()['content-security-policy']).toContain("script-src 'self'");
  expect(res.headers()['x-powered-by']).toBeUndefined();
  const body = await res.json();
  expect(body).toMatchObject({ ok: true, service: 'zero-strike' });
});
