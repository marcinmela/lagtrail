# ADR 003: CSP and Tauri permissions

- **Status:** accepted (S01, 2026-12-12)
- **Relates to:** DESIGN §15

## Context

DESIGN §15 requires a strict CSP in the WebView and an allowlist of commands. Mantine injects a
`<style>` element with the theme's CSS variables, so `style-src 'self'` without exceptions breaks the
appearance.

## Options for styles

1. `style-src 'self' 'unsafe-inline'`: works right away; injected CSS does not execute code.
2. A nonce for Mantine styles (`getStyleNonce`): Tauri adds a nonce to tags in the HTML, but does not
   expose it conveniently to elements created at run time.
3. A static file with the CSS variables (`withCssVariables={false}`): more code with every theme
   change.

## Decision

- CSP in `app/src-tauri/tauri.conf.json`:
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;`
  `font-src 'self'; connect-src ipc: http://ipc.localhost; object-src 'none'; base-uri 'none';`
  `form-action 'none'; frame-src 'none'`. **Scripts without exceptions** (no `unsafe-inline`
  and no `unsafe-eval`); the only exception is for styles (option 1).
- `freezePrototype: true`. **Amended in S11 ([ADR 015](015-ui-bridge-and-app-shell.md) §9): off**,
  because ECharts 6 cannot load with a frozen `Object.prototype` (ADR 006). The CSP is unchanged.
- **Permissions:** `build.rs` declares the app's commands (`AppManifest::commands`), so every
  command requires an explicit `allow-<name>` in `capabilities/default.json` (since S11: in
  `capabilities/<module>.json`, and `build.rs` finds the commands itself; ADR 015 §2). The `main` window has
  only `allow-i18n-catalog`; **no** `core:*` or plugin permissions (the UI does not use them).
- No `devCsp`: in `tauri dev` mode the page comes from the Vite server. The CSP is checked on the
  built app (`npm run tauri build -- --debug`).

## Consequences

- A new command without a capabilities entry is rejected at run time; this is intentional.
- If the injected styles are ever eliminated (option 2 or 3), `'unsafe-inline'` can be removed.
- External resources (fonts, images, APIs) are blocked; every external service (§15) goes through
  the Rust core, not through the WebView.
