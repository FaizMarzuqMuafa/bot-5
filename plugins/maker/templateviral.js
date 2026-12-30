/**
 * Creator : Ryza
 * Ch : https://whatsapp.com/channel/0029VbE4NyXFSAt8jKbRHt2o
 *
 * note : don't claim this code
 */

import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import {
  home,
  search,
  getTemplateJob,
  exportTemplate,
  parseFlags,
} from "../../src/scraper/templateviral.js";

const pluginConfig = {
  name: "tv",
  alias: [
    "templateviral",
    "tvhome",
    "tvsearch",
    "tvexport",
    "tvmulti",
    "tvadd",
    "tvgas",
    "tvrender",
    "tvdone",
    "tvcek",
    "tvlist",
    "tvdel",
    "tvbatal",
    "tvclear",
  ],
  category: "maker",
  description: "Cari & export video TemplateViral (mendukung 1 foto, album, dan multi-foto bertahap)",
  usage: ".tvhome | .tvsearch <query> | .tvexport <id> | .tvmulti <id> | .tvgas",
  example: ".tvhome",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const MAX_PHOTOS = 20;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 menit
const SESSION_TTL_MS = 15 * 60 * 1000; // 15 menit
const MAX_RECENT_PER_USER = 30;
const ALBUM_WAIT_MS = 2200;
const SESSION_REPLY_DEBOUNCE_MS = 1200;

const recentMedia = new Map();
const sessions = new Map();
const activeRenders = new Set();
let seqCounter = 0;

function sessionKeyOf(m) {
  return `${m.chat}:${m.sender}`;
}

function pruneExpired() {
  const now = Date.now();
  for (const [key, list] of recentMedia.entries()) {
    const alive = list.filter((it) => now - it.cachedAt < CACHE_TTL_MS);
    if (alive.length) recentMedia.set(key, alive);
    else recentMedia.delete(key);
  }
  for (const [key, sess] of sessions.entries()) {
    if (now - sess.updatedAt >= SESSION_TTL_MS) {
      if (sess.timer) clearTimeout(sess.timer);
      sessions.delete(key);
    }
  }
}

function unwrapMessage(raw) {
  return (
    raw?.ephemeralMessage?.message ||
    raw?.viewOnceMessage?.message ||
    raw?.viewOnceMessageV2?.message ||
    raw ||
    {}
  );
}

function extractImageMime(msg) {
  if (!msg) return null;
  const inner = msg.msg || msg;
  let mime = msg.mimetype || inner?.mimetype || "";
  if (!mime && msg.message) {
    const unwrapped = unwrapMessage(msg.message);
    if (unwrapped?.imageMessage) {
      mime = unwrapped.imageMessage.mimetype || "image/jpeg";
    }
  }
  if (!mime && msg.isImage) mime = "image/jpeg";
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(mime)) return null;
  return mime.toLowerCase();
}

function getAlbumId(msg) {
  if (!msg) return null;
  const unwrapped = unwrapMessage(msg.message);
  const rawUnwrapped = unwrapMessage(msg.raw?.message);
  const assoc =
    rawUnwrapped?.messageContextInfo?.messageAssociation ||
    unwrapped?.messageContextInfo?.messageAssociation ||
    msg.msg?.contextInfo?.messageAssociation ||
    msg.contextInfo?.messageAssociation ||
    null;
  return assoc?.parentMessageKey?.id || null;
}

function getMsgId(msg) {
  return msg?.id || msg?.key?.id || `tv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getMsgTimestamp(msg) {
  const ts = msg?.messageTimestamp ?? msg?.timestamp ?? msg?.raw?.messageTimestamp;
  if (typeof ts === "number") return ts < 1e12 ? ts * 1000 : ts;
  if (ts && typeof ts === "object" && typeof ts.toNumber === "function") {
    const n = ts.toNumber();
    return n < 1e12 ? n * 1000 : n;
  }
  return Date.now();
}

function makeMediaEntry(msg) {
  const mime = extractImageMime(msg);
  if (!mime) return null;
  return {
    id: getMsgId(msg),
    msg,
    mime,
    albumId: getAlbumId(msg),
    timestamp: getMsgTimestamp(msg),
    order: ++seqCounter,
    cachedAt: Date.now(),
  };
}

function pushRecentMedia(key, entry) {
  const list = recentMedia.get(key) || [];
  if (list.some((x) => x.id === entry.id)) return list;
  list.push(entry);
  while (list.length > MAX_RECENT_PER_USER) list.shift();
  recentMedia.set(key, list);
  return list;
}

function getAlbumEntries(key, albumId) {
  if (!albumId) return [];
  const list = recentMedia.get(key) || [];
  return list
    .filter((it) => it.albumId === albumId)
    .sort((a, b) => a.timestamp - b.timestamp || a.order - b.order);
}

function getLastEntries(key, count) {
  const list = (recentMedia.get(key) || [])
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp || a.order - b.order);
  return list.slice(-count);
}

function mimeToExt(mime) {
  if (mime.includes("png")) return ".png";
  if (mime.includes("webp")) return ".webp";
  return ".jpg";
}

function clearSession(key) {
  const sess = sessions.get(key);
  if (sess?.timer) clearTimeout(sess.timer);
  sessions.delete(key);
}

function ensureSession(key, { templateId = null, options = {}, prefix = ".", slotCount = null } = {}) {
  let sess = sessions.get(key);
  if (!sess) {
    sess = {
      templateId,
      slotCount,
      options: { ...options },
      prefix,
      photos: [],
      timer: null,
      pendingAdded: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    sessions.set(key, sess);
  } else {
    if (templateId) sess.templateId = templateId;
    if (slotCount != null) sess.slotCount = slotCount;
    if (prefix) sess.prefix = prefix;
    sess.options = { ...sess.options, ...options };
    sess.updatedAt = Date.now();
  }
  return sess;
}

function appendEntriesToSession(sess, entries) {
  let added = 0;
  let skippedDup = 0;
  let skippedMax = 0;
  for (const entry of entries) {
    if (sess.photos.some((p) => p.id === entry.id)) {
      skippedDup++;
      continue;
    }
    if (sess.photos.length >= MAX_PHOTOS) {
      skippedMax++;
      continue;
    }
    sess.photos.push(entry);
    added++;
  }
  sess.updatedAt = Date.now();
  return { added, skippedDup, skippedMax };
}

function scheduleSessionNotice(conn, m, key, sess) {
  if (sess.timer) clearTimeout(sess.timer);
  sess.timer = setTimeout(async () => {
    const active = sessions.get(key);
    if (!active || active !== sess) return;
    const addedCount = active.pendingAdded;
    active.pendingAdded = 0;
    active.timer = null;
    if (!addedCount) return;

    const p = active.prefix || ".";
    const slotText =
      active.slotCount != null ? `${active.photos.length}/${active.slotCount}` : `${active.photos.length}`;
    const tplText = active.templateId ? ` untuk Template \`${active.templateId}\`` : "";
    const note =
      active.slotCount != null && active.photos.length < active.slotCount
        ? `\nFoto akan otomatis diulang jika kurang dari ${active.slotCount} slot.`
        : "";

    try {
      await conn.sendMessage(
        m.chat,
        {
          text:
            `*+${addedCount} foto masuk antrean* (Total: *${slotText}* foto${tplText}).${note}\n` +
            `Kirim foto lagi atau ketik *${p}tvgas${active.templateId ? "" : " <templateId>"}* untuk render.`,
        },
        { quoted: m }
      );
    } catch {}
  }, SESSION_REPLY_DEBOUNCE_MS);
}

async function downloadMediaBuffer(msgObj, conn) {
  if (typeof msgObj?.download === "function") {
    const buf = await msgObj.download();
    if (buf && buf.length) return buf;
  }
  if (typeof conn?.downloadMediaMessage === "function") {
    const buf = await conn.downloadMediaMessage(msgObj);
    if (buf && buf.length) return buf;
  }
  const target = msgObj?.msg || msgObj;
  if (typeof conn?.downloadM === "function") {
    const buf = await conn.downloadM(target, "image");
    if (buf && buf.length) return buf;
  }
  throw new Error("Metode download media tidak tersedia pada bot ini.");
}

function buildExportOptions(flags, baseOptions = {}) {
  const opts = { ...baseOptions };
  if (flags.res != null) opts.res = flags.res;
  if (flags.fps != null) opts.fps = flags.fps === "source" ? "source" : Number(flags.fps);
  if (flags.bitrate != null) opts.bitrate = Number(flags.bitrate);
  if (flags.audio != null) opts.audioBitrate = Number(flags.audio);
  if (flags.texts != null) {
    try {
      opts.texts = JSON.parse(flags.texts);
    } catch {
      throw new Error(`Format --texts harus JSON valid, contoh: --texts {"judul":"Halo"}`);
    }
  }
  return opts;
}

async function runExportWithEntries({ conn, m, key, templateId, entries, exportOpts }) {
  if (activeRenders.has(key)) {
    return m.reply("Render sebelumnya masih berjalan, tunggu sampai selesai dulu ya.");
  }
  if (!entries.length) {
    return m.reply("Tidak ada foto yang ditemukan untuk di-render.");
  }

  activeRenders.add(key);
  const tempFiles = [];
  const nonce = crypto.randomBytes(6).toString("hex");
  const tempOutput = path.join(os.tmpdir(), `tv-out-${templateId}-${nonce}.mp4`);
  tempFiles.push(tempOutput);

  try {
    await m.reply(
      `⏳ Sedang mengunduh *${entries.length} foto* dan merender Template \`${templateId}\`, mohon tunggu...`
    );

    const photoPaths = [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      let buf;
      try {
        buf = await downloadMediaBuffer(entry.msg, conn);
      } catch (err) {
        throw new Error(`Foto ke-${i + 1} gagal diunduh: ${err.message}`);
      }
      const tmpIn = path.join(os.tmpdir(), `tv-in-${nonce}-${i}${mimeToExt(entry.mime)}`);
      fs.writeFileSync(tmpIn, buf);
      photoPaths.push(tmpIn);
      tempFiles.push(tmpIn);
    }

    const res = await exportTemplate(templateId, photoPaths, {
      outputPath: tempOutput,
      res: exportOpts.res ?? 1080,
      fps: exportOpts.fps,
      bitrate: exportOpts.bitrate,
      audioBitrate: exportOpts.audioBitrate ?? 192_000,
      texts: exportOpts.texts ?? {},
    });

    const sizeMb = (res.size_bytes / (1024 * 1024)).toFixed(2);
    const videoCaption =
      `✅ *TemplateViral Export Selesai*\n\n` +
      `› ID Template : \`${res.templateId}\`\n` +
      `› Job ID      : \`${res.jobId}\`\n` +
      `› Foto Dipakai: ${res.photos_input} (mengisi ${res.slots_used} slot)\n` +
      `› Ukuran      : ${sizeMb} MB`;

    await conn.sendMessage(
      m.chat,
      {
        video: fs.readFileSync(tempOutput),
        mimetype: "video/mp4",
        caption: videoCaption,
      },
      { quoted: m }
    );
  } finally {
    activeRenders.delete(key);
    for (const f of tempFiles) {
      if (f && fs.existsSync(f)) {
        try {
          fs.unlinkSync(f);
        } catch {}
      }
    }
  }
}

function formatTemplateList(items, header, usedPrefix) {
  if (!items.length) return `${header}\n\nTidak ada template ditemukan.`;
  const rows = items.map(
    (it, i) =>
      `*${i + 1}. ${it.title}*\n` +
      `› ID     : \`${it.id}\`\n` +
      `› Info   : ${it.app || "-"} · ${it.ratio || "-"} · ${it.slots ?? "-"} slot · ${it.duration_s ?? "-"}s\n` +
      `› Author : ${it.author || it.tiktokUsername || "-"}\n` +
      `› Link   : ${it.page_url}`
  );
  return (
    `${header}\n\n${rows.join("\n\n")}\n\n` +
    `Export 1 foto/album: reply/kirim foto dengan *${usedPrefix}tvexport <id>*\n` +
    `Export multi-foto bertahap: *${usedPrefix}tvmulti <id>*`
  );
}

async function before(m, ctx = {}) {
  const conn = ctx.conn || ctx.sock;
  if (!m || m.isBaileys || m.fromMe || !m.chat || !m.sender) return false;
  pruneExpired();

  const key = sessionKeyOf(m);
  const msgText = (m.body || m.text || m.msg?.caption || "").trim();
  const isCommandLike = Boolean(m.isCommand) || /^[.!#/\\]/.test(msgText);

  const entry = makeMediaEntry(m);
  if (entry) {
    pushRecentMedia(key, entry);

    const sess = sessions.get(key);
    if (sess && !isCommandLike) {
      const { added, skippedMax } = appendEntriesToSession(sess, [entry]);
      if (added > 0) {
        sess.pendingAdded += added;
        if (conn) scheduleSessionNotice(conn, m, key, sess);
      } else if (skippedMax > 0 && conn) {
        try {
          await conn.sendMessage(
            m.chat,
            {
              text: `Batas maksimal ${MAX_PHOTOS} foto tercapai. Ketik *${sess.prefix}tvgas* untuk render.`,
            },
            { quoted: m }
          );
        } catch {}
      }
      return true;
    }
  }
  return false;
}

const handler = async (
  m,
  { sock, conn: ctxConn, args, text, prefix, usedPrefix: ctxUsedPrefix, command }
) => {
  pruneExpired();

  const conn = sock || ctxConn;
  const usedPrefix = prefix || ctxUsedPrefix || m.prefix || ".";
  const cmd = String(command || m.command || "tv").toLowerCase();
  const rawArgs = Array.isArray(args) && args.length ? args : text ? text.trim().split(/\s+/) : [];
  const { pos, flags } = parseFlags(rawArgs);
  const key = sessionKeyOf(m);

  const cmdToAction = {
    tvhome: "home",
    tvsearch: "search",
    tvexport: "export",
    tvmulti: "multi",
    tvadd: "add",
    tvgas: "gas",
    tvrender: "gas",
    tvdone: "gas",
    tvcek: "cek",
    tvlist: "cek",
    tvdel: "del",
    tvbatal: "batal",
    tvclear: "batal",
  };

  let action = cmdToAction[cmd] || "";
  let actionArgs = pos;

  if (!action) {
    action = (pos[0] || "").toLowerCase();
    actionArgs = pos.slice(1);
    if (action === "render" || action === "done") action = "gas";
    if (action === "list") action = "cek";
    if (action === "clear") action = "batal";
  }

  try {
    if (action === "home") {
      const limit = Number(actionArgs[0] || flags.limit || 10);
      const offset = Number(actionArgs[1] || flags.offset || 0);
      const res = await home({
        limit,
        offset,
        app: flags.app,
        ratio: flags.ratio,
        slots: flags.slots,
      });
      return m.reply(
        formatTemplateList(
          res.items,
          `*TemplateViral Home* (Total: ${res.total_available ?? "-"} | Next offset: ${res.next ?? "-"})`,
          usedPrefix
        )
      );
    }

    if (action === "search") {
      const q = actionArgs.join(" ").trim();
      if (!q) {
        return m.reply(
          `Masukkan kata kunci pencarian.\nContoh: *${usedPrefix}tvsearch ryzen --limit 5*`
        );
      }
      const res = await search(q, {
        limit: Number(flags.limit || 10),
        offset: Number(flags.offset || 0),
        app: flags.app,
        ratio: flags.ratio,
        slots: flags.slots,
      });
      return m.reply(
        formatTemplateList(res.items, `*Hasil Pencarian:* "${res.query}"`, usedPrefix)
      );
    }

    if (action === "multi") {
      const templateId = actionArgs[0];
      if (!templateId) {
        return m.reply(
          `Masukkan ID template.\nContoh: *${usedPrefix}tvmulti 208 [--res 1080] [--fps 60]*`
        );
      }
      const opts = buildExportOptions(flags);
      const jobInfo = await getTemplateJob(templateId);
      const slotCount = (jobInfo.slots || []).length;
      if (!slotCount) {
        return m.reply(`Template \`${templateId}\` tidak memiliki slot foto.`);
      }

      clearSession(key);
      const sess = ensureSession(key, {
        templateId: String(templateId),
        options: opts,
        prefix: usedPrefix,
        slotCount,
      });

      const directTarget = m.quoted ? m.quoted : m;
      const directEntry = makeMediaEntry(directTarget);
      if (directEntry) {
        const albumEntries = directEntry.albumId ? getAlbumEntries(key, directEntry.albumId) : [];
        appendEntriesToSession(sess, albumEntries.length ? albumEntries : [directEntry]);
      }

      return m.reply(
        `*Sesi Multi-Foto Dimulai*\n\n` +
          `› Template ID : \`${sess.templateId}\`\n` +
          `› Jumlah Slot : *${slotCount} foto*\n` +
          `› Foto Saat Ini: *${sess.photos.length}/${slotCount}*\n\n` +
          `Kirim foto satu per satu (atau album), atau reply foto lama dengan *${usedPrefix}tvadd*.\n` +
          `• Render: *${usedPrefix}tvgas*\n` +
          `• Cek: *${usedPrefix}tvcek* | Hapus: *${usedPrefix}tvdel [no]* | Batal: *${usedPrefix}tvbatal*`
      );
    }

    if (action === "add") {
      const sess = ensureSession(key, { prefix: usedPrefix });

      if (flags.last) {
        const count = Math.max(1, Math.min(MAX_PHOTOS, Number(flags.last) || 0));
        if (!count) return m.reply(`Nilai --last harus angka, contoh: *${usedPrefix}tvadd --last 3*`);
        const entries = getLastEntries(key, count);
        if (!entries.length) {
          return m.reply("Belum ada foto terbaru dari kamu di cache 10 menit terakhir.");
        }
        const { added, skippedDup, skippedMax } = appendEntriesToSession(sess, entries);
        const slotText = sess.slotCount != null ? `${sess.photos.length}/${sess.slotCount}` : `${sess.photos.length}`;
        return m.reply(
          `*+${added} foto* ditambahkan dari riwayat (Total: *${slotText}* foto)` +
            (skippedDup ? ` • ${skippedDup} duplikat dilewati` : "") +
            (skippedMax ? ` • maks ${MAX_PHOTOS} tercapai` : "") +
            `.\nRender: *${usedPrefix}tvgas${sess.templateId ? "" : " <templateId>"}*`
        );
      }

      const q = m.quoted ? m.quoted : m;
      const entry = makeMediaEntry(q);
      if (!entry) {
        return m.reply(
          `Reply atau kirim foto (jpg/png/webp) dengan *${usedPrefix}tvadd*, atau pakai *${usedPrefix}tvadd --last 3*`
        );
      }

      pushRecentMedia(key, entry);
      const albumEntries = entry.albumId ? getAlbumEntries(key, entry.albumId) : [];
      const toAdd = albumEntries.length > 1 ? albumEntries : [entry];
      const { added, skippedDup, skippedMax } = appendEntriesToSession(sess, toAdd);

      if (!added) {
        if (skippedMax) return m.reply(`Antrean sudah penuh (maksimal ${MAX_PHOTOS} foto).`);
        if (skippedDup) return m.reply("Foto tersebut sudah ada di dalam antrean.");
      }

      const slotText = sess.slotCount != null ? `${sess.photos.length}/${sess.slotCount}` : `${sess.photos.length}`;
      return m.reply(
        `*+${added} foto* masuk antrean (Total: *${slotText}* foto${sess.templateId ? ` • Template \`${sess.templateId}\`` : ""}).\n` +
          `Reply foto lain dengan *${usedPrefix}tvadd*, atau render dengan *${usedPrefix}tvgas${sess.templateId ? "" : " <templateId>"}*.`
      );
    }

    if (action === "cek") {
      const sess = sessions.get(key);
      if (!sess) {
        return m.reply(`Tidak ada sesi multi-foto aktif. Mulai dengan *${usedPrefix}tvmulti <templateId>*`);
      }
      const slotText = sess.slotCount != null ? `${sess.photos.length}/${sess.slotCount}` : `${sess.photos.length}`;
      return m.reply(
        `*Status Antrean TemplateViral*\n\n` +
          `› Template ID : ${sess.templateId ? `\`${sess.templateId}\`` : "(belum dipilih)"}\n` +
          `› Terkumpul   : *${slotText}*\n` +
          `› Output      : ${sess.options.res ?? 1080}p · ${sess.options.fps ?? "source"} fps\n\n` +
          `Render: *${usedPrefix}tvgas${sess.templateId ? "" : " <templateId>"}*\n` +
          `Hapus: *${usedPrefix}tvdel [no]* | Batal: *${usedPrefix}tvbatal*`
      );
    }

    if (action === "del") {
      const sess = sessions.get(key);
      if (!sess || !sess.photos.length) {
        return m.reply("Antrean foto masih kosong.");
      }
      if (actionArgs[0]) {
        const idx = Number(actionArgs[0]) - 1;
        if (!Number.isInteger(idx) || idx < 0 || idx >= sess.photos.length) {
          return m.reply(`Nomor foto tidak valid. Pilih antara 1 sampai ${sess.photos.length}.`);
        }
        sess.photos.splice(idx, 1);
        sess.updatedAt = Date.now();
        return m.reply(`Foto ke-${idx + 1} dihapus. Sisa antrean: *${sess.photos.length} foto*.`);
      }
      sess.photos.pop();
      sess.updatedAt = Date.now();
      return m.reply(`Foto terakhir dihapus. Sisa antrean: *${sess.photos.length} foto*.`);
    }

    if (action === "batal") {
      if (!sessions.has(key)) {
        return m.reply("Tidak ada sesi multi-foto aktif.");
      }
      clearSession(key);
      return m.reply("Sesi multi-foto dibatalkan dan antrean dikosongkan.");
    }

    if (action === "gas") {
      const sess = sessions.get(key);
      if (!sess || !sess.photos.length) {
        return m.reply(
          `Antrean foto kosong.\nMulai dengan *${usedPrefix}tvmulti <templateId>* atau reply foto dengan *${usedPrefix}tvadd*.`
        );
      }

      const templateId = actionArgs[0] || sess.templateId;
      if (!templateId) {
        return m.reply(
          `Template ID belum diset. Jalankan *${usedPrefix}tvgas <templateId>* (contoh: *${usedPrefix}tvgas 208*)`
        );
      }

      const exportOpts = buildExportOptions(flags, sess.options);
      const entries = sess.photos.slice();
      clearSession(key);

      await runExportWithEntries({
        conn,
        m,
        key,
        templateId: String(templateId),
        entries,
        exportOpts,
      });
      return;
    }

    if (action === "export") {
      const templateId = actionArgs[0];
      if (!templateId) {
        return m.reply(
          `Format:\n` +
            `• 1 foto / album: reply/kirim foto dengan *${usedPrefix}tvexport <templateId>*\n` +
            `• N foto terakhir: *${usedPrefix}tvexport <templateId> --last 3*\n` +
            `• Multi-foto bertahap: *${usedPrefix}tvmulti <templateId>*`
        );
      }

      const exportOpts = buildExportOptions(flags);

      if (flags.last) {
        const count = Math.max(1, Math.min(MAX_PHOTOS, Number(flags.last) || 0));
        if (!count) {
          return m.reply(`Nilai --last harus angka, contoh: *${usedPrefix}tvexport ${templateId} --last 3*`);
        }
        const entries = getLastEntries(key, count);
        if (!entries.length) {
          return m.reply(
            `Belum ada foto terbaru dari kamu di cache 10 menit terakhir.\n` +
              `Kirim foto-fotonya dulu lalu jalankan *${usedPrefix}tvexport ${templateId} --last ${count}*.`
          );
        }
        await runExportWithEntries({
          conn,
          m,
          key,
          templateId: String(templateId),
          entries,
          exportOpts,
        });
        return;
      }

      const isReply = Boolean(m.quoted);
      const q = isReply ? m.quoted : m;
      const entry = makeMediaEntry(q);

      if (!entry) {
        const sess = sessions.get(key);
        if (sess && sess.photos.length) {
          return m.reply(
            `Kamu punya antrean *${sess.photos.length} foto*.\nKetik *${usedPrefix}tvgas ${templateId}* untuk langsung render antrean tersebut.`
          );
        }
        return m.reply(
          `Reply/kirim foto (jpg/png/webp) dengan *${usedPrefix}tvexport ${templateId}*,\n` +
            `pakai *${usedPrefix}tvexport ${templateId} --last 3*, atau mulai sesi dengan *${usedPrefix}tvmulti ${templateId}*.`
        );
      }

      pushRecentMedia(key, entry);

      let entries = [entry];
      if (entry.albumId) {
        if (!isReply && flags["no-wait"] !== "true") {
          await new Promise((r) => setTimeout(r, ALBUM_WAIT_MS));
        }
        const albumEntries = getAlbumEntries(key, entry.albumId);
        if (albumEntries.length) {
          entries = albumEntries.slice(0, MAX_PHOTOS);
        }
      }

      await runExportWithEntries({
        conn,
        m,
        key,
        templateId: String(templateId),
        entries,
        exportOpts,
      });
      return;
    }

    return m.reply(
      `*TemplateViral Plugin*\n\n` +
        `• *${usedPrefix}tvhome* [limit] [offset] [--app alight-motion|capcut] [--ratio 9:16]\n` +
        `• *${usedPrefix}tvsearch* <query> [--limit 10] [--app alight-motion|capcut]\n` +
        `• *${usedPrefix}tvexport* <id> [--res 1080] [--fps 60] (1 foto / album)\n` +
        `• *${usedPrefix}tvexport* <id> --last <jumlah>\n` +
        `• *${usedPrefix}tvmulti* <id> → kirim foto → *${usedPrefix}tvgas*\n` +
        `• *${usedPrefix}tvadd* | *${usedPrefix}tvcek* | *${usedPrefix}tvdel* [no] | *${usedPrefix}tvbatal*`
    );
  } catch (e) {
    return m.reply(`❌ ${e.message || e}`);
  }
};

export {
  pluginConfig as config,
  handler,
  before,
  before as handleTemplateViralBefore,
  home,
  search,
  getTemplateJob,
  exportTemplate,
};
export default { config: pluginConfig, handler, before };
