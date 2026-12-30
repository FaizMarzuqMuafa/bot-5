/**
 * Creator : Ryza
 * Ch : https://whatsapp.com/channel/0029VbE4NyXFSAt8jKbRHt2o
 *
 * note : don't claim this code
 * ESM + Anti-403 (got-scraping TLS impersonation + browser headers + cookie warm-up + axios/fetch fallback)
 */

import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import axios from "axios";
import { fileURLToPath } from "url";

const BASE = "https://templateviral.web.id";
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

const cookieStore = new Map();
let _gotScraping = undefined;
let _lastWarmupAt = 0;

async function getGotScraping() {
  if (_gotScraping !== undefined) return _gotScraping;
  try {
    const mod = await import("got-scraping");
    const fn = mod?.gotScraping || mod?.default?.gotScraping || mod?.default || null;
    _gotScraping = typeof fn === "function" ? fn : null;
  } catch {
    _gotScraping = null;
  }
  return _gotScraping;
}

function absorbCookies(setCookieHeader) {
  if (!setCookieHeader) return;
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const raw of list) {
    const first = String(raw || "").split(";")[0]?.trim();
    if (!first) continue;
    const eq = first.indexOf("=");
    if (eq <= 0) continue;
    const name = first.slice(0, eq).trim();
    const val = first.slice(eq + 1).trim();
    if (name) cookieStore.set(name, val);
  }
}

function getCookieHeader() {
  if (!cookieStore.size) return "";
  return [...cookieStore.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function buildHeaders(extra = {}, { isJson = true, isPage = false } = {}) {
  const base = isPage
    ? {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        "Upgrade-Insecure-Requests": "1",
        "Sec-Fetch-Site": "none",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-User": "?1",
        "Sec-Fetch-Dest": "document",
      }
    : {
        Accept: isJson ? "application/json, text/plain, */*" : "*/*",
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        Origin: BASE,
        Referer: `${BASE}/`,
        "Sec-Fetch-Site": "same-origin",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Dest": "empty",
      };

  const merged = { ...base, ...extra };
  const cookie = getCookieHeader();
  if (cookie && !merged.Cookie && !merged.cookie) {
    merged.Cookie = cookie;
  }
  return merged;
}

async function rawRequest(url, opts = {}, { binary = false, isPage = false } = {}) {
  const method = String(opts.method || "GET").toUpperCase();
  const timeoutMs = Number(opts.timeoutMs) || (binary ? 90_000 : 30_000);
  const headers = buildHeaders(opts.headers || {}, { isJson: !binary && !isPage, isPage });
  const body = opts.body;

  // 1. Primary: got-scraping (TLS + HTTP/2 Chrome impersonation untuk melewati blokir 403 WAF/Cloudflare)
  const gotScraping = await getGotScraping();
  if (gotScraping) {
    try {
      const res = await gotScraping(url, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
        responseType: binary ? "buffer" : "text",
        throwHttpErrors: false,
        followRedirect: true,
        timeout: { request: timeoutMs },
        headerGeneratorOptions: {
          browsers: [{ name: "chrome", minVersion: 120 }],
          devices: ["desktop"],
          operatingSystems: ["windows"],
        },
      });
      absorbCookies(res.headers?.["set-cookie"]);
      if (res.statusCode !== 403 || isPage) {
        return {
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          body: res.body,
          headers: res.headers || {},
          via: "got-scraping",
        };
      }
    } catch {}
  }

  // 2. Fallback: axios dengan header browser lengkap + cookie
  try {
    const res = await axios({
      url,
      method,
      headers: {
        "User-Agent": BROWSER_UA,
        "Sec-Ch-Ua": '"Chromium";v="134", "Not:A-Brand";v="24", "Google Chrome";v="134"',
        "Sec-Ch-Ua-Mobile": "?0",
        "Sec-Ch-Ua-Platform": '"Windows"',
        ...headers,
      },
      ...(body !== undefined ? { data: body } : {}),
      responseType: binary ? "arraybuffer" : "text",
      validateStatus: () => true,
      timeout: timeoutMs,
      maxRedirects: 5,
    });
    absorbCookies(res.headers?.["set-cookie"]);
    const outBody = binary ? Buffer.from(res.data) : typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    if (res.status !== 403 || isPage) {
      return {
        ok: res.status >= 200 && res.status < 300,
        status: res.status,
        body: outBody,
        headers: res.headers || {},
        via: "axios",
      };
    }
  } catch {}

  // 3. Last resort: native fetch dengan header browser lengkap
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: {
        "User-Agent": BROWSER_UA,
        ...headers,
      },
      ...(body !== undefined ? { body } : {}),
      signal: ctl.signal,
    });
    const sc = typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : res.headers.get("set-cookie");
    absorbCookies(sc);
    const outBody = binary ? Buffer.from(await res.arrayBuffer()) : await res.text();
    return {
      ok: res.ok,
      status: res.status,
      body: outBody,
      headers: {},
      via: "fetch",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function warmupSession(force = false) {
  const now = Date.now();
  if (!force && cookieStore.size > 0 && now - _lastWarmupAt < 5 * 60 * 1000) return;
  _lastWarmupAt = now;
  try {
    await rawRequest(`${BASE}/`, { method: "GET", timeoutMs: 15_000 }, { isPage: true });
  } catch {}
}

async function smartRequest(url, opts = {}, { binary = false } = {}) {
  let res = await rawRequest(url, opts, { binary });
  if (res.status === 403) {
    // Warm-up cookie dari homepage lalu coba ulang sekali
    await warmupSession(true);
    res = await rawRequest(url, opts, { binary });
  }
  return res;
}

async function fetchJson(url, opts = {}) {
  const res = await smartRequest(url, opts, { binary: false });
  const text = String(res.body ?? "");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    if (res.status === 403) {
      throw new Error(
        data?.error ||
          `HTTP 403 (akses ditolak proteksi Cloudflare/WAF) pada ${url}. Coba lagi beberapa saat atau cek IP server.`
      );
    }
    throw new Error(data?.error || `HTTP ${res.status} for ${url}`);
  }
  return data;
}

function formatTemplate(item) {
  return {
    id: item.id,
    title: item.title,
    app: item.app,
    tier: item.tier,
    ai: item.ai,
    ratio: item.ratio,
    width: item.width,
    height: item.height,
    duration_s: item.duration_s,
    slots: item.slots,
    tiktokUsername: item.tiktokUsername || null,
    author: item.author || null,
    songs: item.songs || [],
    page_url: `${BASE}/t/${encodeURIComponent(item.id)}`,
    cover_url: `${BASE}/api/t/${encodeURIComponent(item.id)}/cover.webp`,
    preview_mp4: item.preview ? `${BASE}/api/t/${encodeURIComponent(item.id)}/preview.mp4` : null,
  };
}

export async function home({ limit = 20, offset = 0, app, ratio, slots } = {}) {
  const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (app) qs.set("app", app);
  if (ratio) qs.set("ratio", ratio);
  if (slots) qs.set("slots", String(slots));
  const data = await fetchJson(`${BASE}/api/templates?${qs}`);
  return {
    total_available: data.counts?.all ?? null,
    next: data.next != null ? Number(data.next) : null,
    items: (data.items || []).map(formatTemplate),
  };
}

export async function search(query, { limit = 20, offset = 0, app, ratio, slots } = {}) {
  if (!query || !String(query).trim()) {
    throw new Error("Query search wajib diisi");
  }
  const qs = new URLSearchParams({
    q: String(query).trim(),
    limit: String(limit),
    offset: String(offset),
  });
  if (app) qs.set("app", app);
  if (ratio) qs.set("ratio", ratio);
  if (slots) qs.set("slots", String(slots));
  const data = await fetchJson(`${BASE}/api/templates?${qs}`);
  return {
    query: String(query).trim(),
    next: data.next != null ? Number(data.next) : null,
    items: (data.items || []).map(formatTemplate),
  };
}

export async function getTemplateJob(templateId) {
  if (!templateId) throw new Error("templateId wajib diisi");
  return fetchJson(`${BASE}/api/t/${encodeURIComponent(templateId)}/job`);
}

function resolveOutputConfig(
  jobInfo,
  { res = 1080, width, height, fps, bitrate, audioBitrate = 192_000 } = {}
) {
  const scene = jobInfo.scene || jobInfo.meta || {};
  const srcW = Number(scene.width) || 720;
  const srcH = Number(scene.height) || 1280;
  const srcFps = Number(scene.fps) || 60;
  const targetRes = typeof res === "string" ? Number(res.replace(/[^0-9]/g, "")) : Number(res);
  const shortSide = Math.min(srcW, srcH);
  const scale =
    targetRes && (targetRes < shortSide || jobInfo.engine === "am") ? targetRes / shortSide : 1;
  const outW = width || Math.max(2, Math.round(srcW * scale) & ~1);
  const outH = height || Math.max(2, Math.round(srcH * scale) & ~1);
  const outFps = fps === "source" || !fps ? srcFps : Number(fps);
  const autoBitrate = Math.round(outW * outH * outFps * 0.14);
  const vBitrate = bitrate
    ? Number(bitrate)
    : Math.max(1_500_000, Math.min(20_000_000, autoBitrate));
  return {
    width: outW,
    height: outH,
    fps: outFps,
    bitrate: vBitrate,
    audioBitrate: Number(audioBitrate) || 192_000,
  };
}

export async function exportTemplate(
  templateId,
  photoPaths,
  {
    outputPath = path.join(os.tmpdir(), `export-${templateId}.mp4`),
    res = 1080,
    width,
    height,
    fps,
    bitrate,
    audioBitrate = 192_000,
    texts = {},
    timeoutMs = 180_000,
  } = {}
) {
  if (!templateId) throw new Error("templateId wajib diisi");
  if (!Array.isArray(photoPaths) || !photoPaths.length) {
    throw new Error("photoPaths wajib diisi minimal 1 path file foto");
  }
  for (const p of photoPaths) {
    if (!fs.existsSync(p)) throw new Error(`File foto tidak ditemukan: ${p}`);
  }

  const jobInfo = await getTemplateJob(templateId);
  const slotDefs = jobInfo.slots || [];
  if (!slotDefs.length) {
    throw new Error(`Template ${templateId} tidak memiliki slot foto`);
  }

  const files = photoPaths.map((p) => {
    const buf = fs.readFileSync(p);
    const sha = crypto.createHash("sha256").update(buf).digest("hex");
    const ext = path.extname(p).toLowerCase();
    const type =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
        ? "image/webp"
        : ext === ".mp4"
        ? "video/mp4"
        : "image/jpeg";
    return { path: p, name: path.basename(p), buf, sha, type };
  });

  const uniqueHashes = [...new Set(files.map((f) => f.sha))];
  const { missing = [] } = await fetchJson(`${BASE}/api/render/blobs/check`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ hashes: uniqueHashes }),
  });

  for (const sha of missing) {
    const f = files.find((x) => x.sha === sha);
    const up = await smartRequest(
      `${BASE}/api/render/blobs/${sha}`,
      {
        method: "PUT",
        headers: { "content-type": "application/octet-stream" },
        body: f.buf,
        timeoutMs: 60_000,
      },
      { binary: false }
    );
    if (!up.ok) throw new Error(`Upload blob gagal (${sha}): HTTP ${up.status}`);
  }

  const slotsPayload = {};
  for (let i = 0; i < slotDefs.length; i++) {
    const s = slotDefs[i];
    const f = files[i % files.length];
    slotsPayload[s.key] = {
      sha: f.sha,
      kind: "image",
      info: { kind: "image" },
      crop: null,
      trimStartSec: 0,
      type: f.type,
      name: f.name,
    };
  }

  const output = resolveOutputConfig(jobInfo, { res, width, height, fps, bitrate, audioBitrate });
  const job = await fetchJson(`${BASE}/api/render/jobs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      templateId: String(templateId),
      mode: "export",
      output,
      slots: slotsPayload,
      texts,
    }),
  });

  const start = Date.now();
  let finalState = null;
  while (Date.now() - start < timeoutMs) {
    const st = await fetchJson(`${BASE}/api/render/jobs/${job.id}`);
    if (st.state === "done") {
      finalState = st;
      break;
    }
    if (st.state === "failed") {
      throw new Error(st.error || "Cloud render failed");
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  if (!finalState) throw new Error("Render timeout");

  const mp4Res = await smartRequest(
    `${BASE}/api/render/jobs/${job.id}/result`,
    { method: "GET", timeoutMs: 120_000 },
    { binary: true }
  );
  if (!mp4Res.ok) throw new Error(`Download result gagal: HTTP ${mp4Res.status}`);
  const outBuf = Buffer.isBuffer(mp4Res.body) ? mp4Res.body : Buffer.from(mp4Res.body);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, outBuf);

  return {
    jobId: job.id,
    templateId: String(templateId),
    slots_used: slotDefs.length,
    photos_input: files.length,
    uploaded_blobs: missing.length,
    reused_blobs: uniqueHashes.length - missing.length,
    outputPath,
    size_bytes: outBuf.length,
    meta: finalState.meta || null,
  };
}

export function parseFlags(args) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const v = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : "true";
      flags[k] = v;
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

export default { home, search, getTemplateJob, exportTemplate, parseFlags };

// Mode CLI (ekuivalen dengan if (require.main === module))
const __filename = fileURLToPath(import.meta.url);
const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isMain) {
  (async () => {
    const [, , cmd, ...rawArgs] = process.argv;
    const { pos, flags } = parseFlags(rawArgs);
    if (cmd === "home") {
      const limit = Number(pos[0] || flags.limit || 10);
      const offset = Number(pos[1] || flags.offset || 0);
      console.log(
        JSON.stringify(
          await home({ limit, offset, app: flags.app, ratio: flags.ratio, slots: flags.slots }),
          null,
          2
        )
      );
    } else if (cmd === "search") {
      const q = pos.join(" ");
      console.log(
        JSON.stringify(
          await search(q, {
            limit: Number(flags.limit || 10),
            app: flags.app,
            ratio: flags.ratio,
            slots: flags.slots,
          }),
          null,
          2
        )
      );
    } else if (cmd === "export") {
      const [id, photosArg, outPos] = pos;
      const photos = (photosArg || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await exportTemplate(id, photos, {
        outputPath: flags.out || outPos || path.join(os.tmpdir(), `export-${id}.mp4`),
        res: flags.res || 1080,
        fps: flags.fps ? (flags.fps === "source" ? "source" : Number(flags.fps)) : undefined,
        bitrate: flags.bitrate ? Number(flags.bitrate) : undefined,
        audioBitrate: flags.audio ? Number(flags.audio) : 192_000,
        texts: flags.texts ? JSON.parse(flags.texts) : {},
      });
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(
        "Usage:\n" +
          "  node templateviral.js home [limit] [offset] [--app alight-motion|capcut] [--ratio 9:16]\n" +
          "  node templateviral.js search <query> [--limit 10] [--app alight-motion|capcut]\n" +
          "  node templateviral.js export <templateId> <photo1,photo2,...> [output.mp4] [--res 480|720|1080] [--fps 30|60|source] [--bitrate 8000000] [--audio 192000]"
      );
    }
  })().catch((e) => {
    console.error("Error:", e.message);
    process.exit(1);
  });
}
