/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import axios from "axios";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import config from "../../config.js";
import { getThumb, getThumbUrl } from "../../src/lib/core/media.js";
import { getCategories, getCommandsByCategory } from "../../src/lib/core/plugins.js";
import { sendHtmlCard, safeJson, escapeHtml } from "../../src/lib/features/rich-engine.js";

const pluginConfig = {
  name: "richmenu",
  alias: ["livemenu", "arcademenu", "richgames"],
  category: "rich",
  description: "Menu kategori seluruh fitur Elysia Assistant dalam tampilan HTML interaktif dengan thumbnail & tema warna adaptif",
  usage: ".richmenu",
  example: ".richmenu",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

const CATEGORY_EMOJIS = {
  owner: "👑", main: "🏠", tools: "🛠️", ai: "🤖", rpg: "⚔️", rich: "🕹️",
  stalker: "🔎", roleplay: "🎭", tebak: "🧩", game: "🎯", vercel: "▲",
  fun: "🎮", download: "📥", search: "🔍", sticker: "🖼️", group: "👥",
  audio: "🎧", audiofx: "🎛️", maker: "🎨", canvas: "🖌️", channel: "📢",
  clan: "🏰", cek: "🔮", menfess: "💌", user: "📊", anime: "🍥",
  convert: "🔄", premium: "💎", jpm: "📨", pushkontak: "📲", store: "🛒",
  crypto: "🪙", saham: "📈", kalkulator: "🧮", devtools: "💻", edukasi: "📚",
  islami: "🕌", primbon: "🌙", quotes: "💬",
};

// Palet default selaras dengan banner Elysia Assistant (obsidian gelap + sakura pink + crimson rose)
const DEFAULT_PALETTE = {
  bg: "#0e0812",
  panel: "#190f20",
  panel2: "#261630",
  acc: "#ff7eb6",
  acc2: "#e11d6d",
  accRgb: "255,126,182",
  soft: "#ffe0ef",
  muted: "#c9adc2",
  btnInk: "#120610",
};

let _thumbCache = { key: "", dataUri: "", palette: DEFAULT_PALETTE, ts: 0 };
const THUMB_TTL = 10 * 60 * 1000;

const clamp = (v, lo = 0, hi = 255) => Math.max(lo, Math.min(hi, Math.round(v)));
const toHex = (r, g, b) =>
  "#" + [r, g, b].map((v) => clamp(v).toString(16).padStart(2, "0")).join("");
const mixRgb = (a, b, t) => [
  clamp(a[0] + (b[0] - a[0]) * t),
  clamp(a[1] + (b[1] - a[1]) * t),
  clamp(a[2] + (b[2] - a[2]) * t),
];

function formatVersion(raw) {
  const v = String(raw || "v6 free").trim();
  return /^v/i.test(v) ? v : `v${v}`;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 1) + 1) % 1;
  if (s === 0) {
    const v = clamp(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [clamp(hue2rgb(h + 1 / 3) * 255), clamp(hue2rgb(h) * 255), clamp(hue2rgb(h - 1 / 3) * 255)];
}

async function extractPaletteFromBuffer(buf) {
  try {
    const { data } = await sharp(buf)
      .resize(32, 32, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const buckets = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    for (let i = 0; i < data.length; i += 3) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const [h, s, l] = rgbToHsl(r, g, b);
      if (l < 0.14 || l > 0.90 || s < 0.20) continue;
      const weight = (s * s) * (1 - Math.abs(l - 0.58) * 1.1);
      if (weight <= 0) continue;
      const idx = Math.min(11, Math.floor(h * 12));
      buckets[idx].w += weight;
      buckets[idx].r += r * weight;
      buckets[idx].g += g * weight;
      buckets[idx].b += b * weight;
    }

    buckets.sort((a, b) => b.w - a.w);
    const top = buckets[0];
    if (!top || top.w <= 0) return DEFAULT_PALETTE;

    const rawRgb = [top.r / top.w, top.g / top.w, top.b / top.w];
    const [h, s] = rgbToHsl(rawRgb[0], rawRgb[1], rawRgb[2]);

    // Palet dark-obsidian adaptif yang menjaga kontras & harmoni dengan banner (termasuk tema sakura-crimson Elysia)
    const accRgbArr = hslToRgb(h, Math.min(0.94, Math.max(0.72, s)), 0.72);
    const acc2RgbArr = hslToRgb(h + 0.04, Math.min(0.88, Math.max(0.68, s)), 0.52);
    const bgRgbArr = hslToRgb(h, Math.min(0.36, Math.max(0.22, s * 0.45)), 0.06);
    const panelRgbArr = hslToRgb(h, Math.min(0.38, Math.max(0.24, s * 0.48)), 0.11);
    const panel2RgbArr = hslToRgb(h, Math.min(0.42, Math.max(0.26, s * 0.52)), 0.16);
    const softRgbArr = mixRgb(accRgbArr, [255, 255, 255], 0.72);
    const mutedRgbArr = mixRgb(accRgbArr, [202, 194, 212], 0.62);

    const lum = (0.299 * accRgbArr[0] + 0.587 * accRgbArr[1] + 0.114 * accRgbArr[2]) / 255;
    return {
      bg: toHex(...bgRgbArr),
      panel: toHex(...panelRgbArr),
      panel2: toHex(...panel2RgbArr),
      acc: toHex(...accRgbArr),
      acc2: toHex(...acc2RgbArr),
      accRgb: accRgbArr.join(","),
      soft: toHex(...softRgbArr),
      muted: toHex(...mutedRgbArr),
      btnInk: lum > 0.52 ? "#120610" : "#ffffff",
    };
  } catch {
    return DEFAULT_PALETTE;
  }
}

async function resolveMenuThumbAndPalette() {
  const urls = [
    getThumbUrl("menu"),
    getThumbUrl("allmenu"),
    getThumbUrl("reply"),
  ].filter((u) => typeof u === "string" && u.trim().length > 0);
  const cacheKey = urls[0] || "local";

  if (_thumbCache.key === cacheKey && _thumbCache.dataUri && Date.now() - _thumbCache.ts < THUMB_TTL) {
    return { dataUri: _thumbCache.dataUri, palette: _thumbCache.palette };
  }

  let raw = null;
  try {
    const pre = getThumb("menu") || getThumb("allmenu") || getThumb("reply");
    if (Buffer.isBuffer(pre) && pre.length > 500) raw = pre;
  } catch {}

  if (!raw) {
    for (const u of urls) {
      try {
        let buf = null;
        if (/^https?:\/\//i.test(u)) {
          const res = await axios.get(u, {
            responseType: "arraybuffer",
            timeout: 12000,
            headers: { "User-Agent": "Mozilla/5.0" },
          });
          buf = Buffer.from(res.data);
        } else {
          const lp = path.resolve(process.cwd(), u);
          if (fs.existsSync(lp)) buf = fs.readFileSync(lp);
        }
        if (buf && buf.length > 500) {
          raw = buf;
          break;
        }
      } catch {}
    }
  }

  if (!raw) {
    const localCandidates = [
      path.join(process.cwd(), "src/media/menu.jpg"),
      path.join(process.cwd(), "src/media/allmenu.jpg"),
      path.join(process.cwd(), "src/assets/thumbs/levelup.jpg"),
    ];
    for (const p of localCandidates) {
      try {
        if (fs.existsSync(p)) {
          const b = fs.readFileSync(p);
          if (b.length > 500) {
            raw = b;
            break;
          }
        }
      } catch {}
    }
  }

  if (!raw) {
    return { dataUri: "", palette: DEFAULT_PALETTE };
  }

  try {
    const [bannerBuf, palette] = await Promise.all([
      sharp(raw)
        .rotate()
        .resize(460, 230, { fit: "cover", position: "attention" })
        .jpeg({ quality: 68, mozjpeg: true })
        .toBuffer(),
      extractPaletteFromBuffer(raw),
    ]);
    const dataUri = `data:image/jpeg;base64,${bannerBuf.toString("base64")}`;
    _thumbCache = { key: cacheKey, dataUri, palette, ts: Date.now() };
    return { dataUri, palette };
  } catch {
    return { dataUri: "", palette: DEFAULT_PALETTE };
  }
}

function buildCategoryPayload(m) {
  const categories = getCategories();
  const commandsByCategory = getCommandsByCategory();

  const order = [
    "main", "ai", "download", "search", "tools", "sticker", "maker", "canvas",
    "convert", "audio", "audiofx", "channel", "group", "fun", "game", "rich",
    "tebak", "rpg", "clan", "roleplay", "anime", "cek", "menfess", "stalker",
    "user", "crypto", "saham", "edukasi", "islami", "primbon", "quotes",
    "kalkulator", "devtools", "vercel", "store", "jpm", "premium", "pushkontak",
    "owner",
  ];

  const sorted = [...categories].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });

  const compactCats = [];
  let totalCmds = 0;

  for (const cat of sorted) {
    if (cat === "owner" && !m.isOwner) continue;
    const cmds = commandsByCategory[cat] || [];
    if (!cmds.length) continue;

    const icon = CATEGORY_EMOJIS[cat] || "📁";
    const label = cat.charAt(0).toUpperCase() + cat.slice(1);
    const seen = new Set();
    const names = [];

    for (const c of cmds) {
      const cmdName = typeof c === "string" ? c : c?.name || c?.cmd || "";
      if (!cmdName || seen.has(cmdName)) continue;
      seen.add(cmdName);
      names.push(cmdName);
    }

    if (!names.length) continue;
    totalCmds += names.length;
    compactCats.push([cat, label, icon, names.join(",")]);
  }

  return { compactCats, totalCmds };
}

function buildElysiaRichMenuHtml(prefix, botName, ownerName, versionText, thumbDataUri, palette, compactCats, totalCmds) {
  const pal = palette || DEFAULT_PALETTE;
  const heroBlock = thumbDataUri
    ? `<div class="hero"><img src="${thumbDataUri}" alt="${escapeHtml(botName)}"/><div class="hero-shade"></div><div class="hero-overlay"><div class="hero-brand"><span class="ver-badge">✦ ${escapeHtml(botName)} ${escapeHtml(versionText)}</span><div class="hero-sub">Interactive Feature Explorer • by ${escapeHtml(ownerName)}</div></div></div></div>`
    : `<div class="hero no-img"><div class="hero-overlay"><div class="hero-brand"><span class="ver-badge">✦ ${escapeHtml(botName)} ${escapeHtml(versionText)}</span><div class="hero-sub">Interactive Feature Explorer • by ${escapeHtml(ownerName)}</div></div></div></div>`;

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"/>
<title>${escapeHtml(botName)} — Rich Menu</title>
<style>
:root{--bg:${pal.bg};--panel:${pal.panel};--panel2:${pal.panel2};--acc:${pal.acc};--acc2:${pal.acc2};--rgb:${pal.accRgb};--soft:${pal.soft};--muted:${pal.muted};--ink:#fff7fb;--btn-ink:${pal.btnInk};--sys:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html,body{background:transparent;color:var(--ink);font-family:var(--sys);width:100%;}
.wrap{padding:6px;width:100%;}
.card{width:100%;max-width:600px;margin:0 auto;border-radius:16px;overflow:hidden;background:radial-gradient(120% 55% at 50% 0%,rgba(var(--rgb),.18),transparent 65%),var(--bg);border:1.5px solid rgba(var(--rgb),.45);box-shadow:0 12px 32px rgba(0,0,0,.6);}
.hero{position:relative;width:100%;aspect-ratio:2/1;overflow:hidden;background:linear-gradient(135deg,var(--panel),var(--panel2));border-bottom:1.5px solid rgba(var(--rgb),.35);}
.hero.no-img{aspect-ratio:auto;min-height:84px;}
.hero img{width:100%;height:100%;object-fit:cover;display:block;}
.hero-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,5,14,.06) 0%,rgba(10,5,14,.32) 55%,var(--bg) 100%);}
.hero-overlay{position:absolute;left:0;right:0;bottom:0;padding:10px 13px;display:flex;align-items:flex-end;justify-content:space-between;gap:8px;}
.hero.no-img .hero-overlay{position:relative;}
.hero-brand{min-width:0;}
.ver-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 11px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.35px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:var(--btn-ink);box-shadow:0 4px 14px rgba(var(--rgb),.42);}
.hero-sub{margin-top:4px;font-size:10.5px;font-weight:700;color:var(--soft);text-shadow:0 1px 6px rgba(0,0,0,.8);}
.hero-bar{padding:9px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--panel);border-bottom:1px solid rgba(var(--rgb),.22);}
.hero-title{font-size:12.5px;font-weight:800;letter-spacing:.35px;color:var(--soft);}
.pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800;background:rgba(var(--rgb),.16);border:1px solid rgba(var(--rgb),.42);color:var(--soft);}
.body{padding:10px 11px 12px;}
.top-bar{display:flex;gap:7px;align-items:center;margin-bottom:9px;}
.back-btn{flex:none;border:1px solid rgba(var(--rgb),.55);background:linear-gradient(135deg,var(--acc),var(--acc2));color:var(--btn-ink);border-radius:10px;padding:7px 11px;font-size:11px;font-weight:800;cursor:pointer;}
.back-btn:active{transform:scale(.95);}
.search-box{position:relative;flex:1;}
.search-box input{width:100%;padding:8px 11px 8px 30px;border-radius:10px;background:var(--panel);border:1.5px solid rgba(var(--rgb),.28);color:#fff;font-size:12px;font-weight:600;outline:none;}
.search-box input::placeholder{color:var(--muted);opacity:.85;}
.search-box input:focus{border-color:var(--acc);box-shadow:0 0 0 2px rgba(var(--rgb),.22);}
.search-ico{position:absolute;left:10px;top:50%;transform:translateY(-50%);font-size:12px;}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
.cat-card{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:12px;cursor:pointer;background:var(--panel);border:1px solid rgba(var(--rgb),.22);min-width:0;transition:transform .1s,border-color .15s,background .15s;}
.cat-card:active{transform:scale(.97);background:var(--panel2);border-color:var(--acc);}
.cat-ico{width:32px;height:32px;border-radius:9px;flex:none;display:flex;align-items:center;justify-content:center;font-size:15px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:var(--btn-ink);box-shadow:0 4px 10px rgba(var(--rgb),.30);}
.cat-name{font-size:11.5px;font-weight:800;text-transform:uppercase;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cat-cnt{font-size:10px;font-weight:700;color:var(--acc);margin-top:1px;}
.item{display:flex;align-items:center;gap:8px;padding:8px 9px;border-radius:11px;background:var(--panel);border:1px solid rgba(var(--rgb),.22);cursor:pointer;min-width:0;transition:transform .1s;}
.item:active{transform:scale(.97);}
.item.sel{background:linear-gradient(135deg,var(--acc),var(--acc2));border-color:var(--soft);color:var(--btn-ink);}
.item.sel .gname,.item.sel .gdesc{color:var(--btn-ink);}
.ico{width:28px;height:28px;border-radius:8px;flex:none;display:flex;align-items:center;justify-content:center;font-size:13px;background:rgba(var(--rgb),.18);border:1px solid rgba(var(--rgb),.35);}
.item.sel .ico{background:rgba(0,0,0,.18);border-color:transparent;}
.info{min-width:0;flex:1;}
.gname{font-size:11.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.gdesc{font-size:9.5px;font-weight:600;color:var(--muted);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pager{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;padding-top:8px;border-top:1px dashed rgba(var(--rgb),.28);}
.pbtn{border:1px solid rgba(var(--rgb),.48);background:rgba(var(--rgb),.14);color:var(--soft);border-radius:9px;padding:6px 11px;font-size:10.5px;font-weight:800;cursor:pointer;}
.pbtn:active{transform:scale(.95);}
.pbtn:disabled{opacity:.35;cursor:default;}
.pinfo{font-size:10.5px;color:var(--soft);font-weight:800;}
.confirm-bar{margin-top:10px;padding:8px 9px;border-radius:11px;background:var(--panel);border:1.5px solid rgba(var(--rgb),.40);display:flex;align-items:center;justify-content:space-between;gap:8px;}
.sel-input{flex:1;min-width:0;background:rgba(0,0,0,.38);border:1px solid rgba(var(--rgb),.28);border-radius:8px;padding:6px 9px;color:var(--soft);font-size:11.5px;font-weight:800;font-family:ui-monospace,monospace;outline:none;}
.confirm-btn{flex:none;border:0;border-radius:9px;padding:7px 12px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:var(--btn-ink);font-size:11px;font-weight:800;cursor:pointer;}
.confirm-btn:active{transform:scale(.95);}
.empty{grid-column:1 / -1;text-align:center;padding:18px 8px;color:var(--muted);font-size:11.5px;font-weight:700;}
.foot{margin-top:9px;padding-top:7px;border-top:1px solid rgba(var(--rgb),.16);display:flex;align-items:center;justify-content:space-between;font-size:9.5px;font-weight:800;color:var(--muted);letter-spacing:.35px;}
.toast{position:fixed;left:50%;bottom:12px;transform:translateX(-50%) translateY(16px);opacity:0;pointer-events:none;transition:.18s;z-index:99;background:linear-gradient(135deg,var(--acc),var(--acc2));color:var(--btn-ink);box-shadow:0 6px 20px rgba(0,0,0,.45);padding:7px 14px;border-radius:999px;font-size:11px;font-weight:800;}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0);}
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    ${heroBlock}
    <div class="hero-bar">
      <div class="hero-title" id="heroTitle">✦ Kategori Fitur Bot</div>
      <span class="pill" id="cnt">${compactCats.length} Kategori • ${totalCmds} Fitur</span>
    </div>
    <div class="body">
      <div class="top-bar">
        <button class="back-btn" id="backBtn" style="display:none;">◀ Kategori</button>
        <div class="search-box">
          <span class="search-ico">🔍</span>
          <input id="q" type="text" placeholder="Cari kategori atau fitur... (sticker, ai, tools)"/>
        </div>
      </div>
      <div class="grid" id="content"></div>
      <div class="pager" id="pager">
        <button class="pbtn" id="prev">◀ Prev</button>
        <span class="pinfo" id="pinfo">Hal 1 / 1</span>
        <button class="pbtn" id="next">Next ▶</button>
      </div>
      <div class="confirm-bar" id="confirmBar" style="display:none;">
        <input class="sel-input" id="selInput" type="text" readonly value=""/>
        <button class="confirm-btn" id="confirmBtn">📋 Copy</button>
      </div>
      <div class="foot">
        <span>✦ ${escapeHtml(botName)} ${escapeHtml(versionText)}</span>
        <span>dev · ${escapeHtml(ownerName)}</span>
      </div>
    </div>
  </div>
</div>
<div class="toast" id="toast">Command disalin!</div>
<script>
const PREFIX=${safeJson(prefix)};
const RAW=${safeJson(compactCats)};
const CATEGORIES=[],COMMANDS=[];
for(const c of RAW){const list=c[3]?c[3].split(","):[];CATEGORIES.push({id:c[0],name:c[1],icon:c[2],count:list.length});for(const cmd of list){COMMANDS.push({cmd,cat:c[0],catName:c[1],icon:c[2]});}}
const PER_PAGE=8;
let activeCat=null,page=1,selectedCmd=null,toastTimer;
const contentEl=document.getElementById("content"),cntEl=document.getElementById("cnt"),heroTitleEl=document.getElementById("heroTitle"),backBtn=document.getElementById("backBtn"),qEl=document.getElementById("q"),pagerEl=document.getElementById("pager"),prevBtn=document.getElementById("prev"),nextBtn=document.getElementById("next"),pinfoEl=document.getElementById("pinfo"),confirmBar=document.getElementById("confirmBar"),selInput=document.getElementById("selInput"),confirmBtn=document.getElementById("confirmBtn"),toastEl=document.getElementById("toast");
function showToast(msg){toastEl.textContent=msg;toastEl.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove("show"),2000);}
function copyTextSafe(text){let ok=false;try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).catch(()=>{});ok=true;}}catch{}try{selInput.value=text;selInput.focus();selInput.select();selInput.setSelectionRange(0,text.length);if(document.execCommand&&document.execCommand("copy"))ok=true;}catch{}return ok;}
function render(){
  const kw=qEl.value.trim().toLowerCase();
  if(!activeCat&&!kw){
    backBtn.style.display="none";
    heroTitleEl.textContent="✦ Kategori Fitur Bot";
    cntEl.textContent=CATEGORIES.length+" Kategori • "+COMMANDS.length+" Fitur";
    const tp=Math.max(1,Math.ceil(CATEGORIES.length/PER_PAGE));
    if(page>tp)page=tp;if(page<1)page=1;
    pagerEl.style.display=tp>1?"flex":"none";
    pinfoEl.textContent="Hal "+page+" / "+tp;
    prevBtn.disabled=page<=1;nextBtn.disabled=page>=tp;
    const slice=CATEGORIES.slice((page-1)*PER_PAGE,page*PER_PAGE);
    contentEl.innerHTML=slice.map(c=>'<div class="cat-card" data-cat="'+c.id+'"><div class="cat-ico">'+c.icon+'</div><div style="min-width:0;flex:1;"><div class="cat-name">'+c.name+'</div><div class="cat-cnt">'+c.count+' fitur ▸</div></div></div>').join("");
    return;
  }
  backBtn.style.display=activeCat?"inline-block":"none";
  const catObj=CATEGORIES.find(c=>c.id===activeCat);
  heroTitleEl.textContent=kw?"🔍 Hasil Pencarian":(catObj?catObj.icon+" "+catObj.name:"Daftar Fitur");
  const filtered=COMMANDS.filter(c=>(!activeCat||c.cat===activeCat)&&(!kw||c.cmd.toLowerCase().includes(kw)||c.cat.toLowerCase().includes(kw)));
  cntEl.textContent=filtered.length+" Fitur";
  const tp=Math.max(1,Math.ceil(filtered.length/PER_PAGE));
  if(page>tp)page=tp;if(page<1)page=1;
  pagerEl.style.display=tp>1?"flex":"none";
  pinfoEl.textContent="Hal "+page+" / "+tp;
  prevBtn.disabled=page<=1;nextBtn.disabled=page>=tp;
  if(!filtered.length){contentEl.innerHTML='<div class="empty">Fitur tidak ditemukan ✨</div>';return;}
  const slice=filtered.slice((page-1)*PER_PAGE,page*PER_PAGE);
  contentEl.innerHTML=slice.map(c=>'<div class="item'+(selectedCmd===c.cmd?' sel':'')+'" data-cmd="'+c.cmd+'"><div class="ico">'+c.icon+'</div><div class="info"><div class="gname">'+PREFIX+c.cmd+'</div><div class="gdesc">'+c.catName+'</div></div></div>').join("");
}
contentEl.addEventListener("click",ev=>{
  const catCard=ev.target.closest(".cat-card");
  if(catCard){activeCat=catCard.getAttribute("data-cat");page=1;render();return;}
  const cmdCard=ev.target.closest(".item");
  if(cmdCard){selectedCmd=cmdCard.getAttribute("data-cmd");const fullCmd=PREFIX+selectedCmd;confirmBar.style.display="flex";selInput.value=fullCmd;confirmBtn.textContent="📋 Copy";render();}
});
backBtn.addEventListener("click",()=>{activeCat=null;qEl.value="";page=1;render();});
confirmBtn.addEventListener("click",()=>{if(!selectedCmd)return;const fullCmd=PREFIX+selectedCmd;copyTextSafe(fullCmd);showToast("✅ "+fullCmd+" disalin!");});
prevBtn.addEventListener("click",()=>{if(page>1){page--;render();}});
nextBtn.addEventListener("click",()=>{page++;render();});
qEl.addEventListener("input",()=>{page=1;render();});
render();
</script>
</body>
</html>`;
}

async function sendRichMenu(m, { sock, config: botConfig } = {}) {
  const activeCfg = botConfig || config;
  const p = m.prefix || activeCfg.command?.prefix || ".";
  const botName = activeCfg.bot?.name || "Elysia Assistant";
  const ownerName = activeCfg.owner?.name || activeCfg.bot?.developer || "Arthazy";
  const versionText = formatVersion(activeCfg.bot?.version);

  const [{ dataUri, palette }, { compactCats, totalCmds }] = await Promise.all([
    resolveMenuThumbAndPalette(),
    Promise.resolve(buildCategoryPayload(m)),
  ]);

  const html = buildElysiaRichMenuHtml(
    p,
    botName,
    ownerName,
    versionText,
    dataUri,
    palette,
    compactCats,
    totalCmds
  );

  const ok = await sendHtmlCard(sock, m, html, `${botName} — Rich Menu`, "🕹️", {
    quoted: m,
  });

  if (!ok) {
    const fallback =
      `🕹️ *${botName.toUpperCase()} — RICH MENU* (${versionText})\n\n` +
      compactCats.map((c) => `  • ${c[2]} *${c[1]}* (${c[3].split(",").length} fitur)`).join("\n") +
      `\n\nKetik *${p}allmenu <kategori>* untuk membuka daftar fitur.`;
    await m.reply(fallback);
  }
  return ok;
}

async function handler(m, ctx) {
  return sendRichMenu(m, ctx);
}

export { pluginConfig as config, handler, sendRichMenu };
