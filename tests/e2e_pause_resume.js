// e2e test: verifies the new PAUSE-AND-RESUME batch behavior (frontend logic
// in server.js). Scenario the user reported: a big search hits the API limit
// after a couple hundred results, and — even via Tor — the block persists.
// Old behavior STOPPED the whole batch. New behavior PAUSES (live countdown)
// until the API is available again, then RESUMES the same name and finishes.
//
// We extract the REAL functions from server.js (pauseUntilApiAvailable +
// runSearchBatch, plus their shared `let` state) into one harness closure and
// stub the DOM/network to simulate the WordFeud limit window. abortBatch,
// d_ipLimitedUntil and apiBackoffMs are `let`-scoped, so they are exposed
// through the harness's getters/setters rather than redefined.
//   S1: block mid-batch (Tor exhausted), window clears after ~1s -> the batch
//       pauses, then resumes the SAME name and completes ALL names (no stop).
//   S2: "Stoppen" while paused aborts cleanly, keeps the found count, and the
//       banner offers to resume.
// Exits 0 on success, 1 on failure.
import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const src = fs.readFileSync(new URL("../server.js", import.meta.url), "utf8");
const L = src.split("\n");
function slice(a, b) { return L.slice(a - 1, b).join("\n"); }
const stateDecl = slice(874, 885); // searching/d_*/abortBatch/backoff/sleep/ipLimited
const pauseFn   = slice(924, 947); // pauseUntilApiAvailable
const batchFn   = slice(953, 1052); // runSearchBatch
if (!stateDecl.includes("function sleep") || !pauseFn.includes("pauseUntilApiAvailable")
    || !batchFn.includes("runSearchBatch")) {
  console.error("FAIL  could not locate functions in server.js (line drift?)");
  process.exit(1);
}

// ---- global stubs (DOM + network) shared by the extracted code -----------
const els = {};
function el(id) {
  if (!els[id]) els[id] = {
    id, style: {}, className: "", innerHTML: "", textContent: "",
    onclick: null, disabled: false, value: "",
    classList: { add() {}, remove() {} },
  };
  return els[id];
}
global.document = {
  getElementById: el,
  querySelector: () => el("qs"),
  querySelectorAll: () => [],
};
global.showToast = () => {};
global.renderGallery = () => {};
global.markMenuOptions = () => {};
global.updateLookupBar = () => {};
global.renderSearchBtnState = () => {};
global.saveSearched = () => {};
global.lastApiError = null;
global.normName = (s) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");
global.searchedSet = new Set();
global.searchBtn = el("searchBtn");
global.multiSearchBtn = el("multiSearchBtn");
global.d_torEnabled = true;
global.d_accounts = [];
global.dutchNames = {};
global.popularNames = [];
global.letterDropdown = { value: "", root: { addEventListener() {} } };
// searchUser + refreshAccounts are swapped per scenario via globalThis.

// One harness: stub locals + real `let` state + the real functions + accessors
// for the `let`-scoped fields the scenarios need to drive.
const H = new Function("runSearchBatch", "pauseUntilApiAvailable", "stateDecl", "batchFn", `
  ${stateDecl}
  ${pauseFn}
  ${batchFn}
  return {
    run: runSearchBatch,
    get abortBatch() { return abortBatch; },
    set abortBatch(v) { abortBatch = v; },
    get ipUntil() { return d_ipLimitedUntil; },
    set ipUntil(v) { d_ipLimitedUntil = v; },
    get backoff() { return apiBackoffMs; },
    set backoff(v) { apiBackoffMs = v; },
  };
`);
const h = H(null, null, stateDecl, batchFn);

let failures = 0;
function check(name, cond, extra = "") {
  console.log("  " + (cond ? "PASS" : "FAIL") + "  " + name + (extra ? "   " + extra : ""));
  if (!cond) failures++;
}

// ---- S1: block at name 250, Tor exhausted, window clears after ~1.2s ----
{
  global.searchedSet = new Set();
  h.ipUntil = 0; h.abortBatch = false; h.backoff = 30 * 1000;
  const calls = [];
  let blocked250 = false;
  globalThis.searchUser = async (name) => {
    const i = Number(name.slice(1));
    calls.push(name);
    if (i === 250 && !blocked250) {
      blocked250 = true;
      h.ipUntil = Date.now() + 1200; // shared limit window (Tor exhausted)
      setTimeout(() => { h.ipUntil = 0; }, 1200); // server probe clears it
      return -3; // API exhausted — even via Tor, for THIS call
    }
    return 0; // not found, but processed fine (retry after the window gets through)
  };
  globalThis.refreshAccounts = async () => {};
  const t0 = Date.now();
  await h.run(["N1", "N2", "N3", "N249", "N250", "N251", "N252", "N253", "N254"], false);
  const dt = Date.now() - t0;
  console.log("-- S1: block mid-batch, pause, auto-resume, finish all --");
  check("searched ALL names (paused, did NOT stop)", calls.length === 10, "calls=" + calls.length);
  check("name 250 retried exactly once after the window cleared", calls.filter(n => n === "N250").length === 2, JSON.stringify(calls));
  check("later names 251-254 reached after resume", ["N251","N252","N253","N254"].every(n => calls.includes(n)));
  check("it actually paused (took >= the window)", dt >= 1100, dt + "ms");
  check("first block waited only the window, not the 30s backoff", dt < 2500, dt + "ms");
}

// ---- S2: "Stoppen" while paused aborts, keeps found, offers resume -------
{
  global.searchedSet = new Set();
  h.ipUntil = Date.now() + 60000; // long window -> stays paused
  h.abortBatch = false; h.backoff = 30 * 1000;
  const calls = [];
  let first = true;
  globalThis.searchUser = async (name) => {
    calls.push(name);
    if (name === "B2" && first) { first = false; return -3; }
    return 0;
  };
  globalThis.refreshAccounts = async () => {};
  setTimeout(() => { h.abortBatch = true; }, 800); // user clicks Stoppen
  const t0 = Date.now();
  await h.run(["B1", "B2", "B3", "B4", "B5"], false);
  const dt = Date.now() - t0;
  console.log("-- S2: Stoppen while paused -> abort, keep found, resumable --");
  check("did NOT continue past the paused name", !calls.includes("B3"), JSON.stringify(calls));
  check("honored the abort quickly", dt < 3000, dt + "ms");
  check("banner offers to resume", /hervat|gestopt/i.test(els["searchBanner"].innerHTML), els["searchBanner"].innerHTML.slice(0, 90));
}

console.log(failures ? "\nRESULT: " + failures + " check(s) FAILED" : "\nRESULT: all checks passed");
process.exit(failures ? 1 : 0);
