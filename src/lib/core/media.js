import axios from "axios";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import config from "../../../config.js";
import thumbnailSettings from "../../settings/thumbnail.js";
import { getDatabase } from "../data/database.js";

const settingsThumbUrl = thumbnailSettings.thumbUrl;
const BLANK = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=",
  "base64"
);
const cache = new Map();
const pending = new Map();

const MEDIA_DIR_REL = "src/media";
const MEDIA_EXTS = [".jpg", ".jpeg", ".png", ".webp"];

// Semua key thumbnail kecil/balasan disatukan ke key `reply`
const THUMB_KEY_ALIAS = {
  small: "reply",
  quoted: "reply",
  location: "reply",
  fakeQuoted: "reply",
  fakequoted: "reply",
};

// Key yang tidak boleh diam-diam jatuh ke `reply` bila sengaja dikosongkan
const STRICT_KEYS = new Set(["welcome", "goodbye", "ppKosong"]);

function resolveThumbKey(key = "menu") {
  const k = String(key || "menu").trim();
  return THUMB_KEY_ALIAS[k] || THUMB_KEY_ALIAS[k.toLowerCase()] || k;
}

function findLocalMedia(key) {
  if (!key) return "";
  const safe = String(key).replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safe) return "";
  for (const ext of MEDIA_EXTS) {
    const rel = `${MEDIA_DIR_REL}/${safe}${ext}`;
    if (fs.existsSync(path.resolve(process.cwd(), rel))) {
      return rel;
    }
  }
  return "";
}

function override(name) {
  try {
    return getDatabase()?.setting?.("mediaUrl")?.[name] || "";
  } catch {
    return "";
  }
}

export function getThumbUrl(key = "menu") {
  const map = config.thumbUrl || settingsThumbUrl || {};
  const resolvedKey = resolveThumbKey(key);
  const direct =
    override(resolvedKey) ||
    override(key) ||
    map[resolvedKey] ||
    map[key] ||
    findLocalMedia(resolvedKey) ||
    findLocalMedia(key);

  if (direct) return direct;
  if (STRICT_KEYS.has(resolvedKey) || STRICT_KEYS.has(key)) return "";

  return (
    override("reply") ||
    map.reply ||
    findLocalMedia("reply") ||
    override("default") ||
    map.default ||
    ""
  );
}

function readLocalSync(src) {
  if (!src || /^https?:\/\//i.test(src)) return null;
  if (cache.has(src)) return cache.get(src);
  try {
    const buf = fs.readFileSync(path.resolve(process.cwd(), src));
    if (buf?.length) {
      cache.set(src, buf);
      return buf;
    }
  } catch {}
  return null;
}

async function download(url) {
  if (!url) return null;
  if (cache.has(url)) return cache.get(url);
  if (pending.has(url)) return pending.get(url);
  if (!/^https?:\/\//i.test(url)) {
    const job = fs.promises
      .readFile(path.resolve(process.cwd(), url))
      .then((buf) => {
        if (buf?.length) cache.set(url, buf);
        return buf?.length ? buf : null;
      })
      .catch(() => null)
      .finally(() => pending.delete(url));
    pending.set(url, job);
    return job;
  }
  const job = axios
    .get(url, {
      responseType: "arraybuffer",
      timeout: 15000,
      headers: { "User-Agent": "Mozilla/5.0" },
    })
    .then((res) => {
      const buf = Buffer.from(res.data);
      if (buf?.length) cache.set(url, buf);
      return buf?.length ? buf : null;
    })
    .catch(() => null)
    .finally(() => pending.delete(url));
  pending.set(url, job);
  return job;
}

export async function fetchThumb(key = "menu", withFallback = true) {
  const url = getThumbUrl(key);
  const buf = url ? await download(url) : null;
  return buf || (withFallback ? BLANK : null);
}

export function getThumb(key = "menu") {
  const url = getThumbUrl(key);
  if (!url) return BLANK;
  const hit = cache.get(url) || readLocalSync(url);
  if (hit) return hit;
  download(url);
  return BLANK;
}

export async function preloadThumbs() {
  const map = config.thumbUrl || settingsThumbUrl || {};
  const urls = new Set(
    Object.keys(map)
      .map((k) => getThumbUrl(k))
      .filter(Boolean)
  );
  // Preload juga semua file gambar di folder src/media/
  try {
    const absMediaDir = path.resolve(process.cwd(), MEDIA_DIR_REL);
    if (fs.existsSync(absMediaDir)) {
      for (const fn of fs.readdirSync(absMediaDir)) {
        if (MEDIA_EXTS.some((ext) => fn.toLowerCase().endsWith(ext))) {
          urls.add(`${MEDIA_DIR_REL}/${fn}`);
        }
      }
    }
  } catch {}
  await Promise.allSettled([...urls].map((u) => download(u)));
}

export function getAssetBuffer(key = "menu") {
  const url = getThumbUrl(key);
  if (!url) return BLANK;
  const hit = cache.get(url) || readLocalSync(url);
  if (hit) return hit;
  download(url);
  return BLANK;
}

const jpegCache = new Map();
let blankJpeg = null;

async function blankThumb() {
  if (!blankJpeg) {
    blankJpeg = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 24, g: 24, b: 32 } },
    })
      .jpeg()
      .toBuffer();
  }
  return blankJpeg;
}

export async function getJpegThumb(
  key = "reply",
  { width = 300, height = 300, fit = "cover", quality = 80 } = {}
) {
  const url = getThumbUrl(key);
  const id = `${url}|${width}x${height}|${fit}|${quality}`;
  if (url && jpegCache.has(id)) return jpegCache.get(id);
  try {
    const raw = url ? await download(url) : null;
    if (!raw) return await blankThumb();
    const out = await sharp(raw)
      .rotate()
      .resize(width, height, { fit, background: "#000000" })
      .jpeg({ quality })
      .toBuffer();
    jpegCache.set(id, out);
    return out;
  } catch {
    return await blankThumb();
  }
}
