# WFSearch project memory

## Status
- Single-file Node app (server.js, inlined frontend), self-hosted in Docker on the devbox
  (compose.selfhost.yaml, ports 43895 LAN / 8011 for Caddy). Latest code lives on `main`.
- **Multi-select batch search added:** both name menus are now multi-select (checkbox per name,
  per group, "Selecteer alles"). A green bar shows the count and a "Zoek geselecteerd" button
  runs the union of both menus' selections as ONE batch via the shared
  `runSearchBatch(baseNames, yearsOnly)` engine (old inline handler extracted, unchanged).
  Verified: e2e tor test passes, served HTML backslashes correct, real WordFeud batch search
  found a profile in the browser.
- GitHub default branch is `feature/improvements` but it is STALE (strictly behind `main`);
  work and push on `main`.

## Decisions
- Direct item click toggles multi-select AND sets `.value`/fires "change" so the single-name
  "Zoek Alle" flow and the left menu's gallery letter-filter are unchanged. Group /
  "Selecteer alles" checkboxes are bulk-only (no .value/change). "✕ Wis keuze" clears the
  multi-selection.
- No new API: multi-search reuses the existing per-name `/search` batch loop (server unchanged).
- No package.json / version bump / GitHub release for this repo — its "ship" flow is push to
  main + `docker compose up -d --build` on the host (see AGENTS.md). No CHANGELOG.

## Open
- Deploy on host: `cd ~/WFSearch && git pull && docker compose -f compose.selfhost.yaml up -d --build`
  (the agent sandbox cannot reach the host; the user runs this, or is given the command).

## Notes
- Run local: `TOR_ENABLED=0 DATA_DIR=/tmp/wfsdata node server.js` (port 8011). E2E:
  `node tests/e2e_tor_speedup.js`.
- Inlined HTML gotcha: double backslashes in source; NO backticks inside the template literal;
  verify the SERVED html (`curl localhost:8011/`) not just source. File edits must stay valid UTF-8.
