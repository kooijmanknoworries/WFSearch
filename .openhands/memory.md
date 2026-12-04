# WFSearch project memory

## Status
- Single-file Node app (server.js, inlined frontend), self-hosted in Docker on the devbox
  (compose.selfhost.yaml, ports 43895 LAN / 8011 for Caddy). Latest code lives on `main`.
- **Batch pause-and-resume added (frontend only):** when a big search hits the API limit
  (even with Tor exhausted → `/search` returns `rateLimited`), the batch NO LONGER stops.
  `runSearchBatch` now calls `pauseUntilApiAvailable()` — a live "pauze, hervat over mm:ss"
  banner that polls `/api/accounts` until the shared window clears, then retries the SAME
  name. First block waits only the window; repeated immediate re-blocks add a growing
  backoff floor (30s→5min, `apiBackoffMs`/`MAX_API_BACKOFF_MS`) so it never hammers
  WordFeud. "✕ Stoppen" button aborts; clicking the search button resumes (already-searched
  names are skipped via `searchedSet`). Server `/search` + Tor path unchanged.
  Verified: `node tests/e2e_pause_resume.js` (new) + `node tests/e2e_tor_speedup.js` pass;
  served HTML backslashes correct, no mojibake.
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
- Deploy on host (agent has root via `ssh host`): `ssh host 'cd ~/WFSearch && git pull &&
  docker compose -f compose.selfhost.yaml up -d --build'` then verify with
  `ssh host 'docker ps | grep wfsearch'` / `curl http://192.168.1.85:43895/`.

## Notes
- Run local: `TOR_ENABLED=0 DATA_DIR=/tmp/wfsdata node server.js` (port 8011). E2E:
  `node tests/e2e_tor_speedup.js` (Tor path) and `node tests/e2e_pause_resume.js` (pause/resume).
  The pause/resume test extracts the REAL `pauseUntilApiAvailable`/`runSearchBatch` fns out of
  server.js by line range into a `new Function(...)` closure — if you move those fns, update the
  `slice(a,b)` line numbers (it fails loudly on drift).
- Inlined HTML gotcha: double backslashes in source; NO backticks inside the template literal
  (a `node --check` does NOT catch a stray backtick in a comment inside the HTML template — the
  server fails at RUNTIME with "Unexpected identifier"). Verify the SERVED html
  (`curl localhost:8011/`) not just source. File edits must stay valid UTF-8.
