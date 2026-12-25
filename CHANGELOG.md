# Changelog

All notable changes to **Zero Strike** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.1] - 2026-12-25

### Fixed
- **Mobile Joystick Compatibility (`client-mobile`, `tests/`)**: Migrated `GameController.js` to the `nipplejs` v1 event signature (`evt.data`) and added regression tests in `tests/nipplejsCompat.test.js` (`#41`).
- **Documentation Links (`docs/`)**: Fixed internal documentation links in `docs/AUDIT_TECHNIQUE.md` and `docs/MAINTENANCE.md` (`#41`).

### Added
- **Security Policy & README Badges**: Added root `SECURITY.md` disclosure policy and live CI/Release badges in `README.md` (`#41`).

### Changed
- **Dev Dependencies**: Upgraded `pptxgenjs` (`3.12.0` → `4.0.1`, superseding `#14`) with verified `soutenance:pptx` generation; held `vite` on `7.3.8`.

## [1.0.0] - 2026-12-25

### Added

- **Authoritative 60 TPS Multiplayer Engine (`GameEngine` / `GameApp`)**: up to 40 LAN players with Search & Destroy (bomb plant/defuse, loss-streak economy, overtime) and Deathmatch modes, presets (`FUN`, `COMPETE`, `DEMO_BUT`, `CUSTOM`), hero roster & domain barriers, and power-ups.
- **Big-Screen Display (`client-display`, Phaser 3 + Vite)**: lobby QR & room code, delta-compressed 30 Hz state updates, HUD top-bar avatars, kill feed, multikill audio, and optional `DISPLAY_PASSWORD` gate.
- **Mobile Controller (`client-mobile`, Nipple.js + Vite)**: dual touch joysticks, buy/hero overlay, contextual plant/defuse/reload actions, haptic feedback, and session auto-rejoin.
- **SQLite Leaderboard (`sql.js`) & REST/Metrics API**: persistent player stats, rate-limited `/api/leaderboard`, `/api/metrics`, `/health`, and optional Giphy/RandomUser server proxies.
- **Automated Test Suite, CI & Release Workflow**: 170+ Node native unit & security hardening tests, Playwright HTTP smoke suite, SHA-pinned GitHub Actions CI (`actions/checkout@v7.0.1`, `actions/setup-node@v7.2.0`, `actions/upload-artifact@v7.0.2`), and idempotent `.github/workflows/release.yml` (tag/`package.json` version parity check, `ZeroStrike-v<version>-dist.tar.gz` distribution tarball, `CHECKSUMS.sha256`).
- **Licensing & Documentation (PR #38)**: added MIT `LICENSE`, third-party attribution file `NOTICE.md` (Kenney CC0 and assets), removed bulky unused PPTX files and obsolete `scripts/process-dalle.mjs`, and fixed `docs/AUDIT_TECHNIQUE.md` links across documentation.

### Changed

- **Kenney Assets Deduplication (PR #39)**: verified SHA-256 identity with `maps/tiled/images/`, repointed `maps/tiled/tilesets/{chadigo,dist2,maven}.tsx`, and removed 3 duplicate packs (`-1 328` files, `-7,15 Mio` apparent). Kept `vendor/kenney/kenney_scribble-dungeons/` intact.
- **WebP Asset Optimization (PR #39)**: converted 5 oversized PNGs (`preview-ascension`, `preview-chadigo`, `preview-dist2`, `preview-Maven`, `menu-zerostrike-bg`) to WebP (`-95,5 %`, `-36,81 Mio`, from `38,57 Mio` to `1,75 Mio`) with identical dimensions and updated all client references.
- **Dependency Consolidation (PR #39)**: consolidated non-breaking dependency updates (`dotenv@17.4.2`, `sharp@0.35.6`, `sql.js@1.17.0`, `express@4.22.3`, `express-rate-limit@8.7.6`, `vite@7.3.8`, `esbuild@0.28.2`, `socket.io-parser@4.2.8`, `body-parser@1.20.9`, `postcss@8.5.35`, `nanoid@3.3.20`, `ip-address@10.7.8`, `qs@6.16.3`, `proxy-addr@2.0.8`, `source-map-js@1.3.0`, `concurrently@9.2.5`, `shell-quote@1.12.0`). Held back `vite@8.0.10` (`#16`) on `vite@7.3.8` due to critical `npm audit` advisories affecting `vite 8.0.0 - 8.1.6`.

### Security & Hardening

- **CI Supply-Chain Hardening**: pinned all actions in `ci.yml` and `release.yml` to verified 40-char commit SHAs (`actions/checkout@v7.0.1`, `actions/setup-node@v7.2.0`, `actions/upload-artifact@v7.0.2`), enforced `persist-credentials: false`, least-privilege `permissions: contents: read` (scoped `contents: write` only on the `release` job), and `env:` indirection to avoid `${{ }}` script injection.
- **WebSocket / Socket.IO Dependencies (PR #25)**: bumped `ws` (`8.18.3` → `8.23.4`), `engine.io` (`6.6.5` → `6.6.13`), `engine.io-client` (`6.6.4` → `6.6.9`), and `socket.io-adapter` (`2.5.6` → `2.5.9`) to remediate **CVE-2026-48779** (OOM DoS via tiny WebSocket fragments) and **CVE-2026-45736** (uninitialized memory disclosure in `websocket.close()`).
- **Physics & Input Validation**: enforced `Number.isFinite` on `input_move` angle/force in `MobileController`, `GameEngine`, and `PlayerService` to block `Infinity`/`-Infinity`/`NaN` velocity/coordinate poisoning.
- **Prototype Pollution & Exploit Guards**: guarded weapon/hero/vote lookups with `Object.hasOwn`, filtered `__proto__`/`constructor`/`prototype` in `applyDisplayStateDelta`, and prevented duplicate `join_game` payloads from overwriting active players mid-match.
- **Auth, Crypto & DoS Protections**: replaced `Math.random()` room codes with `crypto.randomInt`, enforced constant-time SHA-256 comparison (`crypto.timingSafeEqual`) for `DISPLAY_PASSWORD` and `METRICS_TOKEN`, enforced `ensureDisplayHost` on `update_settings`, throttled `player_ready`, `ping`, repeated `force=0` stops, and display control events, capped Socket.IO `maxHttpBufferSize` at 128 KiB, added HTTP security headers + 5s `AbortSignal.timeout` on external proxy fetches, and clamped leaderboard limits strictly to `[1, 100]`.
- **Lifecycle & Memory Leak Fixes**: bounded disconnected `_sessions` cache (max 100 + expired pruning), cancelled dangling `respawn:<id>` timers on disconnect/kick and `map_reveal_start_round` on `forceBackToLobby`, cancelled all scheduler handles on graceful shutdown, and prevented secondary display tab disconnects from triggering match abort when another display remains connected.
- **Client Avatar Defense-in-Depth**: strictly validated `data:image/(png|jpeg|webp);base64,...` data URLs on both display HUD and mobile client before assigning `img.src` or CSS `backgroundImage`.
