import crypto from "node:crypto";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { TOR_ENABLED, ensureTor, torSearch, torProfile, torStatus } from "./tor.js";

const PORT = Number(process.env.PORT) || 8011;
const WF_BASE = process.env.WF_BASE_URL || "https://api.wordfeud.com";

const HTML = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>WordFeud Gallery</title>
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,-apple-system,sans-serif;background:#f0f2f5;color:#1a1a2e;min-height:100vh;padding:2rem}
  .container{max-width:1200px;margin:0 auto}
  .header{text-align:center;margin-bottom:2rem}
  h1{font-size:1.8rem;margin-bottom:.25rem}
  .sub{color:#666;font-size:.9rem;margin-bottom:1rem}
  .search-box{max-width:600px;margin:0 auto 2rem}
  textarea{width:100%;height:120px;padding:.75rem 1rem;border:2px solid #dde;border-radius:8px;font-size:1rem;font-family:inherit;outline:none;resize:vertical;transition:border .2s}
  textarea:focus{border-color:#5b5}
  .select-row{display:flex;gap:.75rem;margin-top:.75rem;margin-bottom:.75rem}
  .cdd{flex:1;position:relative}
  .cdd-btn{padding:.75rem;border:2px solid #dde;border-radius:8px;font-size:1rem;font-family:inherit;background:#fff;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:.5rem}
  .cdd.open .cdd-btn,.cdd-btn:focus{border-color:#5b5;outline:none}
  .cdd-btn .cdd-label{flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#333}
  .cdd-btn .cdd-label.placeholder{color:#999}
  .cdd-btn .cdd-caret{color:#888;font-size:.8rem}
  .cdd-panel{position:absolute;top:calc(100% + 4px);left:0;right:0;background:#fff;border:2px solid #dde;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:60;max-height:360px;display:flex;flex-direction:column;overflow:hidden}
  .cdd-panel[hidden]{display:none!important}
  .cdd-search-wrap{padding:.5rem;border-bottom:1px solid #eee}
  .cdd-search{width:100%;box-sizing:border-box;padding:.5rem .6rem;border:1px solid #dde;border-radius:6px;font-size:.9rem;font-family:inherit;outline:none}
  .cdd-search:focus{border-color:#5b5}
  .cdd-list{overflow-y:auto;max-height:300px;padding:.25rem 0}
  .cdd-group{padding:.45rem .9rem .2rem;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#999;position:sticky;top:0;background:#fff}
  .cdd-group.cdd-all{background:#f1fff1;color:#2e7d32}
  .cdd-group .ms-toggle{display:inline-flex;align-items:center;gap:.25rem}
  .cdd-item{padding:.45rem .9rem;font-size:.95rem;cursor:pointer;color:#333}
  .cdd-item:hover{background:#f2f8f2}
  .cdd-item.sel{background:#e8f5e9}
  .cdd-item .cdd-check{display:inline-block;width:1.35em;text-align:center;flex:0 0 auto;color:transparent;font-weight:700}
  .cdd-item.sel .cdd-check{color:#2e7d32}
  .cdd-item.sel{color:#1b5e20;font-weight:600}
  .cdd-group .ms-toggle{font-size:.78rem;cursor:pointer;text-transform:none;letter-spacing:0;user-select:none}
  .cdd-group .ms-toggle:hover{color:#4a4}
  .cdd-group .ms-toggle input{vertical-align:middle;margin-right:.25rem;accent-color:#4a4}
  .multi-select-bar{display:flex;align-items:center;gap:.5rem;margin-top:.6rem;padding:.55rem .8rem;background:#e8f5e9;border:1px solid #a5d6a7;border-radius:8px;font-size:.88rem;color:#2e7d32}
  .multi-select-bar.hidden{display:none}
  .multi-select-bar .ms-count{font-weight:700}
  .multi-select-bar .ms-actions{margin-left:auto;display:flex;gap:.4rem}
  .multi-select-bar .ms-actions button{padding:.35rem .7rem;border:none;border-radius:6px;font-size:.8rem;font-weight:600;cursor:pointer;flex:0 0 auto;white-space:nowrap;background:#fdecea;color:#c62828}
  .multi-select-bar .ms-actions button:hover{background:#f9d8d5}
  .multi-select-bar .ms-btns{display:flex;gap:.5rem;align-items:center}
  #multiSearchBtn{background:#2e7d32;color:#fff;padding:.75rem 1rem;font-size:.95rem;flex:0 0 auto;white-space:nowrap}
  #multiSearchBtn:hover{background:#256428}
  #multiSearchBtn:disabled{opacity:.6;cursor:wait}
  .btn-row{display:flex;gap:.75rem}
  button{flex:1;padding:.75rem;border:none;border-radius:8px;font-size:1rem;font-weight:600;cursor:pointer;transition:background .2s}
  #searchBtn{background:#4a4;color:#fff}
  #searchBtn:hover{background:#393}
  #searchBtn:disabled{opacity:.6;cursor:wait}
  #searchBtn.locked{background:#c62828;color:#fff;opacity:1;cursor:not-allowed;font-weight:600}
  #searchBtn.locked:hover{background:#b71c1c}
  #clearBtn{background:#e74c3c;color:#fff}
  #clearBtn:hover{background:#c0392b}
  .stats{text-align:center;color:#666;font-size:.9rem;margin-bottom:1rem}
  .gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:1.5rem}
  .card{background:#fff;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.06);overflow:hidden;text-align:center;transition:transform .2s;position:relative}
  .card:hover{transform:translateY(-2px)}
  .card .remove-btn{position:absolute;top:8px;right:8px;z-index:3;width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;border:none;cursor:pointer;font-size:18px;display:flex;align-items:center;justify-content:center;transition:background .2s}
  .card .remove-btn:hover{background:rgba(231,76,60,.9)}
  .card .invite-btn{position:absolute;top:8px;left:8px;z-index:3;padding:6px 10px;border-radius:6px;background:rgba(255,255,255,.92);color:#555;border:1px solid #ddd;cursor:pointer;font-size:13px;display:flex;align-items:center;gap:4px;transition:background .2s,color .2s}
  .card .invite-btn:hover{background:rgba(76,175,80,.12)}
  .card .invite-btn.invited{background:rgba(76,175,80,.15);color:#2e7d32;border-color:#4caf50;opacity:1}
  .card.invited{border:2px solid #4caf50}
  .card img{width:100%;aspect-ratio:1/1;object-fit:cover;display:block}
  .card .avatar-ph{width:100%;aspect-ratio:1/1;background:#eee;display:flex;align-items:center;justify-content:center;font-size:3rem;font-weight:700;color:#bbb;display:block}
  .card .info{padding:1rem}
  .card .name{font-size:1.1rem;font-weight:700;margin-bottom:.25rem}
  .card .name.searched{color:#e74c3c}
  .cdd-item.searched{color:#e74c3c;font-weight:600}
  .lookup-bar{margin-top:.5rem;padding:.4rem .7rem;border-radius:6px;font-size:.85rem;display:flex;align-items:center;gap:.4rem;background:#eef;color:#335}
  .lookup-bar .mark{font-size:1rem}
  .card .id{color:#888;font-size:.8rem}
  .card .age{color:#4a4;font-size:.85rem;margin-top:.35rem;font-weight:600}
  .card .date{color:#999;font-size:.75rem;margin-top:.25rem}
  .empty{text-align:center;padding:3rem;color:#999;font-size:1.1rem}
  .toast{position:fixed;bottom:2rem;left:50%;transform:translateX(-50%);background:#333;color:#fff;padding:.75rem 1.5rem;border-radius:8px;font-size:.9rem;opacity:0;transition:opacity .3s;pointer-events:none}
  .toast.show{opacity:1}
  .gallery-nav{display:flex;gap:.5rem;align-items:center;margin-top:1rem;flex-wrap:wrap;padding:.75rem;background:#f8f8f8;border-radius:8px}
  .gallery-nav input{padding:.4rem .6rem;border:1px solid #ddd;border-radius:6px;font-size:.85rem;flex:1;min-width:150px}
  .gallery-nav button{padding:.4rem .8rem;border:none;border-radius:6px;cursor:pointer;font-size:.8rem;font-weight:600}
  .gallery-list{display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.5rem}
  .gallery-chip{padding:.3rem .7rem;background:#e8e8e8;border-radius:20px;font-size:.8rem;cursor:pointer;display:flex;gap:.4rem;align-items:center}
  .gallery-chip:hover{background:#ddd}
  .gallery-chip.active{background:#4a4;color:#fff}
  .gallery-chip .del{color:#c44;font-weight:700;font-size:.9rem}
  .gallery-chip.active .del{color:#fcc}
  .search-banner{margin-top:1rem;padding:.75rem 1rem;border-radius:8px;font-size:.85rem;display:flex;gap:1rem;flex-wrap:wrap;align-items:center}
  .search-banner.ok{background:#e8f5e9;color:#2e7d32;border:1px solid #a5d6a7}
  .search-banner.err{background:#ffebee;color:#c62828;border:1px solid #ef9a9a}
  .search-banner.wait{background:#fff3e0;color:#e65100;border:1px solid #ffcc80}
  .search-banner .stat{font-weight:600}
  .search-banner .abort-pause{margin-left:auto;font-size:.8rem;font-weight:700;padding:.35rem .75rem;border-radius:6px;border:1px solid #e65100;background:#fff;color:#e65100;cursor:pointer}
  .search-banner .abort-pause:hover{background:#fbe9e7}
  .age-filter{display:flex;gap:.5rem;align-items:center;margin-top:.75rem;padding:.6rem .75rem;background:#fff8e1;border:1px solid #ffe082;border-radius:8px;flex-wrap:wrap}
  .age-filter label{font-size:.8rem;font-weight:600;color:#5d4037}
  .age-filter input{width:60px;padding:.3rem .4rem;border:1px solid #ddd;border-radius:4px;font-size:.8rem;text-align:center}
  .age-filter input:focus{outline:none;border-color:#4a4}
  .age-filter .toggle{font-size:.75rem;color:#888;margin-left:.5rem}
  .account-panel{margin-top:1rem;padding:.85rem 1rem;background:#eef4ff;border:1px solid #cfe0ff;border-radius:10px}
  .account-panel h3{margin:0 0 .6rem;font-size:.95rem;color:#1a237e;display:flex;align-items:center;gap:.4rem}
  .account-panel h3 .hint{font-weight:400;font-size:.72rem;color:#668}
  .account-list{display:flex;flex-direction:column;gap:.4rem}
  .account-row{display:flex;align-items:center;gap:.5rem;padding:.45rem .6rem;background:#fff;border:1px solid #dde4f5;border-radius:8px;flex-wrap:wrap}
  .account-row.active{border-color:#4a4;background:#f1fff1;box-shadow:0 0 0 1px #4a4 inset}
  .account-dot{width:11px;height:11px;border-radius:50%;flex:0 0 auto}
  .account-dot.on{background:#43a047}
  .account-dot.off{background:#e57373}
  .account-info{flex:1;min-width:140px}
  .account-info .lbl{font-weight:700;font-size:.9rem;display:flex;align-items:center;gap:.35rem}
  .account-info .mail{font-size:.74rem;color:#778}
  .account-info .tag{font-size:.68rem;font-weight:700;color:#2e7d32;background:#e8f5e9;border-radius:4px;padding:1px 5px}
  .account-btns{display:flex;gap:.35rem;align-items:center}
  .account-btns button{font-size:.78rem;padding:.32rem .55rem;border-radius:6px;border:1px solid #c9d4ee;background:#f7f9ff;color:#335;cursor:pointer}
  .account-btns button:hover{background:#eef3ff}
  .account-btns button.go{background:#2e7d32;border-color:#2e7d32;color:#fff}
  .account-btns button.go:hover{background:#256428}
  .account-btns button.del{color:#c62828;border-color:#f2b8b8;background:#fff}
  .account-btns button.del:hover{background:#ffecec}
  .account-btns .busy{font-size:.72rem;color:#e67e22;animation:spin 1s linear infinite;display:inline-block}
  @keyframes spin{to{transform:rotate(360deg)}}
  .account-add{display:flex;gap:.4rem;margin-top:.6rem;flex-wrap:wrap}
  .account-add input{flex:1;min-width:120px;padding:.42rem .5rem;border:1px solid #c9d4ee;border-radius:6px;font-size:.82rem}
  .account-add input:focus{outline:none;border-color:#4a4}
  .account-add button{padding:.42rem .8rem;border-radius:6px;border:none;background:#1565C0;color:#fff;font-size:.82rem;cursor:pointer}
  .account-add button:hover{background:#0d47a1}
  .account-msg{margin-top:.5rem;font-size:.8rem;min-height:1rem}
  .account-msg.err{color:#c62828}
  .account-msg.ok{color:#2e7d32}
  .rate-badge{font-size:.72rem;font-weight:700;padding:2px 8px;border-radius:20px;white-space:nowrap}
  .rate-badge.ok{color:#2e7d32;background:#e8f5e9;border:1px solid #a5d6a7}
  .rate-badge.limited{color:#b71c1c;background:#ffebee;border:1px solid #ef9a9a}
  .rate-badge.unknown{color:#888;background:#f2f2f2;border:1px solid #ddd}
  .rate-badge .rl-timer{font-variant-numeric:tabular-nums}
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>🎯 WordFeud Gallery</h1>
    <p class="sub" id="subText">Zoek namen — stel max account leeftijd in hieronder</p>
  </div>
  <div class="search-box">
    <textarea id="names" placeholder="Plak namen hier (één per regel)&#10;bijv.&#10;Nico&#10;Suus1978&#10;Player123"></textarea>
    <div class="select-row">
      <div class="cdd" id="letterFilter">
        <div class="cdd-btn"><span class="cdd-label placeholder">Alle letters</span><span class="cdd-caret">▾</span></div>
        <div class="cdd-panel" hidden>
          <div class="cdd-search-wrap"><input class="cdd-search" placeholder="Filter namen..." /></div>
          <div class="cdd-list"></div>
        </div>
      </div>
      <div class="cdd" id="popularFilter">
        <div class="cdd-btn"><span class="cdd-label placeholder">Populaire namen (top 500)</span><span class="cdd-caret">▾</span></div>
        <div class="cdd-panel" hidden>
          <div class="cdd-search-wrap"><input class="cdd-search" placeholder="Filter namen..." /></div>
          <div class="cdd-list"></div>
        </div>
      </div>
    </div>
    <div class="multi-select-bar hidden" id="multiSelectBar">
      <span id="msCount"></span>
      <span class="ms-btns"><button id="multiSearchBtn" type="button">🔍 Zoek geselecteerd</button></span>
      <span class="ms-actions"><button id="msClearBtn" type="button">Wis selectie</button></span>
    </div>
    <div class="lookup-bar" id="lookupBar" style="display:none"></div>
    <div class="btn-row">
      <button id="searchBtn">Zoek Alle</button>
      <button id="clearBtn">Wis Geschiedenis</button>
    </div>
    <div class="age-filter" style="background:#e3f2fd;border-color:#90caf9">
      <label><input type="checkbox" id="yearOnly" style="width:auto" />
        🔢 Alleen jaartallen 1971–1981 (bijv. <code>anne_1981</code>, <code>kim 71</code>)</label>
    </div>
    <div class="age-filter">
      <label>🔓 Max account leeftijd:</label>
      <input id="maxYears" type="number" min="0" max="50" value="2" /> <label>jaar</label>
      <input id="maxDays" type="number" min="0" max="3650" value="0" /> <label>dagen</label>
      <span class="toggle">(leeg = geen limiet)</span>
    </div>
    <div class="account-panel">
      <h3>👤 WordFeud-accounts <span class="hint">— klik “Gebruik” om op een ander account te zoeken</span></h3>
      <div class="account-list" id="accountList"></div>
      <div class="account-add">
        <input id="accLabel" placeholder="Naam (bijv. account4)" />
        <input id="accEmail" placeholder="e-mailadres" />
        <input id="accPassword" type="password" placeholder="wachtwoord" />
        <button id="accAddBtn">➕ Toevoegen</button>
      </div>
      <div class="account-msg" id="accountMsg"></div>
    </div>
  </div>
  <div class="search-banner" id="searchBanner" style="display:none"></div>
  <div class="gallery-nav" id="galleryNav">
    <input id="galleryName" placeholder="Galerijnaam..." />
    <button id="saveGalleryBtn" style="background:#4a4;color:#fff">💾 Opslaan</button>
    <button id="newGalleryBtn" style="background:#2196F3;color:#fff">➕ Nieuw</button>
    <button id="hideAvatarsBtn" style="background:#777;color:#fff">🙈 Verberg foto's</button>
  </div>
  <div class="gallery-list" id="galleryList"></div>
  <div class="stats" id="stats"></div>
  <div class="gallery" id="gallery"></div>
  <div class="empty" id="empty">Nog geen resultaten. Plak namen hierboven en klik op "Zoek Alle"</div>
</div>
<div class="toast" id="toast"></div>
<script>
const gallery = document.getElementById("gallery");
const stats = document.getElementById("stats");
const emptyMsg = document.getElementById("empty");
const toast = document.getElementById("toast");
const searchBtn = document.getElementById("searchBtn");
// Gallery management
const galleryListEl = document.getElementById("galleryList");
const galleryNameInput = document.getElementById("galleryName");
let galleries = JSON.parse(localStorage.getItem("wf_galleries") || "{}");
let currentGalleryKey = localStorage.getItem("wf_current_gallery") || "__current__";
// Setting: hide all avatar photos in the gallery (persisted per browser).
let hideAvatars = localStorage.getItem("wf_hide_avatars") === "1";
function setHideAvatars(hide) {
  hideAvatars = hide;
  localStorage.setItem("wf_hide_avatars", hide ? "1" : "0");
  updateHideAvatarsBtn();
  renderGallery();
}
function updateHideAvatarsBtn() {
  const btn = document.getElementById("hideAvatarsBtn");
  btn.textContent = hideAvatars ? "👁 Toon foto's" : "🙈 Verberg foto's";
  btn.style.background = hideAvatars ? "#1565C0" : "#777";
}
function saveGalleriesMeta() { localStorage.setItem("wf_galleries", JSON.stringify(galleries)); }
function saveCurrentGallery() {
  localStorage.setItem("wf_" + currentGalleryKey, JSON.stringify(history));
  galleries[currentGalleryKey] = galleries[currentGalleryKey] || {};
  galleries[currentGalleryKey].count = history.length;
  galleries[currentGalleryKey].updated = Date.now();
  saveGalleriesMeta();
  rebuildInvitedNames();
  markMenuOptions();
}
// Invited tracking (global across all galleries)
let invitedSet = new Set(JSON.parse(localStorage.getItem("wf_invited") || "[]"));
let searchedSet = new Set(JSON.parse(localStorage.getItem("wf_searched") || "[]"));
function saveSearched() { localStorage.setItem("wf_searched", JSON.stringify(Array.from(searchedSet))); }
function normName(s) { return (s || "").trim().toLowerCase().replace(/\\s+/g, " "); }
// Base names of every player already saved in ANY gallery. These are the people
// you've already found, so menus mark them red. Rebuilt whenever a gallery changes.
let knownNames = new Set();
// A found username is its base plus a variation suffix (emma1978, emma_7, emma 12).
// Strip that trailing suffix to recover the base name the menus show.
function baseNameOf(username) {
  return normName(username).replace(/[_\\s\\-]*\\d{1,5}$/, "").trim();
}
function rebuildInvitedNames() {
  const s = new Set();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.indexOf("wf_") === 0 && k !== "wf_invited" && k !== "wf_searched" && k !== "wf_galleries" && k !== "wf_current_gallery") {
      let arr;
      try { arr = JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { continue; }
      if (!Array.isArray(arr)) continue; // skip non-gallery keys (e.g. wf_search_lock holds a number)
      for (const u of arr) if (u && u.username) {
        const b = baseNameOf(u.username);
        if (b) s.add(b);
      }
    }
  }
  knownNames = s;
}
function isMarked(name) {
  const n = normName(name);
  if (!n) return false;
  return searchedSet.has(n) || knownNames.has(n);
}
function saveInvited() {
  localStorage.setItem("wf_invited", JSON.stringify([...invitedSet]));
  rebuildInvitedNames();
  markMenuOptions();
}
function loadCurrentGallery() { history = JSON.parse(localStorage.getItem("wf_" + currentGalleryKey) || "[]"); }
function setCurrentGallery(key) {
  saveCurrentGallery();
  currentGalleryKey = key;
  localStorage.setItem("wf_current_gallery", key);
  loadCurrentGallery();
  renderGallery();
  renderGalleryList();
}
function renderGalleryList() {
  galleryListEl.innerHTML = "";
  const currentName = currentGalleryKey === "__current__" ? "Sessie" : (galleries[currentGalleryKey] && galleries[currentGalleryKey].name ? galleries[currentGalleryKey].name : currentGalleryKey);
  const currentCount = currentGalleryKey === "__current__" ? history.length : (galleries[currentGalleryKey] ? galleries[currentGalleryKey].count : 0);
  const chip = document.createElement("div");
  chip.className = "gallery-chip active";
  chip.innerHTML = "<span>" + currentName + " (" + currentCount + ")</span>";
  if (currentGalleryKey !== "__current__") {
    chip.innerHTML += '<span class="del" data-key="' + currentGalleryKey + '">✕</span>';
    chip.addEventListener("click", function(e) {
      if (e.target.classList.contains("del")) {
        e.stopPropagation();
        const dk = e.target.getAttribute("data-key");
        localStorage.removeItem("wf_" + dk);
        delete galleries[dk];
        saveGalleriesMeta();
        currentGalleryKey = "__current__";
        localStorage.setItem("wf_current_gallery", "__current__");
        history = [];
        rebuildInvitedNames();
        markMenuOptions();
        renderGallery();
        renderGalleryList();
        showToast("Galerij verwijderd");
        return;
      }
    });
  }
  galleryListEl.appendChild(chip);
  Object.keys(galleries).forEach(function(key) {
    if (key === currentGalleryKey) return;
    const g = galleries[key];
    const c = document.createElement("div");
    c.className = "gallery-chip";
    c.innerHTML = "<span>" + (g.name || key) + " (" + (g.count || 0) + ")</span><span class='del' data-key='" + key + "'>✕</span>";
    c.addEventListener("click", function(e) {
      if (e.target.classList.contains("del")) {
        e.stopPropagation();
        var dk = e.target.getAttribute("data-key");
        localStorage.removeItem("wf_" + dk);
        delete galleries[dk];
        saveGalleriesMeta();
        rebuildInvitedNames();
        markMenuOptions();
        renderGalleryList();
        showToast("Galerij verwijderd");
        return;
      }
      setCurrentGallery(key);
      showToast("Galerij geladen");
    });
    galleryListEl.appendChild(c);
  });
}
let history = [];
loadCurrentGallery();

const dutchNames = {A:["Aafke", "Aagje", "Aaisey", "Aaltje", "Abby", "Ada", "Adagonda", "Adèle", "Adelheid", "Adeline", "Adelmund", "Adoree", "Adriënne", "Aemke", "Afelien", "Afra", "Aga", "Agaat", "Ageeth", "Aggy", "Aïcha", "Aïda", "Aiko", "Aily", "Aimée", "Aimy", "Ainoa", "Airlie", "Aisha", "Aiva", "Akelei", "Akke", "Akkelyn", "Alaia", "Alana", "Alaska", "Alba", "Albertine", "Aleid", "Aleida", "Aletta", "Alexa", "Alice", "Alie", "Alieke", "Alies", "Alivia", "Alix", "Alky", "Ally", "Alma", "Alouette", "Alyna", "Alyssa", "Amalia", "Amanda", "Amandine", "Amaury", "Amber", "Amberly", "Amelia", "Amélie", "Amely", "Amira", "Amra", "Amy", "Amy-Linn", "Ana", "Anaïs", "Andrea", "Andrée", "Andrieske", "Anemoon", "Angrée", "Anic", "Aniek", "Anje", "Anke", "Ankie", "Ankje", "Ann", "Anna", "Annabel", "Annalies", "Anne", "Annebel", "Annechien", "Annefleur", "Annejet", "Anne-Lieke", "Annelien", "Annelies", "Annelijn", "Anneloes", "Annelotte", "Anne-Lou", "Anne-marie", "Annemarieke", "Annemarije", "Anne-marije", "Annemarijn", "Annemiek", "Annemieke", "Annemijn", "Annerieke", "Anneska", "Annetje", "Annick", "Anny", "Anoek", "Anouk", "Ans", "Antje", "Aphrodite", "April", "Arenda", "Arianna", "Arieke", "Arjenne", "Arlette", "Aspen", "Aster", "Astrid", "Ata", "Aty", "Aukje", "Aurelia", "Aurélie", "Aurora", "Autumn", "Ava", "Avelin", "Aven", "Axelle", "Aya", "Ayla", "Aylin", "Ayska"],B:["Babbe", "Babette", "Babice", "Babs", "Baiba", "Barbara", "Bartina", "Bartje", "Baukelien", "Bea", "Beata", "Beate", "Beatrijs", "Beau", "Beaudine", "Beertje", "Belezza", "Belia", "Bella", "Belle", "Bente", "Bep", "Berbel", "Berber", "Berdien", "Bernadette", "Bernice", "Bernou", "Beryl", "Bess", "Beth", "Betsie", "Betsy", "Bettelien", "Bettine", "Betty-Sue", "Bianca", "Bibelotte", "Bibi", "Bibian", "Bila", "Billy", "Birger", "Birgit", "Birte", "Birthe", "Blizz", "Bloem", "Blossom", "Bo", "Bobbie", "Bobby", "Bodil", "Bodine", "Bonita", "Bowi", "Bracha", "Bre", "Brechje", "Brechtje", "Breeze", "Bregje", "Bregtje", "Brisa", "Britt", "Britte", "Brooklyn", "Brynn"],C:["Camille", "Cara", "Carice", "Carine", "Carlijn", "Carlijne", "Carlotta", "Carly", "Carmen", "Caro", "Carolien", "Carolijn", "Carys", "Casja", "Catelijn", "Catelijne", "Cathalijne", "Catharijne", "Cathelijn", "Cathelijne", "Cathleen", "Cato", "Catootje", "Ceci", "Cecile", "Cécilia", "Celeste", "Celine", "Cellistine", "Ceylin", "Chaja", "Chanel", "Chao", "Charlie", "Charu", "Chava", "Chibi", "Chireny", "Chloe", "Chrisje", "Christa", "Cicely", "Cilia", "Cilla", "Cilou", "Cisca", "Cita", "Claartje", "Claire", "Clara", "Clarisse", "Clary", "Clea", "Cleo", "Coby", "Colinda", "Coos", "Coosje", "Cor", "Cora", "Cornelieke", "Curille", "Cynthia"],D:["Dani", "Dalenne", "Dana", "Danae", "Dané", "Daniek", "Daniëlle", "Danique", "Daphne", "Date", "Davida", "Deborah", "Deenie", "Delphine", "Demi", "Denise", "Dessa", "Detje", "Deva", "Dewi", "Didy", "Diede", "Dieneke", "Dienke", "Dieuwertje", "Dimphy", "Dineke", "Dionne", "Dirckje", "Dirkje", "Dirre", "Ditte", "Diva", "Doeschka", "Dokus", "Dominique", "Door", "Doortje", "Dorende", "Dores", "Dorethé", "Doris", "Dorith", "Dorothea", "Dot", "Dottie", "Dounia", "Dounja", "Doutzen", "Duffy", "Dwarka", "Dymphy"],E:["Edie", "Edmée", "Eef", "Eefje", "Eefke", "Effie", "Egi", "Ela", "Elea", "Electra", "Elena", "Eleonora", "Elesta", "Elf", "Eliane", "Elieke", "Elin", "Eline", "Elisa", "Elise", "Elke", "Ella", "Elleke", "Ellemieke", "Ellemijn", "Ellen", "Ellerijn", "Elles", "Elly", "Ellineke", "Ellis", "Elmi", "Elodie", "Eloise", "Elsa / Elza", "Elsanne", "Elsbeth", "Else", "Elselien", "Elsemiek", "Elsemieke", "Elske", "Elzelien", "Em", "Emae", "Emanuelle", "Emi", "Emily", "Emma", "Emmarie", "Emmeke", "Emmelieke", "Emmelien", "Emy", "Enith", "Era", "Esmee", "Esra", "Estee", "Esther", "Eva", "Evangeline", "Evelien", "Evelijn", "Evelina", "Evi", "Evie"],F:["Fabienne", "Fae", "Faline", "Famke", "Faquita", "Fara", "Fardau", "Fay", "Faye", "Fee", "Felin", "Féliz", "Fem", "Femi", "Femke", "Fenna", "Fenne", "Fenneke", "Fiebe", "Fieke", "Fien", "Fiene", "Fientje", "Fiep", "Fiet", "Filippa", "Finelie", "Fiona", "Fiore", "Fleur", "Fleurtje", "Flin", "Flo", "Floor", "Floortje", "Flore", "Florence", "Floresté", "Florice", "Florieke", "Florine", "Fran", "Francis", "Francine", "Frauke", "Frederike", "Fredérique", "Frenchy", "Freya", "Frida", "Froukje", "Gabi", "Gabriëlle", "Gaby", "Gaia", "Gayatri", "Geena", "Geerke", "Geerte", "Geertje", "Geertrui", "Geertruida", "Geesje", "Geeske", "Geneviéve", "Geraldine", "Gerjanne", "Gerrieke", "Gerrita", "Gezina", "Gijsje", "Gilia", "Gina", "Gineke", "Ginger", "Ginie", "Gioia", "Gisela", "Giselle", "Gitta", "Gitte", "Gladys", "Godelieve", "Goedele", "Goeleke", "Golda", "Grace", "Greetje", "Greta", "Griet", "Grietje", "Guusje", "Gwen", "Gwendoline", "Gwenne", "Hailey", "Halo", "Hannah", "Hanne", "Hanneke", "Hansje", "Harleen", "Harmke", "Harper", "Harriette", "Hasse", "Hauke", "Haura", "Hava", "Havy", "Hayat", "Hayley", "Hazel", "Hazle", "Hea", "Heaven", "Hedwich", "Hedwig", "Heida", "Heidi", "Heike", "Heintje", "Heleen", "Héléna", "Hella", "Hendrieke", "Hendrika", "Hendrikje", "Hendrina", "Hera", "Hester", "Hetty", "Hilde", "Hildegard", "Hilgard", "Hilke", "Hilletje", "Hilly", "Hiske", "Holly", "Honey", "Honour", "Horacia", "Houkje", "Hulde", "Hyke"],I:["Ida", "Ieke", "Iemkje", "Ilja", "Ilona", "Ilse", "Imca", "Inde", "Indra", "Indy", "Ineke", "Ines", "Inge", "Ingeborg", "Ingelise", "Inia", "Inky", "Irine", "Iris", "Irma", "Irmgard", "Isa", "Ise", "Isis", "Isolde", "Itske", "Ivana", "Ivon", "Ivy", "Izem", "Izzy"],J:["Jace", "Jackie", "Jacobien", "Jacolien", "Jacoliene", "Jacomijn", "Jade", "Jana", "Janea", "Jane-Linn", "Janienke", "Janne", "Janneke", "Jannieke", "Jans", "Janske", "Jantien", "Jantina", "Jara", "Jasmijn", "Jasmin", "Jaylinn", "Jaynine", "Jazmin", "Jeanne", "Jefta", "Jeldau", "Jenneke", "Jenoa", "Jente", "Jeske", "Jess", "Jessie", "Jet", "Jetse", "Jetta", "Jette", "Jezzebelle", "Jikke", "Jill", "Jille", "Jinthe", "Jip", "Jiske", "Jitske", "Jitte", "Jo-Anne", "Jobke", "Jody", "Johanna", "Johanneke", "Jojanneke", "Jojo", "Joke", "Jolet", "Jolie", "Jolieke", "Jolien", "Jolijn", "Jonneke", "Joo", "Jools", "Joosje", "Jooske", "Jorie", "Jorieke", "Jos", "Josefien", "Josepha", "Josine", "Josje", "Jouke", "Joy", "Joya", "Joyann", "Joyce", "Juanita", "Judith", "Jule", "Julia", "Julie", "Juliënne", "Juliëtte", "Julinde", "Julinn", "June", "Juno", "Juulke", "Juultje"],K:["Kaat", "Kaate", "Kaatje", "Kady", "Kaeley", "Kaia", "Kalie", "Kara", "Karen", "Karina", "Karlien", "Karlijn", "Kate", "Katelijn", "Katniss", "Kato", "Katrien", "Katrijn", "Kaya", "Kayla", "Kaylee", "Kaylen", "Kaylinn", "Keesie", "Keet", "Keetje", "Keisha", "Keja", "Kelly", "Kelsey", "Kendra", "Kennedy", "Kensi", "Kerstin", "Khloé", "Kia", "Kiara", "Kickel", "Kiek", "Kiekie", "Kiki", "Kim", "Kimber", "Kimberley", "Kimé", "Kirsten", "Kjenta", "Klaartje", "Klaasje", "Klaske", "Klazina", "Koosje", "Kourtney", "Kris", "Krisje", "Kristie", "Kristien", "Kyara", "Kylie", "Kyra"],L:["Lana", "Lara", "Lauke", "Laura", "Lauren", "Laurie", "Laurien", "Layla", "Lea", "Leah", "Leandra", "Leentje", "Lena", "Lenneke", "Lenore", "Lente", "Leoba", "Léona", "Leonieke", "Leontien", "Leslie", "Letje", "Lette", "Lexi", "Lia", "Liane", "Lianne", "Lida", "Lidewij", "Lidia", "Lieke", "Liene", "Lieneke", "Lienke", "Lies", "Liesbeth", "Liese", "Lieske", "Lieve", "Lieveke", "Liliane", "Lilianne", "Lilly", "Limare", "Lina", "Linde", "Lineke", "Linn", "Linneke", "Lis", "Lisa", "Lisa-Marie", "Lise", "Lisea", "Liselot", "Lissy", "Lita", "Liv", "Liva", "Livay", "Livia", "Liz", "Liza", "Lize", "Lizee", "Lizet", "Lizz", "Lizzy", "Loalis", "Loe", "Loekie", "Loes", "Loesje", "Loga", "Lois", "Loiza", "Lola", "Lolly", "Lolo", "Lolu", "London", "Lonne", "Lonneke", "Lore", "Lorelay", "Loren", "Lori", "Lorijn", "Lotje", "Lotte", "Lotus", "Lou", "Loua", "Louise", "Loukie", "Loulou", "Lovie", "Lowieke", "Luana", "Lucie", "Lucy", "Lula", "Lulu", "Lumen", "Lumi", "Luna", "Luus", "Lux", "Lydia", "Lydie", "Lymée", "Lynn", "Lysbet", "Lyse", "Lyssa"],M:["Maaike", "Maan", "Maartje", "Maayke", "Machteld", "Madeleine", "Madelief", "Madelien", "Madelon", "Mae", "Maecy", "Maerle", "Magdalena", "Maie", "Maike", "Maja", "Malak", "Malin", "Malinda", "Mallory", "Malou", "Mare", "Mareike", "Maren", "Margje", "Margo", "Margot", "Margreet", "Margriet", "Maria", "Maribel", "Marie", "Marieke", "Marietje", "Marij", "Marija", "Marije", "Marijke", "Marijne", "Marijntje", "Marijse", "Marike", "Marinke", "Marit", "Marité", "Marjella", "Marjet", "Marjolein", "Marjoleine", "Marjolijn", "Marjonne", "Marley", "Marlieke", "Marlien", "Marlies", "Marlijn", "Marlijne", "Marloe", "Marloeke", "Marloes", "Marlotte", "Marni", "Marrigje", "Marthe", "Martine", "Martje", "Marysa", "Maryse", "Mascha", "Mathilde", "Matilda", "Matise", "Matje", "Maud", "Maureen", "Max", "Maxe", "May", "Maya", "Mayke", "Mayra", "Mechi", "Mechteld", "Megan", "Meike", "Meinke", "Merel", "Merete", "Merit", "Merle", "Metje", "Mette", "Michelle", "Michonne", "Mickey", "Miek", "Mieke", "Miep", "Mies", "Miesje", "Mignon", "Mijntje", "Mikky", "Mila", "Millie", "Milou", "Mimi", "Minke", "Minth", "Mirla", "Mirre", "Mirte", "Mitzi", "Mitzy", "Mona", "Moon", "Mouna", "Myra", "Myrthe", "Myrtille"],N:["Nya", "Nadya", "Naëma", "Naeva", "Nanda", "Nanet", "Nanna", "Naomi", "Naouel", "Neele", "Neeltje", "Néla", "Nele", "Nelke", "Nella", "Nelleke", "Nicky", "Nicole", "Nieke", "Niene", "Nienke", "Nikki", "Nimfa", "Nina", "Nine", "Ninette", "Ninke", "Ninte", "Niqui", "Noa", "Noani", "Noëmi", "Noï", "Nola", "Noleste", "Noor", "Noortje", "Nora", "Nore", "Norna", "Novèn", "Nynke"],O:["Oceane", "Oda", "Ode", "Odet", "Odile", "Odilia", "Ofra", "Olda", "Olga", "Oliva", "Olivia", "Oona", "Oonah", "Ophra", "Otilia", "Ottelien", "Otteline", "Ottoline", "Oukje"],P:["Paarl", "Pam", "Pamela", "Paradis", "Parel", "Paris", "Pascale", "Patrice", "Paula", "Pauleen", "Paulien", "Paulies", "Pearl", "Pebble", "Pebbles", "Peggy", "Pemme", "Penélope", "Pennie", "Pepita", "Pepper", "Phebe", "Phemi", "Phileine", "Phine", "Pia", "Pieke", "Pien", "Pier", "Pieta", "Pieternel", "Pietje", "Pietsje", "Pink", "Pip", "Pippa", "Pixie", "Pleun", "Pleuni", "Pleunie", "Pleuntje", "Plien", "Polly", "Poppy", "Presley", "Primrose", "Puck", "Puk"],Q:["Qianne", "Qiara", "Qiyara", "Queenie", "Quérine", "Questa", "Querida", "Qiëlle", "Quinta", "Quintijn", "Quinty", "Quirine", "Quirijn", "Quita"],R:["Rachel", "Rana", "Raquel", "Rebecca", "Reina", "Remy", "Rena", "Renate", "Renske", "Resi", "Réva", "Rhodé", "Rhona", "Rianne", "Richelle", "Richtje", "Riemke", "Rieneke", "Rientje", "Riet", "Rifka", "Rifke", "Rina", "Rineke", "Rinoa", "Rinske", "Rita", "Robby", "Robijn", "Robin", "Robyn", "Roelfke", "Roelie", "Roelien", "Roelinde", "Roeline", "Rohdé", "Rolien", "Romée", "Romijn", "Romy", "Roos", "Roosje", "Roosmarieke", "Roosmarijn", "Rori", "Rosa", "Rosalie", "Rosan", "Rose", "Rosea", "Rosei", "Roselien", "Rosemarije", "Rosemarijn", "Rosemijn", "Rosy", "Rox", "Roxanne", "Rozei", "Rozemarijn", "Rozemijn", "Ruby", "Ruta"],S:["Saar", "Saartje", "Sabien", "Sacha", "Sadé", "Sadie", "Sallie", "Sally", "Salome", "Sam", "Samantha", "Sammy", "Sanna", "Sanne", "Sanne-Fleur", "Sanneke", "Sanne-Lynn", "Sara", "Sarah", "Sarah-Jane", "Sarah-Sue", "Sasja", "Sasse", "Savannah", "Scarlett", "Scotty", "Selah", "Selma", "Selwyn", "Semmie", "Senna", "Senne", "Seya", "Shadé", "Shae-Lee", "Shanti", "Shauni", "Shea", "Sheila", "Shirin", "Shirley", "Sibel", "Sibelle", "Sibrich", "Sien", "Sienna", "Sientje", "Sifra", "Signe", "Sigrid", "Sija", "Silke", "Silvana", "Silvie", "Simone", "Simonetta", "Sina", "Siona", "Siske", "Sissi", "Sita", "Sjaan", "Sjoke", "Sjoukje", "Sjuul", "Sjuulke", "Snoes", "Soete", "Sofie", "Sofieke", "Sofietje", "Solane", "Solange", "Solen", "Somer", "Soof", "Sophie", "Sophieke", "Soraya", "Spencer", "Spring", "Stans", "Starlet", "Stefanie", "Steffie", "Stella", "Sterre", "Stien", "Stientje", "Stijnie", "Stijntje", "Stine", "Sue", "Sue-Ann", "Summer", "Sun", "Susan", "Suus", "Suusje", "Suzanne", "Suze", "Suzette", "Suzy", "Swaan", "Swaentje", "Syenne", "Sylke", "Sylvi", "Sylvie", "Syne", "Synthy", "Syta"],T:["Tabitha", "Talitha", "Tamar", "Tamara", "Tammy", "Tanneke", "Tara", "Tarva", "Taryn", "Teddy", "Teile", "Teresa", "Terri", "Tess", "Tessel", "Teunie", "Teunieke", "Teuntje", "Thalise", "Thaxa", "Thea", "Thijn", "Thya", "Thyrza", "Tia", "Tiara", "Tiemke", "Tiki", "Tilde", "Tina", "Tine", "Tineke", "Tischka", "Titia", "Tiya", "To", "Toma", "Tomika", "Toos", "Trees", "Trienke", "Trijntje", "Trix", "Trixie", "Trudi", "Trui", "Trynke", "Tyra"],U:["Ubele", "Udine", "Ukje", "Ulla", "Ursa", "Ursela", "Ursina", "Ursula", "Utske", "Uzuri"],V:["Vai", "Valeia", "Valencia", "Valentina", "Valerie", "Vanessa", "Varsha", "Veerle", "Velité", "Venne", "Vera", "Vere", "Verena", "Verle", "Veroniek", "Veronique", "Vicky", "Vida", "Vieve", "Vikki", "Vinthe", "Viola", "Virginia", "Vivi", "Vivian", "Vivianne", "Vivy", "Vlinder", "Volente", "Vonne", "Vronie"],W:["Wanda", "Waylinn", "Weia", "Welmoed", "Wencke", "Wende", "Wendela", "Wendelien", "Wendy", "Wenthe", "Wenxi", "Wesselien", "Wia", "Wibbrichje", "Wibeke", "Wica", "Widia", "Wieke", "Wieneke", "Wiep", "Wies", "Wiesje", "Wieske", "Wiet", "Wieteke", "Wietse", "Wijnanda", "Willa", "Willeke", "Willemein", "Willemieke", "Willemien", "Willemijn", "Willow", "Wilna", "Wimke", "Winnie", "Wira", "Wiska", "Wouke", "Wren", "Wytske"],X:["Xaja", "Xandi", "Xandra", "Xanou", "Xanthe", "Xanti", "Xantippe", "Xari", "Xavi", "Xaviera", "Xavy", "Xeleste", "Xemme", "Xena", "Xeni", "Xenia", "Xenne", "Xevera", "Xia", "Xi-Anne", "Xilla", "Xixi", "Xophia", "Xummer", "Xyza"],Y:["Yael", "Yara", "Yasmijn", "Yasmine", "Ybeltje", "Yda", "Yeh", "Yenne", "Yentl", "Yfke", "Yin", "Yinte/Yinthe", "Yitte", "Yiyi", "Yke", "Yldou", "Ylonka", "Ylva", "Yma", "Ymke", "Yoa", "Yoëlla", "Yohanna", "Yohna", "Yoia", "Yoka", "Yolanthe", "Yolein", "Yolenthe", "Yolet", "Yora", "Youna", "Yovanka", "Yoyo", "Yris", "Yrsa", "Ysabel", "Yuli", "Yuna", "Yvanca", "Yvette", "Yvon"],Z:["Zwanet", "Zanea", "Zanee", "Zanna", "Zara", "Zaviera", "Zaza", "Zazi", "Zazie", "Zazou", "Zé", "Zeia", "Zela", "Zélia", "Zélie", "Zéressa", "Zesla", "Zeva", "Zézette", "Zina", "Zinnia", "Zinzi", "Zita", "Zöe", "Zoey", "Zoleste", "Zon", "Zona", "Zonne", "Zophie", "Zora", "Zoraya", "Zosha", "Zowy", "ZsaZsa", "Zsuzsu", "Zus", "Zusa", "Zuse", "Zuzanna", "Zwaan", "Zwaantje", "Zyna", "Zyra", "Zyva"]};

// Top 500 popular Dutch female names (CBS data)
const popularNames=["Emma","Sophie","Julia","Olivia","Anna","Eva","Lotte","Noa","Lisa","Mila","Liliana","Lara","Lize","Els","Lien","Lies","Luna","Fleur","Esmee","Noor","Sanne","Lieke","Nora","Leah","Clara","Tess","Sara","Fenna","Lily","Mia","Nina","Eline","Larissa","Floortje","Alma","Maya","Laura","Iris","Juliette","Freya","Sofia","Isabella","Rosalie","Thea","Myrthe","Isa","Ruby","Eloise","Fien","Noortje","Rose","Elise","Megan","Florence","Juliana","Lynn","Alice","Charlotte","Julie","Madalina","Elodie","Yara","Evelien","Maeve","Marijn","Sylvie","Vivienne","Yasmine","Aaliyah","Abby","Ada","Adelheid","Adriana","Afra","Agaath","Agnes","Aileen","Aisha","Alanna","Aleida","Alette","Alexandra","Alicia","Alida","Aline","Alissa","Amalia","Amber","Amelia","Amina","Amira","Amy","Anastasia","Andrea","Angela","Angelique","Anique","Anita","Anja","Anke","Annabel","Anne","Anneke","Annelies","Annemarie","Annemieke","Annika","Anouk","Antonia","Ariane","Arwen","Ashley","Astrid","Aurora","Ava","Ayla","Aylin","Azra","Barbara","Bella","Bente","Benthe","Bernadette","Bertha","Bianca","Bibi","Bibian","Bo","Bodine","Bonnie","Brechtje","Bregje","Brenda","Britt","Brooke","Caitlin","Camille","Cara","Carlijn","Carmen","Carola","Caroline","Catharina","Cato","Cecile","Celeste","Celine","Chanel","Charissa","Charlie","Chelsea","Cheyenne","Chiara","Chloé","Christa","Christel","Christina","Cindy","Claire","Claudia","Cornelia","Cynthia","Dagmar","Daisy","Dana","Danielle","Danique","Daphne","Debbie","Deborah","Demi","Denise","Dewi","Diana","Diane","Dieuwertje","Dilara","Dina","Dionne","Dirkje","Donna","Doortje","Doris","Dorothea","Edith","Eefje","Eileen","Elena","Elif","Elin","Elisa","Elisabeth","Ella","Ellen","Elvira","Emilia","Emily","Emmy","Erica","Erin","Esra","Estelle","Esther","Eveline","Evi","Evie","Evy","Fabiënne","Fay","Faye","Febe","Felicia","Femke","Fenne","Fiene","Fiona","Flore","Frederique","Frida","Froukje","Gaby","Geertje","Geertruida","Gerda","Gerdien","Gina","Gisela","Greet","Greetje","Grietje","Guusje","Gwen","Gwendolyn","Hailey","Hanna","Hannah","Hanneke","Hannie","Harriët","Hedwig","Heidi","Heleen","Hendrika","Henriëtte","Hester","Hilda","Hilde","Ida","Ilana","Ilona","Ilse","Imke","Indy","Ines","Inge","Ingrid","Isabel","Isabelle","Ivana","Ivy","Izzy","Jacobine","Jacqueline","Jade","Jaimy","Jana","Janneke","Jannie","Jasmijn","Jasmine","Jeanette","Jeanine","Jeltje","Jennifer","Jenny","Jessica","Jet","Jette","Jikke","Jill","Jinte","Joanne","Johanna","Joke","Jolanda","Jolien","Jolijn","Joline","Joosje","Jorien","Josefien","Josephine","Joyce","Judith","June","Justine","Kaatje","Karen","Karin","Karina","Karlijn","Kate","Katinka","Katja","Katrien","Kayleigh","Kelly","Kiki","Kim","Kirsten","Klaartje","Krista","Kyra","Lana","Lauren","Lea","Leila","Lena","Lenie","Leonie","Lesley","Lianne","Lidewij","Liesbeth","Lieve","Lilian","Lina","Linda","Linde","Lindsay","Lisanne","Lisette","Liv","Loes","Lois","Lola","Lonneke","Louise","Lucia","Lucie","Valerie","Lydia","Maaike","Maartje","Machteld","Madelief","Madelon","Magda","Maja","Malou","Manon","Mara","Marga","Margot","Margreet","Margriet","Maria","Marieke","Mariëlle","Marije","Marijke","Marina","Marion","Marisa","Mariska","Marissa","Marit","Marjan","Marjolein","Marleen","Marlies","Marloes","Marta","Martine","Mary","Mathilde","Maud","Maxime","Mayra","Meike","Melanie","Melissa","Merel","Mette","Michelle","Mieke","Milou","Mina","Miriam","Mirjam","Mirte","Mirthe","Moniek","Monique","Nadia","Nadine","Naomi","Natalie","Nathalie","Neeltje","Nel","Nella","Nicole","Nienke","Nikita","Nikki","Norah","Nova","Nynke","Oda","Odette","Olga","Ophelia","Patricia","Paula","Pauline","Peggy","Petra","Philippine","Pien","Pip","Pleun","Pleuni","Priscilla","Puck","Quinty","Quirine","Rachel","Rebecca","Regina","Renate","Renée","Renske","Rianne","Riet","Rinske","Rita","Roos","Roosmarijn","Rosa","Rosanne","Roxanne","Ruth","Saar","Saartje","Sabine","Sabrina","Samantha","Sandra","Saskia","Selina","Selma","Senna","Shana","Shannon","Sharon","Sien","Sietske","Silke","Simone","Stefanie","Stella","Stephanie","Susanne","Suzan","Suzanne","Suze","Sylvia","Tamar","Tamara","Tanja","Tara","Tessa","Thirza","Tineke","Tirza","Tjitske","Trijntje","Truus","Ursula","Vanessa","Veerle","Vera","Veronica","Victoria","Vivianne","Wanda","Wendy","Wieke","Wies","Wietske","Wilhelmina","Willeke","Willemijn","Wilma","Xanthe","Xenia","Yasmin","Yentl","Yfke","Ymke","Yvette","Yvonne","Zara","Zeynep","Zita","Zoë"];

// Precomputed set of every name that appears in either menu (normalized)
const menuNames = new Set([...Object.values(dutchNames).flat(), ...popularNames].map(normName));
function inMenu(name) {
  return menuNames.has(normName(name));
}

// Custom dropdown (replaces native <select>) so item text can be colored red.
// Exposes .value and fires a "change" event so existing search/filter logic is untouched.
class CustomDropdown {
  constructor(root, placeholder, groups, opts) {
    this.root = root;
    this.btn = root.querySelector(".cdd-btn");
    this.labelEl = root.querySelector(".cdd-label");
    this.panel = root.querySelector(".cdd-panel");
    this.search = root.querySelector(".cdd-search");
    this.list = root.querySelector(".cdd-list");
    this.placeholder = placeholder;
    this.groups = groups;
    this.value = "";
    this.onChange = opts && opts.onChange || null;
    this.onMultiChange = opts && opts.onMultiChange || null;
    this.multiSelect = !!(opts && opts.multiSelect);
    this.selected = new Set();
    this._filter = "";
    this._itemEls = [];
    this._groupToggles = [];
    this._renderAll();
    this._bind();
    this.refresh();
  }
  _renderAll() {
    this.list.innerHTML = "";
    this._itemEls = [];
    this._groupToggles = [];
    this._allCb = null;
    // Every real name in this menu (skip the "✕ …" clear items) — used by the
    // "selecteer alles" bar.
    this._allItems = [];
    this.groups.forEach(g => g.items.forEach(n => { if (n.indexOf("✕") !== 0) this._allItems.push(n); }));
    const frag = document.createDocumentFragment();
    if (this.multiSelect) {
      const h = document.createElement("div");
      h.className = "cdd-group cdd-all";
      const tg = document.createElement("label");
      tg.className = "ms-toggle ms-all";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.addEventListener("click", e => e.stopPropagation());
      cb.addEventListener("change", () => {
        this._allItems.forEach(n => {
          if (cb.checked) this.selected.add(n); else this.selected.delete(n);
        });
        this._syncSelectionUI();
        this._notifyMulti();
      });
      tg.appendChild(cb);
      tg.appendChild(document.createTextNode("Selecteer alles"));
      tg.addEventListener("click", e => e.stopPropagation());
      h.appendChild(tg);
      frag.appendChild(h);
      this._allCb = cb;
    }
    this.groups.forEach(g => {
      if (g.label) {
        const h = document.createElement("div");
        h.className = "cdd-group";
        h.appendChild(document.createTextNode(g.label));
        if (this.multiSelect) {
          const tg = document.createElement("label");
          tg.className = "ms-toggle";
          tg.style.float = "right";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.addEventListener("click", e => e.stopPropagation());
          cb.addEventListener("change", () => this._setGroup(cb.checked, g.items));
          tg.appendChild(cb);
          tg.appendChild(document.createTextNode("selecteer"));
          tg.addEventListener("click", e => e.stopPropagation());
          h.appendChild(tg);
          this._groupToggles.push({ cb: cb, items: g.items, label: tg });
        }
        frag.appendChild(h);
      }
      g.items.forEach(name => {
        const it = document.createElement("div");
        it.className = "cdd-item";
        it.dataset.norm = normName(name);
        it.dataset.value = name;
        if (this.multiSelect && name.indexOf("✕") !== 0) {
          const ck = document.createElement("span");
          ck.className = "cdd-check";
          ck.textContent = "✓";
          it.appendChild(ck);
        }
        it.appendChild(document.createTextNode(name));
        if (this.multiSelect) {
          it.addEventListener("click", () => this._toggleSelect(name));
        } else {
          it.addEventListener("click", () => this._select(name));
        }
        frag.appendChild(it);
        this._itemEls.push(it);
      });
    });
    this.list.appendChild(frag);
  }
  // Multi-select: clicking an item toggles it (menu stays open so you can
  // keep picking). The last clicked name also becomes .value and fires
  // "change", so the single-name "Zoek Alle" flow and the left menu's
  // gallery letter filter keep working exactly as before. The
  // "selecteer/deselecteer" label per group (and "Selecteer alles") is a
  // bulk operation that only changes the multi-selection.
  _toggleSelect(name) {
    if (name.indexOf("✕") === 0) { this._reset(); return; }
    if (this.selected.has(name)) this.selected.delete(name);
    else this.selected.add(name);
    this.value = name; // last clicked name = the single-name search target
    this._syncSelectionUI();
    this._notifyMulti();
    this.root.dispatchEvent(new Event("change"));
  }
  _setGroup(check, items) {
    items.forEach(n => {
      if (n.indexOf("✕") === 0) return;
      if (check) this.selected.add(n); else this.selected.delete(n);
    });
    this._syncSelectionUI();
    this._notifyMulti();
  }
  _syncSelectionUI() {
    this._itemEls.forEach(el => el.classList.toggle("sel", this.selected.has(el.dataset.value)));
    this._groupToggles.forEach(t => {
      const real = t.items.filter(n => n.indexOf("✕") !== 0);
      const anySel = real.some(n => this.selected.has(n));
      const allSel = real.length > 0 && real.every(n => this.selected.has(n));
      t.cb.checked = allSel;
      t.cb.indeterminate = anySel && !allSel;
      const txt = t.label.childNodes[t.label.childNodes.length - 1];
      if (txt) txt.nodeValue = allSel ? "deselecteer" : "selecteer";
    });
    if (this._allCb) {
      const anySel = this._allItems.some(n => this.selected.has(n));
      const allSel = this._allItems.length > 0 && this._allItems.every(n => this.selected.has(n));
      this._allCb.checked = allSel;
      this._allCb.indeterminate = anySel && !allSel;
    }
    let label;
    if (this.selected.size === 0) label = this.placeholder;
    else if (this.selected.size === 1) label = this.value || Array.from(this.selected)[0];
    else label = this.selected.size + " namen geselecteerd";
    this.labelEl.textContent = label;
    this.labelEl.classList.toggle("placeholder", this.selected.size === 0);
  }
  getSelected() {
    return Array.from(this.selected);
  }
  clearSelected() {
    if (!this.selected.size) return;
    this.selected.clear();
    this._syncSelectionUI();
    this._notifyMulti();
  }
  _notifyMulti() {
    if (this.onMultiChange) this.onMultiChange(this.getSelected());
  }
  _select(name) {
    if (name.indexOf("✕") === 0) { this._reset(); return; } // clear item
    this.value = name;
    this.labelEl.textContent = name;
    this.labelEl.classList.remove("placeholder");
    this._close();
    if (this.onChange) this.onChange(name);
    this.root.dispatchEvent(new Event("change"));
  }
  _reset() {
    this.value = "";
    if (this.multiSelect && this.selected.size) {
      this.selected.clear();
      this._syncSelectionUI();
      this._notifyMulti();
    }
    this.labelEl.textContent = this.placeholder;
    this.labelEl.classList.add("placeholder");
    this._close();
    this.root.dispatchEvent(new Event("change"));
  }
  _open() {
    this.panel.hidden = false;
    this.root.classList.add("open");
    this._filter = "";
    if (this.search) { this.search.value = ""; this._applyFilter(""); }
    this.refresh();
    if (this.search) setTimeout(() => this.search.focus(), 0);
  }
  _close() { this.panel.hidden = true; this.root.classList.remove("open"); }
  _applyFilter(q) {
    q = q.toLowerCase();
    this._itemEls.forEach(el => {
      const show = !q || el.dataset.norm.indexOf(q) !== -1;
      el.style.display = show ? "" : "none";
    });
    this.list.querySelectorAll(".cdd-group:not(.cdd-all)").forEach(h => {
      let n = h.nextElementSibling, any = false;
      while (n && !n.classList.contains("cdd-group")) {
        if (n.style.display !== "none") { any = true; break; }
        n = n.nextElementSibling;
      }
      h.style.display = any ? "" : "none";
    });
  }
  refresh() {
    this._itemEls.forEach(el => el.classList.toggle("searched", isMarked(el.dataset.value)));
  }
  _bind() {
    this.btn.addEventListener("click", e => {
      e.stopPropagation();
      if (this.panel.hidden) this._open(); else this._close();
    });
    if (this.search) {
      this.search.addEventListener("input", () => this._applyFilter(this.search.value));
      this.search.addEventListener("click", e => e.stopPropagation());
      this.search.addEventListener("keydown", e => {
        if (e.key === "Escape") this._close();
        if (e.key === "Enter") { e.preventDefault(); const f = this._itemEls.find(el => el.style.display !== "none" && el.dataset.norm === this._filter); if (f) f.click(); }
      });
    }
    this.list.addEventListener("scroll", () => {});
  }
}
document.addEventListener("click", e => {
  // Only close when the click is truly outside a dropdown; typing in the
  // filter box or clicking an item must not dismiss the menu.
  if (e.target && e.target.closest && e.target.closest(".cdd")) return;
  document.querySelectorAll(".cdd.open").forEach(el => { el.classList.remove("open"); const p = el.querySelector(".cdd-panel"); if (p) p.hidden = true; });
});

// --- Multi-select (search many names from the menus in one batch) ---
// Both menus let you tick names (per item, per group, or "Selecteer alles").
// The union of the two menus' selections is searched by the "Zoek
// geselecteerd" button — one big batch, variations per name.
let multiSelected = [];
const multiSelectBar = document.getElementById("multiSelectBar");
const msCount = document.getElementById("msCount");
const multiSearchBtn = document.getElementById("multiSearchBtn");
function updateMultiBar() {
  const n = multiSelected.length;
  multiSelectBar.classList.toggle("hidden", n === 0);
  if (n > 0) {
    msCount.textContent = n + " naam" + (n > 1 ? "en" : "") + " geselecteerd — klik " +
      "“Zoek geselecteerd” voor één grote zoekactie";
  }
}
function onMenuMultiChange() {
  // Union of both menus, in menu order, deduped.
  const seen = new Set();
  const out = [];
  for (const n of letterDropdown.getSelected().concat(popularDropdown.getSelected())) {
    const key = normName(n);
    if (!seen.has(key)) { seen.add(key); out.push(n); }
  }
  multiSelected = out;
  updateMultiBar();
}

const letterDropdown = new CustomDropdown(document.getElementById("letterFilter"), "Alle letters",
  Object.keys(dutchNames).map(letter => ({
    label: letter + " (" + dutchNames[letter].length + ")",
    items: ["✕ Wis keuze"].concat(dutchNames[letter])
  })), { multiSelect: true, onMultiChange: onMenuMultiChange });
const popularDropdown = new CustomDropdown(document.getElementById("popularFilter"), "Populaire namen (top 500)",
  [{ label: "", items: popularNames }], { multiSelect: true, onMultiChange: onMenuMultiChange });
document.getElementById("msClearBtn").addEventListener("click", () => {
  letterDropdown.clearSelected();
  popularDropdown.clearSelected();
  onMenuMultiChange();
});

// Color dropdown items for names already searched or uitgenodigd.
// Guarded: may be called from saveCurrentGallery() during init, before the menus exist.
function markMenuOptions() {
  try { letterDropdown.refresh(); } catch (e) {}
  try { popularDropdown.refresh(); } catch (e) {}
}
function updateLookupBar() {
  const bar = document.getElementById("lookupBar");
  const val = document.getElementById("names").value.trim();
  if (!val) { bar.style.display = "none"; return; }
  const lines = val.split("\\n").map(s => s.trim()).filter(Boolean);
  const unique = Array.from(new Set(lines.map(normName)));
  bar.style.display = "flex";
  bar.innerHTML = unique.map(n => {
    const found = isMarked(n);
    const inM = inMenu(n);
    const mark = found ? "🔴" : (inM ? "🔵" : "⚪");
    const cls = found ? "color:#c62828;font-weight:700" : "color:#445";
    return '<span style="' + cls + '">' + mark + ' ' + n + '</span>';
  }).join(" ");
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}

function getAgeLimit() {
  const years = parseInt(document.getElementById("maxYears").value) || 0;
  const days = parseInt(document.getElementById("maxDays").value) || 0;
  return years * 365 + days;
}

function formatAge(createdTs) {
  if (!createdTs) return null;
  const days = Math.floor((Date.now() - createdTs * 1000) / 86400000);
  const years = Math.floor(days / 365);
  const limit = getAgeLimit();
  if (limit > 0 && days >= limit) return null;
  if (years > 0) return "Speelt al " + years + " jaar";
  return "Speelt al " + days + " dagen";
}

function formatDate(ts) {
  return new Date(ts * 1000).toLocaleDateString("nl-NL");
}

function renderCard(user) {
  const card = document.createElement("div");
  card.className = "card" + (invitedSet.has(user.id) ? " invited" : "");
  const btn = document.createElement("button");
  btn.className = "remove-btn";
  btn.textContent = "✕";
  btn.onclick = () => removeUser(user.id, card);
  const inviteBtn = document.createElement("button");
  inviteBtn.className = "invite-btn" + (invitedSet.has(user.id) ? " invited" : "");
  inviteBtn.textContent = invitedSet.has(user.id) ? "✓ Uitgenodigd" : "📨";
  inviteBtn.title = invitedSet.has(user.id) ? "Uitgenodigd" : "Markeer als uitgenodigd";
  inviteBtn.onclick = () => toggleInvite(user.id, card, inviteBtn);
  let avatar;
  if (hideAvatars) {
    avatar = '<div class="avatar-ph">' + escapeHtml(user.username.charAt(0).toUpperCase()) + '</div>';
  } else {
    avatar = '<img src="/avatar/' + user.id + '" alt="' + user.username + '" />';
  }
  card.innerHTML =
    avatar +
    '<div class="info">' +
    '<div class="name' + (isMarked(user.username) ? ' searched' : '') + '">' + user.username + '</div>' +
    '<div class="id">ID: ' + user.id + '</div>' +
    '<div class="age">' + formatAge(user.created) + '</div>' +
    '<div class="date">Sinds ' + formatDate(user.created) + '</div>' +
    '</div>';
  card.insertBefore(btn, card.firstChild);
  card.insertBefore(inviteBtn, card.childNodes[1]);
  const img = card.querySelector("img");
  if (img) {
    img.onerror = function() {
      this.src = "data:image/svg+xml," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">' +
        '<rect width="256" height="256" fill="#eee"/>' +
        '<text x="128" y="140" text-anchor="middle" font-size="40" fill="#bbb">?</text></svg>');
    };
  }
  return card;
}

function toggleInvite(userId, card, btn) {
  if (invitedSet.has(userId)) {
    invitedSet.delete(userId);
    card.classList.remove("invited");
    btn.classList.remove("invited");
    btn.textContent = "📨";
    btn.title = "Markeer als uitgenodigd";
  } else {
    invitedSet.add(userId);
    card.classList.add("invited");
    btn.classList.add("invited");
    btn.textContent = "✓ Uitgenodigd";
    btn.title = "Uitgenodigd";
  }
  saveInvited();
}

function removeUser(userId, card) {
  history = history.filter(u => u.id !== userId);
  card.remove();        // remove from the UI first, so the ✕ always responds
  updateStats();
  try {
    saveCurrentGallery();
  } catch (e) {
    showToast("Fout bij verwijderen: " + e.message);
  }
}

function updateStats() {
  if (history.length === 0) {
    emptyMsg.style.display = "block";
    gallery.style.display = "none";
    stats.textContent = "";
  } else {
    emptyMsg.style.display = "none";
    gallery.style.display = "grid";
    stats.textContent = history.length + " speler" + (history.length !== 1 ? "s" : "") + " in galerij";
  }
}

function getFilterLetter() {
  const val = letterDropdown.value;
  // If dropdown has a full name (from optgroup), extract first letter
  if (val && val.length > 1) {
    return val.charAt(0).toUpperCase();
  }
  return val;
}

function renderGallery() {
  gallery.innerHTML = "";
  const letter = getFilterLetter();
  let filtered = history;
  if (letter) {
    filtered = history.filter(u => u.username.charAt(0).toUpperCase() === letter);
  }
  if (filtered.length === 0) {
    emptyMsg.style.display = "block";
    stats.textContent = letter ? "Geen resultaten voor '" + letter + "'" : "";
    return;
  }
  emptyMsg.style.display = "none";
  filtered.forEach(u => gallery.appendChild(renderCard(u)));
  updateStats();
}



let lastApiError = null;
async function searchUser(username) {
  try {
    const res = await fetch("/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username })
    });
    const data = await res.json();
    if (!data.ok) {
      lastApiError = data.message || "API error";
      if (data.rateLimited) return -3; // WordFeud rate limit — stop immediately
      return -2;
    }
    if (data.results && data.results.length > 0) {
      const u = data.results[0];
      const age = formatAge(u.created);
      if (age !== null) {
        if (!history.find(h => h.id === u.id)) {
          history.push(u);
          saveCurrentGallery();
        }
        searchedSet.add(normName(u.username));
        saveSearched();
        markMenuOptions();
        return 1;
      }
      return -1;
    }
  } catch(e) {
    lastApiError = "Network error";
    return -2;
  }
  return 0;
}

function generateVariations(name, yearsOnly) {
  const variations = new Set();
  const separators = ["", " ", "_", "#", "-"];
  if (yearsOnly) {
    // Years-only mode: just 1971–1981 as full and 2-digit years (71–81),
    // no base/digit/sequential candidates.
    for (let year = 1971; year <= 1981; year++) {
      for (const sep of separators) variations.add(name + sep + year);
      for (const sep of separators) variations.add(name + sep + String(year - 1900));
    }
    return Array.from(variations);
  }
  // Base name
  variations.add(name);
  // Trailing underscore
  variations.add(name + "_");
  // Years 1971-1985
  for (let year = 1971; year <= 1985; year++) {
    for (const sep of separators) variations.add(name + sep + year);
  }
  // Single digits 0-9
  for (let d = 0; d <= 9; d++) {
    for (const sep of separators) variations.add(name + sep + d);
  }
  // Sequential numbers: 1, 12, 123, 1234, 12345
  const seqNums = [1, 12, 123, 1234, 12345];
  for (const n of seqNums) {
    for (const sep of separators) variations.add(name + sep + n);
  }
  return Array.from(variations);
}

// ---- Search button availability (shared IP limit, live) ----
// WordFeud limits per IP address and every account goes out from this server,
// so they all share ONE limit window — switching accounts can't bypass it.
// While the IP is limited the server routes searches through Tor (a fresh
// exit IP), so the button stays available — it just labels itself as such.
// Only when Tor is disabled does the button lock with a live countdown until
// the server's background re-check clears the limit.
let searching = false;       // true while a search batch is running
let d_ipLimitedUntil = 0;    // shared IP limit (epoch ms, 0 = free)
let d_torEnabled = false;    // server has the Tor fallback available
let accountPollTimer = null; // extra-fast poll while the limit is active
let abortBatch = false;      // set by the "Stoppen" button while a batch is paused
let apiBackoffMs = 30 * 1000;  // initial pause when the API is exhausted via Tor
const MAX_API_BACKOFF_MS = 5 * 60 * 1000;
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function ipLimited() { return d_ipLimitedUntil > Date.now(); }
function renderSearchBtnState() {
  if (searching) return; // don't touch the button while a batch is running
  if (ipLimited()) {
    if (d_torEnabled) {
      searchBtn.disabled = false;
      searchBtn.classList.remove("locked");
      searchBtn.textContent = "Zoek Alle (via Tor)";
    } else {
      searchBtn.disabled = true;
      searchBtn.classList.add("locked");
      const s = Math.max(0, Math.ceil((d_ipLimitedUntil - Date.now()) / 1000));
      searchBtn.textContent = "API-limiet (IP) — " +
        Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") +
        " · geldt voor alle accounts";
    }
  } else {
    searchBtn.disabled = false;
    searchBtn.classList.remove("locked");
    searchBtn.textContent = "Zoek Alle";
  }
  // Poll more often while limited so we notice the limit clearing promptly;
  // go back to the normal 30s cadence once the limit is gone.
  if (ipLimited() && !accountPollTimer) {
    accountPollTimer = setInterval(refreshAccounts, 10000);
  } else if (!ipLimited() && accountPollTimer) {
    clearInterval(accountPollTimer);
    accountPollTimer = null;
  }
}

// Pause the batch (not stop it) while the API is unavailable — i.e. the
// shared WordFeud limit window is active, or Tor is exhausted past it. We
// watch the live countdown and poll /api/accounts; the server's background
// probe clears ipLimitedUntil the moment a probe gets through, and the next
// /search then goes direct again. minRetryAt (epoch ms, 0 = as soon as the
// window clears) is the earliest we'll retry — a growing backoff floor is
// only used when we got blocked again immediately (the block outlived the
// window). Returns false if the user pressed "Stoppen" while waiting.
async function pauseUntilApiAvailable(minRetryAt) {
  const banner = document.getElementById("searchBanner");
  const paint = () => {
    const now = Date.now();
    const target = Math.max(d_ipLimitedUntil, minRetryAt);
    const s = Math.max(0, Math.ceil((target - now) / 1000));
    const why = d_ipLimitedUntil > now ? "API-limiet actief (IP)" : "Tor geblokkeerd";
    banner.style.display = "flex";
    banner.className = "search-banner wait";
    banner.innerHTML = '<span class="stat" style="color:#e65100">⏳ ' + why +
      ' — pauze, hervat over ' + (Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0")) +
      '</span><button class="abort-pause" id="abortPauseBtn">✕ Stoppen</button>';
    document.getElementById("abortPauseBtn").onclick = () => { abortBatch = true; };
  };
  let tick = 0;
  while (!abortBatch) {
    const now = Date.now();
    if (d_ipLimitedUntil <= now && now >= minRetryAt) break; // API usable again
    paint();
    await sleep(1000);
    if (++tick % 3 === 0) await refreshAccounts(); // pick up the cleared limit
  }
  return !abortBatch;
}

// One big batch search. baseNames are the names to search; yearsOnly
// controls whether each name is expanded into year variations (1971-1981) or
// searched verbatim. Shared by the "Zoek Alle" button and the multi-select
// "Zoek geselecteerd" button.
async function runSearchBatch(baseNames, yearsOnly) {
  let list;
  if (yearsOnly) {
    // Expand each base name with the years-only pattern (union, deduped).
    const seen = new Set();
    list = [];
    for (const n of baseNames) {
      for (const v of generateVariations(n, true)) {
        if (!seen.has(v)) { seen.add(v); list.push(v); }
      }
    }
  } else {
    // Names are searched verbatim (single menu pick or pasted names).
    list = baseNames.slice();
  }
  // Resume-friendly: skip names already searched in a previous run (e.g. after
  // the batch was interrupted by the API limit). Only names ALREADY in the set
  // count — this run's base names are added below, so they are never skipped.
  const alreadyDone = new Set(list.filter(n => searchedSet.has(normName(n))));
  // Remember the base name(s) you asked to search for, so they show red in the menus
  for (const n of baseNames) searchedSet.add(normName(n));
  saveSearched();
  markMenuOptions();
  updateLookupBar();
  const todo = list.filter(n => !alreadyDone.has(n));
  if (todo.length === 0) {
    showToast("Alles al eerder doorzocht — begin een nieuwe naam");
    return;
  }
  searching = true;
  abortBatch = false;
  searchBtn.disabled = true;
  multiSearchBtn.disabled = true;
  searchBtn.textContent = "Zoek " + todo.length + " namen…";
  lastApiError = null;
  const banner = document.getElementById("searchBanner");
  banner.style.display = "none";
  let found = 0, tooOld = 0, notFound = 0, apiErrors = 0;
  for (const name of todo) {
    let result = await searchUser(name);
    // Even the Tor fallback can be exhausted (the exit is WAF-blocked and
    // every account via Tor is limited). Don't stop the batch: pause until
    // the API is available again, then retry this same name. The first block
    // waits just the limit window (a real limit clears on its own); if the
    // retry is ALSO blocked — the block outlived the window — a growing
    // backoff floor kicks in so we never hammer WordFeud in a tight loop.
    let retryAt = 0;
    while (result === -3 && !abortBatch) {
      const resumed = await pauseUntilApiAvailable(retryAt);
      if (!resumed) break; // user pressed "Stoppen"
      result = await searchUser(name);
      if (result === -3) retryAt = Date.now() + Math.min(MAX_API_BACKOFF_MS, apiBackoffMs);
      apiBackoffMs = Math.min(MAX_API_BACKOFF_MS, apiBackoffMs * 2);
    }
    if (result === -3) {
      // Aborted via "Stoppen" while paused. The found names are kept and the
      // rest stay skipped, so clicking the button again resumes the batch.
      apiErrors++;
      renderGallery();
      searching = false;
      multiSearchBtn.disabled = false;
      await refreshAccounts(); // pick up the fresh IP-limit data
      renderSearchBtnState();
      banner.style.display = "flex";
      banner.className = "search-banner err";
      banner.innerHTML = '<span class="stat">' + found + ' gevonden</span>' +
        (notFound ? '<span class="stat">' + notFound + ' niet gevonden</span>' : '') +
        '<span class="stat" style="color:#b71c1c">⚠ ' + (lastApiError || "WordFeud API-limiet") +
        ' — batch gestopt (klik opnieuw om te hervatten)</span>';
      return;
    }
    // Resumed (or never blocked): reset the backoff and hide the wait banner.
    apiBackoffMs = 30 * 1000;
    banner.style.display = "none";
    if (result === 1) { found++; renderGallery(); }
    else if (result === -1) tooOld++;
    else if (result === -2) apiErrors++;
    else notFound++;
    searchBtn.textContent = (d_torEnabled && ipLimited() ? "Zoeken via Tor… " : "Zoeken… ") +
      "(" + (found + tooOld + notFound + apiErrors) + "/" + todo.length + ")";
  }
  renderGallery();
  searching = false;
  multiSearchBtn.disabled = false;
  renderSearchBtnState(); // re-enable (or keep blocked) based on the active account
  // Show persistent banner — stays until next search
  banner.style.display = "flex";
  if (apiErrors > 0) {
    banner.className = "search-banner err";
    banner.innerHTML = '<span class="stat">' + found + ' gevonden</span>' +
      (tooOld ? '<span class="stat">' + tooOld + ' te oud</span>' : '') +
      (notFound ? '<span class="stat">' + notFound + ' niet gevonden</span>' : '') +
      '<span class="stat" style="color:#b71c1c">⚠ ' + apiErrors + ' API fout' + (apiErrors > 1 ? "en" : "") + (lastApiError ? ': ' + lastApiError : "") + '</span>';
  } else {
    banner.className = "search-banner ok";
    banner.innerHTML = '<span class="stat">' + found + ' gevonden</span>' +
      (tooOld ? '<span class="stat">' + tooOld + ' te oud</span>' : '') +
      (notFound ? '<span class="stat">' + notFound + ' niet gevonden</span>' : '');
  }
}

// "Zoek geselecteerd" — search every name ticked in the two menus as ONE
// batch. The "Alleen jaartallen" checkbox applies here just like on the
// other button.
multiSearchBtn.addEventListener("click", async () => {
  if (searching || (ipLimited() && !d_torEnabled)) return;
  const selected = multiSelected.slice();
  if (selected.length === 0) { showToast("Selecteer eerst namen in de menus hierboven"); return; }
  await runSearchBatch(selected, document.getElementById("yearOnly").checked);
});

// "Zoek Alle" — one name from a menu (the last clicked name) or the names
// pasted in the textarea; if nothing is typed but names are ticked in the
// menus, searches the whole selection. Use "Zoek geselecteerd" for the
// explicit multi-select batch.
searchBtn.addEventListener("click", async () => {
  if (searching || (ipLimited() && !d_torEnabled)) return;
  const namesInput = document.getElementById("names").value.trim();
  const selectedName = letterDropdown.value;
  const selectedPopular = popularDropdown.value;
  const yearsOnly = document.getElementById("yearOnly").checked;
  let baseNames;
  if (selectedPopular && popularNames.includes(selectedPopular)) {
    baseNames = [selectedPopular];
  } else if (selectedName && Object.values(dutchNames).flat().includes(selectedName)) {
    baseNames = [selectedName];
  } else if (namesInput) {
    baseNames = namesInput.split("\\n").map(s => s.trim()).filter(Boolean);
  } else if (multiSelected.length > 0) {
    baseNames = multiSelected.slice();
  } else {
    showToast("Selecteer een naam of plak namen hierboven");
    return;
  }
  await runSearchBatch(baseNames, yearsOnly);
});

letterDropdown.root.addEventListener("change", renderGallery);

document.getElementById("clearBtn").addEventListener("click", () => {
  if (confirm("Wis alle galerij geschiedenis?")) {
    history = [];
    saveCurrentGallery();
    renderGallery();
    showToast("Geschiedenis gewist");
  }
})

document.getElementById("saveGalleryBtn").addEventListener("click", () => {
  var name = galleryNameInput.value.trim();
  if (!name) { showToast("Geef een galerijnaam op"); return; }
  saveCurrentGallery();
  var key = "gallery_" + Date.now();
  galleries[key] = { name: name, count: history.length, updated: Date.now() };
  localStorage.setItem("wf_" + key, JSON.stringify(history));
  saveGalleriesMeta();
  renderGalleryList();
  showToast("Galerij opgeslagen (" + history.length + " spelers)");
});

document.getElementById("newGalleryBtn").addEventListener("click", () => {
  saveCurrentGallery();
  currentGalleryKey = "__current__";
  localStorage.setItem("wf_current_gallery", currentGalleryKey);
  history = [];
  localStorage.removeItem("wf___current__");
  renderGallery();
  showToast("Nieuwe galerij gestart");
});

document.getElementById("hideAvatarsBtn").addEventListener("click", () => {
  setHideAvatars(!hideAvatars);
});
updateHideAvatarsBtn();

// Live lookup: as you type/select a name, show whether it's already searched or uitgenodigd
document.getElementById("names").addEventListener("input", updateLookupBar);

rebuildInvitedNames();
markMenuOptions();
renderGallery();
renderGalleryList();

// --- WordFeud account selector ---
const accountListEl = document.getElementById("accountList");
const accountMsgEl = document.getElementById("accountMsg");
let d_accounts = []; // last known account list, for re-rendering after an error
function accountMsg(text, cls) {
  accountMsgEl.textContent = text || "";
  accountMsgEl.className = "account-msg" + (cls ? " " + cls : "");
}
// --- Per-account rate-limit badges ---
// The server tells us each account's rateLimitedUntil (epoch ms, 0 = free).
// We render a small badge next to every account and tick the countdown once a
// second. We also use it to unlock the search button as soon as the *active*
// (preferred) account is no longer limited.
let rateBadgeEls = {}; // label -> badge <span>
function fmtCountdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
function renderRateBadges() {
  const now = Date.now();
  for (const a of d_accounts) {
    const el = rateBadgeEls[a.label];
    if (!el) continue;
    const until = a.rateLimitedUntil || 0;
    if (until > now) {
      el.className = "rate-badge limited";
      el.innerHTML = "⏳ gelimiteerd <span class='rl-timer'>" + fmtCountdown(until - now) + "</span>";
      el.title = "API-limiet actief — nog " + fmtCountdown(until - now) + " minuten";
    } else {
      el.className = "rate-badge ok";
      el.textContent = "✓ beschikbaar";
      el.title = "API-limiet niet actief";
    }
  }
}
function renderAccounts(accounts) {
  rateBadgeEls = {};
  accountListEl.innerHTML = "";
  for (const a of accounts) {
    const row = document.createElement("div");
    row.className = "account-row" + (a.preferred ? " active" : "");
    const dot = document.createElement("span");
    dot.className = "account-dot " + (a.loggedIn ? "on" : "off");
    const info = document.createElement("div");
    info.className = "account-info";
    const lbl = document.createElement("div");
    lbl.className = "lbl";
    lbl.textContent = a.label;
    if (a.preferred) {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = "actief";
      lbl.appendChild(tag);
    }
    const badge = document.createElement("span");
    badge.className = "rate-badge unknown";
    badge.textContent = "…";
    lbl.appendChild(badge);
    rateBadgeEls[a.label] = badge;
    const mail = document.createElement("div");
    mail.className = "mail";
    mail.textContent = a.email + (a.loggedIn ? " · ingelogd" : " · niet ingelogd");
    info.appendChild(lbl);
    info.appendChild(mail);
    const btns = document.createElement("div");
    btns.className = "account-btns";
    const go = document.createElement("button");
    go.className = "go";
    go.textContent = a.preferred ? "✓ actief" : "Gebruik";
    go.disabled = a.preferred;
    go.onclick = async () => {
      go.textContent = "…";
      go.disabled = true;
      accountMsg("");
      try {
        const r = await fetch("/api/accounts/switch", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label: a.label })
        });
        const d = await r.json();
        if (!d.ok) throw new Error(d.error || "switch failed");
        d_accounts = d.accounts;
        d_ipLimitedUntil = d.ipLimitedUntil || 0;
        d_torEnabled = !!(d.tor && d.tor.enabled);
        renderAccounts(d.accounts);
        renderRateBadges();
        renderSearchBtnState(); // button reflects the shared IP limit
        if (d_ipLimitedUntil > Date.now()) {
          accountMsg(d_torEnabled
            ? "API-limiet (IP) actief — zoekingen gaan nu via Tor (iets langzamer)"
            : "API-limiet (IP) geldt voor alle accounts — wacht tot de limiet verlopen is", d_torEnabled ? "ok" : "err");
        } else {
          accountMsg("Zoek nu met " + a.label, "ok");
        }
      } catch (e) {
        accountMsg("Fout: " + e.message, "err");
        renderAccounts(d_accounts);
      }
    };
    btns.appendChild(go);
    if (accounts.length > 1) {
      const del = document.createElement("button");
      del.className = "del";
      del.textContent = "✕";
      del.title = "Account verwijderen";
      del.onclick = async () => {
        if (!confirm("Account “" + a.label + "” verwijderen?")) return;
        del.disabled = true;
        try {
          const r = await fetch("/api/accounts/delete", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: a.label })
          });
          const d = await r.json();
          if (!d.ok) throw new Error(d.error || "delete failed");
          renderAccounts(d.accounts);
          accountMsg("Account " + a.label + " verwijderd", "ok");
        } catch (e) {
          accountMsg("Fout: " + e.message, "err");
          del.disabled = false;
        }
      };
      btns.appendChild(del);
    }
    row.appendChild(dot);
    row.appendChild(info);
    row.appendChild(btns);
    accountListEl.appendChild(row);
  }
}
async function refreshAccounts() {
  try {
    const r = await fetch("/api/accounts");
    const d = await r.json();
    if (d.ok) {
      d_accounts = d.accounts;
      d_ipLimitedUntil = d.ipLimitedUntil || 0;
      d_torEnabled = !!(d.tor && d.tor.enabled);
      renderAccounts(d.accounts);
      renderRateBadges();
      renderSearchBtnState(); // keep the button in sync with the fresh account data
    }
  } catch {}
}
document.getElementById("accAddBtn").addEventListener("click", async () => {
  const label = document.getElementById("accLabel").value.trim();
  const email = document.getElementById("accEmail").value.trim();
  const password = document.getElementById("accPassword").value;
  if (!email || !password) { accountMsg("Vul e-mailadres en wachtwoord in", "err"); return; }
  const btn = document.getElementById("accAddBtn");
  btn.textContent = "Toevoegen…"; btn.disabled = true;
  accountMsg("Login aan het proberen met " + (email || "…") + "…");
  try {
    const r = await fetch("/api/accounts/add", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, email, password })
    });
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || "add failed");
    document.getElementById("accLabel").value = "";
    document.getElementById("accEmail").value = "";
    document.getElementById("accPassword").value = "";
    refreshAccounts();
    accountMsg("Account " + (label || email) + " toegevoegd en ingelogd", "ok");
  } catch (e) {
    accountMsg("Fout: " + e.message, "err");
  }
  btn.textContent = "➕ Toevoegen"; btn.disabled = false;
});
refreshAccounts();
// Poll the server for fresh per-account rate-limit state every 30s (the server
// itself only probes WordFeud every 2 min, so this just picks up new state).
setInterval(refreshAccounts, 30000);
// Tick the badge countdowns and the search-button countdown once a second so
// the mm:ss values move live without re-fetching; the button re-enables itself
// as soon as the active account's limit has passed.
setInterval(() => { renderRateBadges(); renderSearchBtnState(); }, 1000);
</script>
</body>
</html>`;

// Fetch avatar from S3 (avoids browser CORS issues)
async function fetchAvatar(userId) {
  try {
    const resp = await fetch("https://avatars-wordfeud-com.s3.amazonaws.com/256/" + userId);
    if (!resp.ok) return null;
    const buffer = Buffer.from(await resp.arrayBuffer());
    return buffer;
  } catch {
    return null;
  }
}

// Pool of WordFeud accounts. WordFeud rate-limits per IP, so all accounts
// share ONE limit window — the server searches with the `preferred` account
// and the frontend disables the search button (with a countdown) while the
// shared IP limit is active.
//
// The pool is stored on disk (DATA_DIR/accounts.json) so extra accounts you
// add from the UI survive container rebuilds. `preferred` is the account
// used for searches.
const DATA_DIR = process.env.DATA_DIR || "/data";
const ACCOUNTS_FILE = path.join(DATA_DIR, "accounts.json");
const DEFAULT_PASSWORD = "@@rsGewei1!2026";
const SEED_ACCOUNTS = [
  { label: "Nico",    email: process.env.WF_EMAIL || "nicokooijman@gmail.com", password: process.env.WF_PASSWORD || DEFAULT_PASSWORD },
  { label: "woord81", email: "gooischemeren@gmail.com",  password: DEFAULT_PASSWORD },
  { label: "winte",   email: "wintelligency@gmail.com",  password: DEFAULT_PASSWORD },
];

function loadAccountsFromDisk() {
  try {
    const raw = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, "utf8"));
    if (Array.isArray(raw) && raw.length) return raw;
  } catch {}
  return null;
}
let ACCOUNTS = (loadAccountsFromDisk() || SEED_ACCOUNTS).map(a => ({ ...a, cookie: null }));
function persistAccounts() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const slim = ACCOUNTS.map(({ label, email, password, preferred }) =>
      ({ label, email, password, preferred: !!preferred }));
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(slim, null, 2));
  } catch (e) {
    console.error("persistAccounts failed:", e.message);
  }
}
if (!ACCOUNTS.some(a => a.preferred)) { ACCOUNTS[0].preferred = true; }

// ---- Rate-limit tracking (shared IP) ----
// WordFeud enforces a rolling limit per IP address (~5 min), and every
// account in the pool goes out from this server — so all of them share ONE
// limit window. When we see a limit_exceed response we record it once
// (ipLimitedUntil) and mirror it onto every account so the per-account badges
// in the UI stay consistent. While limited we re-check with a single probe
// (one probe tells us the state of all accounts) instead of guessing.
const RATE_LIMIT_MS = 5 * 60 * 1000;   // how long we treat the IP as limited
const PROBE_INTERVAL_MS = 30 * 1000;   // re-check cadence WHILE limited
let ipLimitedUntil = 0;

function isIpLimited() { return ipLimitedUntil > Date.now(); }
function markRateLimited(acc, ms) {
  ipLimitedUntil = Date.now() + (ms || RATE_LIMIT_MS);
  for (const a of ACCOUNTS) a.rateLimitedUntil = ipLimitedUntil;
  // Keep the session cookie: the limit is per-account, not per-session, so
  // the session stays valid. Wiping it here forced a costly re-login through
  // Tor on the very next Tor search.
}
// Last account that got through via Tor. The limit is per-account, so this
// one is by definition NOT limited (for now) — try it FIRST on the next Tor
// search and skip the known-limited accounts' failed attempts.
let torWorkingLabel = null;
function torOrderedAccounts() {
  const list = orderedAccounts();
  const w = list.find(a => a.label === torWorkingLabel);
  if (!w) return list;
  return [w, ...list.filter(a => a !== w)];
}
function clearRateLimits() {
  ipLimitedUntil = 0;
  for (const a of ACCOUNTS) a.rateLimitedUntil = 0;
}
function isRateLimited(acc) {
  return !!(acc.rateLimitedUntil && acc.rateLimitedUntil > Date.now());
}

// One cheap search probe determines the state of the whole IP.
// Returns "ok", "limited", or "unknown" (login/network failure — keep state).
async function probeIpLimit() {
  for (const acc of ACCOUNTS) {
    if (!acc.cookie) { try { await loginAccount(acc); } catch { continue; } }
    if (!acc.cookie) continue;
    let res;
    try {
      res = await fetch(WF_BASE + "/wf/user/search/", {
        method: "POST",
        headers: {
          "Accept": "application/json", "Content-Type": "application/json",
          "Cookie": "sessionid=" + acc.cookie
        },
        body: JSON.stringify({ username_or_email: "___wfsearch_probe___" })
      });
    } catch { continue; }
    let b; try { b = await res.json(); } catch { b = null; }
    if (!b || typeof b !== "object") continue; // WAF block page / bad JSON
    const limited = b.status === "error" && typeof b.content?.type === "string" && b.content.type.includes("limit_exceed");
    if (limited) { markRateLimited(acc); return "limited"; }
    // Any other valid response (even "not found") means the IP is usable.
    clearRateLimits();
    return "ok";
  }
  return "unknown";
}

async function loginAccount(acc) {
  const hashedPassword = crypto.createHash("sha1").update(acc.password + "JarJarBinks9").digest("hex");
  const res = await fetch(WF_BASE + "/wf/user/login/email/", {
    method: "POST",
    headers: { "Accept": "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ email: acc.email, password: hashedPassword })
  });
  const raw = await res.text();
  const match = (res.headers.get("set-cookie") ?? "").match(/sessionid=([^;]+)/);
  // WordFeud's WAF sometimes answers with an HTML block page instead of JSON
  // when it sees too many requests. Handle that instead of crashing on parse.
  let body = null;
  try { body = JSON.parse(raw); } catch { body = null; }
  if (!body || typeof body !== "object") {
    throw new Error("WordFeud blokkeert de inlogpoging (te veel pogingen). Probeer het over een paar minuten opnieuw.");
  }
  if (body.status === "error") throw new Error("Login mislukt: " + (body.content?.type ?? "unknown"));
  if (!match) throw new Error("Geen sessie-cookie ontvangen");
  acc.cookie = match[1];
}

function orderedAccounts() {
  // Preferred account first (if it exists), then the rest in stored order.
  const pref = ACCOUNTS.find(a => a.preferred);
  const rest = ACCOUNTS.filter(a => a !== pref);
  return pref ? [pref, ...rest] : [...ACCOUNTS];
}

async function getAvailableAccount() {
  const list = orderedAccounts();
  for (let i = 0; i < list.length; i++) {
    const acc = list[i];
    if (acc.cookie) return acc;
    try { await loginAccount(acc); return acc; } catch {}
  }
  return null;
}

function accountSummary() {
  return {
    accounts: ACCOUNTS.map(a => ({
      label: a.label,
      email: a.email,
      preferred: !!a.preferred,
      loggedIn: !!a.cookie,
      rateLimitedUntil: a.rateLimitedUntil || 0, // 0 = not limited, else epoch ms
    })),
    ipLimitedUntil: ipLimitedUntil || 0, // shared IP limit (0 = free)
    tor: torStatus(), // { enabled, ready, starting } — Tor fallback state
    torWorking: torWorkingLabel || null, // account that got through via Tor last
  };
}

async function handleAccounts(req, res, url, jsonBody) {
  if (url.pathname === "/api/accounts" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, ...accountSummary() }));
  }
  if (url.pathname === "/api/accounts/switch" && req.method === "POST") {
    const { label } = jsonBody || {};
    const acc = ACCOUNTS.find(a => a.label === label);
    if (!acc) { res.writeHead(404, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ ok: false, error: "Account not found" })); }
    // Only log in if this account has no session yet. Reusing an existing
    // session avoids extra login requests that can trip WordFeud's WAF, and
    // note a re-login does NOT reset an account's rate limit (that is
    // per-account, not per-session) — the server will fall through to the
    // next account automatically when the limit is hit.
    if (!acc.cookie) {
      try {
        await loginAccount(acc);
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    }
    ACCOUNTS.forEach(a => { a.preferred = a === acc; });
    persistAccounts();
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, ...accountSummary() }));
  }
  if (url.pathname === "/api/accounts/add" && req.method === "POST") {
    const { label, email, password } = jsonBody || {};
    if (!email || !password) { res.writeHead(400, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ ok: false, error: "email en password verplicht" })); }
    if (ACCOUNTS.some(a => a.email.toLowerCase() === email.toLowerCase())) {
      res.writeHead(409, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: "Account met dit e-mailadres bestaat al" }));
    }
    const acc = { label: (label || email).trim(), email: email.trim(), password: String(password), preferred: false, cookie: null };
    try {
      await loginAccount(acc);
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: "Login mislukt: " + e.message }));
    }
    ACCOUNTS.push(acc);
    persistAccounts();
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, ...accountSummary() }));
  }
  if (url.pathname === "/api/accounts/delete" && req.method === "POST") {
    const { label } = jsonBody || {};
    const idx = ACCOUNTS.findIndex(a => a.label === label);
    if (idx === -1) { res.writeHead(404, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ ok: false, error: "Account not found" })); }
    if (ACCOUNTS.length <= 1) { res.writeHead(400, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ ok: false, error: "Kan het laatste account niet verwijderen" })); }
    const removed = ACCOUNTS[idx];
    ACCOUNTS.splice(idx, 1);
    if (removed.preferred && !ACCOUNTS.some(a => a.preferred)) ACCOUNTS[0].preferred = true;
    persistAccounts();
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, ...accountSummary() }));
  }
  return false; // not an account route
}

// Login all accounts in the background at startup so switching is instant.
Promise.allSettled(orderedAccounts().map(loginAccount));
// Pre-warm Tor at startup (background) so its one-time bootstrap (5-40s)
// never lands on a user's search. Also re-triggered on first limit detection.
if (TOR_ENABLED) ensureTor().catch(() => {});

// Background re-check: while the shared IP is rate-limited, probe once every
// 30s until it clears (one probe tells us the state of all accounts). When the
// IP is free we don't probe at all, so the poller costs zero API quota in
// steady state. `probeInFlight` prevents overlapping probes.
let probeInFlight = false;
async function runProbeCheck() {
  if (probeInFlight) return;
  if (!isIpLimited()) return; // free — nothing to re-check
  probeInFlight = true;
  try {
    const state = await probeIpLimit();
    console.log("[probe] IP limit re-check:", state);
  } catch (e) {
    console.error("[probe] re-check failed:", e.message);
  } finally {
    probeInFlight = false;
  }
}
setInterval(runProbeCheck, PROBE_INTERVAL_MS);


const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(HTML);
    return;
  }

  // Avatar proxy endpoint: GET /avatar/12345
  const avatarMatch = req.url && req.url.match(/^\/avatar\/(\d+)/);
  if (req.method === "GET" && avatarMatch) {
    const buffer = await fetchAvatar(avatarMatch[1]);
    if (buffer) {
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      res.end(buffer);
    } else {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Avatar not found");
    }
    return;
  }

  // Account management: GET /api/accounts, POST /api/accounts/{switch,add,delete}
  if (req.url.startsWith("/api/accounts")) {
    let body = "";
    if (req.method === "POST") for await (const chunk of req) body += chunk;
    let jsonBody = {};
    try { jsonBody = body ? JSON.parse(body) : {}; } catch { jsonBody = {}; }
    const url = new URL(req.url, "http://localhost");
    const handled = await handleAccounts(req, res, url, jsonBody);
    if (handled) return;
  }

  if (req.method === "POST" && req.url === "/search") {
    let body = "";
    for await (const chunk of req) body += chunk;
    let query;
    try { query = JSON.parse(body); } catch { query = {}; }
    const username = query.username?.trim();
    if (!username) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, message: "Username is required" }));
      return;
    }

    try {
      const apiFetch = (acc, url, options) => fetch(url, {
        ...options,
        headers: { ...options.headers, "Cookie": "sessionid=" + acc.cookie }
      }).then(async (res) => {
        const b = await res.json();
        const limited = b?.status === "error" && typeof b.content?.type === "string" && b.content.type.includes("limit_exceed");
        return { body: b, rateLimited: limited };
      });

      const acc = orderedAccounts()[0];
      if (!acc.cookie) {
        // Best effort: a login failure is not fatal while the IP is limited,
        // because the Tor fallback logs in on its own.
        try { await loginAccount(acc); } catch { /* Tor path re-logs in */ }
      }

      let results = null;
      let viaTor = false;
      let torAcc = null; // the account that got through via Tor (for the profile fetch)

      // Fast path: direct search while the IP is not known to be limited.
      if (!isIpLimited()) {
        const { body: searchBody, rateLimited: searchLimited } = await apiFetch(acc, WF_BASE + "/wf/user/search/", {
          method: "POST",
          headers: { "Accept": "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({ username_or_email: username })
        });
        if (searchLimited) {
          markRateLimited(acc); // record the shared window so the UI can show it
          // Pre-warm Tor in the background NOW (first limit detected) so its
          // bootstrap doesn't land on the first Tor search below.
          ensureTor().catch(() => {});
        } else if (searchBody?.status === "error") {
          acc.cookie = null; // bad session; will re-login on the next search
          res.writeHead(200, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ ok: false, message: "WordFeud API error: " + (searchBody.content?.type ?? "search failed") }));
        } else {
          // A valid, non-limited response: the IP is clearly usable, so clear
          // any stale limit flag.
          clearRateLimits();
          results = (searchBody?.content?.result ?? []).map(u => ({
            id: u.user_id ?? u.id,
            username: u.username
          }));
        }
      }

      // Slow path: the shared IP is limited — route through Tor. The WordFeud
      // limit is per-ACCOUNT (a limited account stays limited through many
      // fresh exits), so we rotate across accounts until one gets through.
      // The account that succeeded last time is tried first (it is by
      // definition not limited), so most searches finish in ONE attempt with
      // no circuit rotation. Exit-level failures (WAF, network) are handled
      // inside torSearch (poison the circuit, rotate, retry once).
      if (results === null && isIpLimited() && TOR_ENABLED) {
        for (const a of torOrderedAccounts()) {
          const r = await torSearch(a, username);
          if (r !== null) {
            results = r; viaTor = true; torAcc = a;
            torWorkingLabel = a.label; // remember: not limited (for now)
            break; // [] = not found (stop); null = limited/blocked (try next)
          }
        }
      }

      if (results === null) {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({
          ok: false, rateLimited: true,
          message: isIpLimited()
            ? "WordFeud API-limiet actief (IP)" + (TOR_ENABLED
                ? " — Tor-fallback mislukt (alle accounts via Tor ook gelimiteerd)"
                : " — probeer het over " + Math.ceil((ipLimitedUntil - Date.now()) / 60000) + " min")
            : "WordFeud API error"
        }));
      }

      // Account age (one extra call; via Tor too, since the IP is limited).
      if (results.length > 0) {
        try {
          if (viaTor) {
            const created = await torProfile(torAcc, results[0].id);
            if (created) results[0].created = created;
          } else {
            const { body: profileBody } = await apiFetch(acc, WF_BASE + "/wf/user/" + results[0].id + "/profile/", {
              headers: { "Accept": "application/json" }
            });
            if (profileBody?.content?.created) results[0].created = profileBody.content.created;
          }
        } catch {
          // profile fetch failed, continue without account age
        }
      }

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: results.length > 0,
        message: results.length === 0 ? "No users found" : undefined,
        results,
        viaTor: viaTor || undefined
      }));
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, message: "WordFeud API error: " + err.message }));
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not Found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Server running at http://0.0.0.0:" + PORT);
});
