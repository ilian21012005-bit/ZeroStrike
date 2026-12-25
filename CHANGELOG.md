# Changelog

All notable changes to **Zero Strike** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-25

### Added

- **Authoritative 60 TPS Multiplayer Engine (`GameEngine` / `GameApp`)**: up to 40 LAN players with Search & Destroy (bomb plant/defuse, loss-streak economy, overtime) and Deathmatch modes, presets (`FUN`, `COMPETE`, `DEMO_BUT`, `CUSTOM`), hero roster & domain barriers, and power-ups.
- **Big-Screen Display (`client-display`, Phaser 3 + Vite)**: lobby QR & room code, delta-compressed 30 Hz state updates, HUD top-bar avatars, kill feed, multikill audio, and optional `DISPLAY_PASSWORD` gate.
- **Mobile Controller (`client-mobile`, Nipple.js + Vite)**: dual touch joysticks, buy/hero overlay, contextual plant/defuse/reload actions, haptic feedback, and session auto-rejoin.
- **SQLite Leaderboard (`sql.js`) & REST/Metrics API**: persistent player stats, rate-limited `/api/leaderboard`, `/api/metrics`, `/health`, and optional Giphy/RandomUser server proxies.
- **Automated Test Suite & CI**: 170+ Node native unit & security hardening tests, Playwright HTTP smoke suite, and GitHub Actions CI (`actions/setup-node@v7`).

### Security & Hardening

- **WebSocket / Socket.IO Dependencies (PR #25)**: bumped `ws` (`8.18.3` → `8.23.4`), `engine.io` (`6.6.5` → `6.6.13`), `engine.io-client` (`6.6.4` → `6.6.9`), and `socket.io-adapter` (`2.5.6` → `2.5.9`) to remediate **CVE-2026-48779** (OOM DoS via tiny WebSocket fragments) and **CVE-2026-45736** (uninitialized memory disclosure in `websocket.close()`).
- **Physics & Input Validation**: enforced `Number.isFinite` on `input_move` angle/force in `MobileController`, `GameEngine`, and `PlayerService` to block `Infinity`/`-Infinity`/`NaN` velocity/coordinate poisoning.
- **Prototype Pollution & Exploit Guards**: guarded weapon/hero/vote lookups with `Object.hasOwn`, filtered `__proto__`/`constructor`/`prototype` in `applyDisplayStateDelta`, and prevented duplicate `join_game` payloads from overwriting active players mid-match.
- **Auth, Crypto & DoS Protections**: replaced `Math.random()` room codes with `crypto.randomInt`, enforced constant-time SHA-256 comparison (`crypto.timingSafeEqual`) for `DISPLAY_PASSWORD` and `METRICS_TOKEN`, enforced `ensureDisplayHost` on `update_settings`, throttled `player_ready`, `ping`, repeated `force=0` stops, and display control events, capped Socket.IO `maxHttpBufferSize` at 128 KiB, added HTTP security headers + 5s `AbortSignal.timeout` on external proxy fetches, and clamped leaderboard limits strictly to `[1, 100]`.
- **Lifecycle & Memory Leak Fixes**: bounded disconnected `_sessions` cache (max 100 + expired pruning), cancelled dangling `respawn:<id>` timers on disconnect/kick and `map_reveal_start_round` on `forceBackToLobby`, cancelled all scheduler handles on graceful shutdown, and prevented secondary display tab disconnects from triggering match abort when another display remains connected.
- **Client Avatar Defense-in-Depth**: strictly validated `data:image/(png|jpeg|webp);base64,...` data URLs on both display HUD and mobile client before assigning `img.src` or CSS `backgroundImage`.
