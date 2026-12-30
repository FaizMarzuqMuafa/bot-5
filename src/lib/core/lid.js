import { jidDecode } from "@rexxhayanasidev/elaina-baileys";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const lidCache = new Map();
const pnToLidCache = new Map();

const _cleanId = (j) => {
  if (!j || typeof j !== "string") return j;
  const trimmed = j.trim();
  const [u, s] = trimmed.split("@");
  return s ? `${u.split(":")[0]}@${s}` : trimmed;
};

const _digits = (v) =>
  String(v || "")
    .split("@")[0]
    .split(":")[0]
    .replace(/\D/g, "");

// Daftar kode negara valid (dengan panjang ketat untuk kode 1-digit agar LID tidak dikira +1 US/CA)
const VALID_COUNTRY_CODES = [
  "20", "27", "30", "31", "32", "33", "34", "36", "39",
  "40", "41", "43", "44", "45", "46", "47", "48", "49",
  "51", "52", "53", "54", "55", "56", "57", "58",
  "60", "61", "62", "63", "64", "65", "66",
  "81", "82", "84", "86", "90", "91", "92", "93", "94", "95", "98",
  "212", "213", "216", "218", "220", "221", "234", "249", "254", "255", "256", "260", "263",
  "351", "352", "353", "354", "355", "356", "357", "358", "359",
  "370", "371", "372", "373", "374", "375", "376", "377", "378",
  "380", "381", "382", "383", "385", "386", "387", "389",
  "420", "421", "423", "852", "853", "855", "856", "880", "886",
  "960", "961", "962", "963", "964", "965", "966", "967", "968",
  "970", "971", "972", "973", "974", "975", "976", "977",
  "992", "993", "994", "995", "996", "998",
];

function isLid(jid) {
  if (!jid || typeof jid !== "string") return false;
  return _cleanId(jid).endsWith("@lid");
}

function isLidConverted(jid) {
  if (!jid || typeof jid !== "string") return false;
  const clean = _cleanId(jid);
  if (!clean.endsWith("@s.whatsapp.net")) return false;
  const number = clean.slice(0, -"@s.whatsapp.net".length);
  if (!/^\d+$/.test(number)) return false;
  if (number === "0") return false;

  // Jika sudah diketahui sebagai LID di cache, langsung tandai sebagai LID
  if (lidCache.has(`${number}@lid`)) return true;

  // LID WhatsApp umumnya 14-16+ digit (nomor telepon normal <= 14 digit)
  if (number.length > 14) return true;
  if (number.length < 7) return true;

  // +1 (NANP: US/Canada) selalu tepat 11 digit (1 + NXX + NXX + XXXX), bukan 12-14 digit seperti 129182728xxxx
  if (number.startsWith("1")) {
    return !(number.length === 11 && /^[2-9]\d{2}[2-9]\d{6}$/.test(number.slice(1)));
  }

  // +7 (Rusia/Kazakhstan) selalu tepat 11 digit
  if (number.startsWith("7")) {
    return number.length !== 11;
  }

  // +62 (Indonesia): 10-14 digit
  if (number.startsWith("62")) {
    return !(number.length >= 10 && number.length <= 14);
  }

  for (const code of VALID_COUNTRY_CODES) {
    if (
      number.startsWith(code) &&
      number.length >= code.length + 7 &&
      number.length <= Math.min(14, code.length + 11)
    ) {
      return false;
    }
  }
  return true;
}

function _normalizePn(val) {
  if (!val || typeof val !== "string") return "";
  const c = _cleanId(val);
  if (c.endsWith("@s.whatsapp.net")) {
    return isLidConverted(c) ? "" : c;
  }
  if (/^\d{8,14}$/.test(c)) {
    const jid = `${c}@s.whatsapp.net`;
    return isLidConverted(jid) ? "" : jid;
  }
  return "";
}

function _rememberPair(a, b) {
  if (!a || !b || typeof a !== "string" || typeof b !== "string") return false;
  const ca = _cleanId(a);
  const cb = _cleanId(b);
  let lid = "";
  let pn = "";

  if (ca.endsWith("@lid")) {
    lid = ca;
    pn = _normalizePn(cb);
  } else if (cb.endsWith("@lid")) {
    lid = cb;
    pn = _normalizePn(ca);
  } else {
    return false;
  }

  if (!lid || !pn) return false;
  lidCache.set(lid, pn);
  lidCache.set(lid.replace("@lid", "@s.whatsapp.net"), pn);
  pnToLidCache.set(pn, lid);
  markDirty();
  return true;
}

function _extractParticipantPair(p) {
  if (!p || typeof p !== "object") return { lid: "", pn: "" };
  const cands = [p.phoneNumber, p.jid, p.id, p.lid].filter(
    (v) => typeof v === "string" && v.trim()
  );
  let lid = "";
  let pn = "";
  for (const raw of cands) {
    const c = _cleanId(raw);
    if (!c) continue;
    if (c.endsWith("@lid")) {
      if (!lid) lid = c;
    } else {
      const validPn = _normalizePn(c);
      if (validPn && !pn) pn = validPn;
    }
  }
  return { lid, pn };
}

function toLidSync(jid) {
  const c = _cleanId(jid);
  if (!c || c.endsWith("@lid")) return c;
  if (isLidConverted(c)) return c.replace("@s.whatsapp.net", "@lid");
  return pnToLidCache.get(c) || c;
}

const LID_CACHE_PATH = join(process.cwd(), "database", "lid-cache.json");
let _persistDirty = false;
let _persistTimer = null;

function loadPersistentCache() {
  try {
    if (existsSync(LID_CACHE_PATH)) {
      const data = JSON.parse(readFileSync(LID_CACHE_PATH, "utf8"));
      if (data && typeof data === "object") {
        for (const [k, v] of Object.entries(data)) {
          if (typeof v !== "string") continue;
          const cleanK = _cleanId(k);
          const cleanV = _normalizePn(v);
          if (!cleanV) continue;
          if (!lidCache.has(cleanK)) lidCache.set(cleanK, cleanV);
          if (cleanK.endsWith("@lid")) {
            lidCache.set(cleanK.replace("@lid", "@s.whatsapp.net"), cleanV);
            pnToLidCache.set(cleanV, cleanK);
          }
        }
      }
    }
  } catch {}
}

function savePersistentCache() {
  if (!_persistDirty) return;
  try {
    const dirPath = join(process.cwd(), "database");
    if (!existsSync(dirPath)) mkdirSync(dirPath, { recursive: true });
    const obj = Object.fromEntries(lidCache);
    writeFileSync(LID_CACHE_PATH, JSON.stringify(obj));
    _persistDirty = false;
  } catch {}
}

function markDirty() {
  _persistDirty = true;
  if (!_persistTimer) {
    _persistTimer = setTimeout(() => {
      _persistTimer = null;
      savePersistentCache();
    }, 10000);
    _persistTimer.unref?.();
  }
}

loadPersistentCache();
process.on("exit", savePersistentCache);
process.on("beforeExit", savePersistentCache);

function cacheParticipantLids(participants = []) {
  for (const p of participants || []) {
    const { lid, pn } = _extractParticipantPair(p);
    if (lid && pn) {
      _rememberPair(lid, pn);
    }
  }
}

function getCachedJid(lid) {
  if (!lid || typeof lid !== "string") return null;
  const clean = _cleanId(lid);
  const direct = lidCache.get(clean) || lidCache.get(lid);
  if (direct && direct.endsWith("@s.whatsapp.net") && !isLidConverted(direct)) {
    return direct;
  }
  const num = _digits(clean);
  if (num) {
    const byLid = lidCache.get(`${num}@lid`);
    if (byLid && byLid.endsWith("@s.whatsapp.net") && !isLidConverted(byLid)) {
      return byLid;
    }
  }
  return null;
}

function lidToJid(jid) {
  if (!jid) return jid;
  const clean = _cleanId(jid);
  const cached = getCachedJid(clean);
  if (cached) return cached;
  // Jangan ubah @lid menjadi @s.whatsapp.net secara paksa jika belum ter-resolve (mencegah +1 29182728...)
  if (clean.endsWith("@lid")) return clean;
  if (isLidConverted(clean)) return clean.replace("@s.whatsapp.net", "@lid");
  return clean;
}

function lidToJidSafe(jid) {
  if (!jid) return null;
  return getCachedJid(jid);
}

async function extractNumber(jid) {
  if (!jid) return "";
  return _digits(jid);
}

function resolveLidFromParticipants(jid, participants = []) {
  if (!jid) return jid;
  const cached = getCachedJid(jid);
  if (cached) return cached;
  if (!participants || participants.length === 0) return lidToJid(jid);
  const lidNumber = _digits(jid);
  const lidFormat = `${lidNumber}@lid`;

  for (const p of participants) {
    const { lid, pn } = _extractParticipantPair(p);
    if (lid && pn) _rememberPair(lid, pn);
    const pLidNum = _digits(lid);
    if (pn && (lid === lidFormat || lid === jid || (pLidNum && pLidNum === lidNumber))) {
      _rememberPair(lidFormat, pn);
      return pn;
    }
  }
  return lidToJid(jid);
}

function resolveAnyLidToJid(jid, participants = []) {
  if (!jid) return jid;
  const clean = _cleanId(jid);
  const cached = getCachedJid(clean);
  if (cached) return cached;

  if (participants && participants.length > 0) {
    cacheParticipantLids(participants);
    const afterCache = getCachedJid(clean);
    if (afterCache) return afterCache;

    const targetNum = _digits(clean);
    for (const p of participants) {
      const { lid, pn } = _extractParticipantPair(p);
      if (pn && lid && _digits(lid) === targetNum) {
        _rememberPair(lid, pn);
        return pn;
      }
    }
  }

  if (isLidConverted(clean)) {
    return clean.replace("@s.whatsapp.net", "@lid");
  }
  return clean;
}

function convertLidArray(jids, participants = []) {
  if (!Array.isArray(jids)) return [];
  return jids.map((jid) => resolveAnyLidToJid(jid, participants));
}

function decodeAndNormalize(jid) {
  if (!jid) return null;
  let out = String(jid);
  if (/:\d+@/gi.test(out)) {
    const decoded = jidDecode(out) || {};
    if (decoded.user && decoded.server) {
      out = `${decoded.user}@${decoded.server}`;
    } else {
      out = _cleanId(out);
    }
  }
  if (isLid(out) || isLidConverted(out)) {
    const resolved = getCachedJid(out);
    if (resolved) return resolved;
    if (isLidConverted(out)) return out.replace("@s.whatsapp.net", "@lid");
  }
  return out;
}

async function resolveParticipant(msg, sock) {
  const participant = msg.key?.participant;
  if (!participant) return null;
  if (!isLid(participant) && !isLidConverted(participant)) return _cleanId(participant);
  if (msg.participantPn) {
    const valid = _normalizePn(msg.participantPn);
    if (valid) {
      _rememberPair(participant, valid);
      return valid;
    }
  }
  if (msg.key?.remoteJid?.endsWith("@g.us") && sock) {
    try {
      const metadata = await sock.groupMetadata(msg.key.remoteJid);
      return resolveLidFromParticipants(participant, metadata.participants);
    } catch {}
  }
  return await resolveFromSock(participant, sock);
}

function getParticipantJid(participant) {
  if (!participant) return "";
  const { lid, pn } = _extractParticipantPair(participant);
  if (pn) {
    if (lid) _rememberPair(lid, pn);
    return pn;
  }
  for (const k of [lid, participant.lid, participant.id]) {
    const c = k && getCachedJid(k);
    if (c) return c;
  }
  return lid || lidToJid(participant.id || participant.lid || "");
}

function getMentionJid(participant) {
  if (!participant) return "";
  const pn = getParticipantJid(participant);
  if (pn && pn.endsWith("@s.whatsapp.net") && !isLidConverted(pn)) return pn;
  const cands = [participant.lid, participant.id, participant.jid];
  for (const c of cands) {
    if (c && String(c).endsWith("@lid")) return _cleanId(c);
  }
  for (const c of cands) {
    if (c && String(c).endsWith("@s.whatsapp.net")) {
      const clean = _cleanId(c);
      return isLidConverted(clean) ? clean.replace("@s.whatsapp.net", "@lid") : clean;
    }
  }
  return pn;
}

function getParticipantJids(participants = []) {
  return participants.map((p) => getMentionJid(p));
}

function findParticipantByNumber(participants, targetJid) {
  if (!participants || !targetJid) return null;
  const targetNums = new Set();
  const baseNum = _digits(targetJid);
  if (baseNum) targetNums.add(baseNum);
  const cached =
    getCachedJid(targetJid) ||
    getCachedJid(`${baseNum}@lid`) ||
    getCachedJid(`${baseNum}@s.whatsapp.net`);
  if (cached) {
    const cNum = _digits(cached);
    if (cNum) targetNums.add(cNum);
  }
  const lidOfTarget = toLidSync(targetJid);
  if (lidOfTarget) {
    const lNum = _digits(lidOfTarget);
    if (lNum) targetNums.add(lNum);
  }
  for (const p of participants) {
    const pNums = [p.id, p.jid, p.lid, p.phoneNumber].map(_digits).filter(Boolean);
    for (const pn of pNums) {
      if (targetNums.has(pn)) return p;
    }
  }
  return null;
}

function normalizeToPhoneNumber(jid, participants = []) {
  if (!jid) return "";
  const cached = getCachedJid(jid);
  if (cached) return _digits(cached);
  if (isLid(jid) || isLidConverted(jid)) {
    const resolved = resolveAnyLidToJid(jid, participants);
    if (resolved && resolved.endsWith("@s.whatsapp.net") && !isLidConverted(resolved)) {
      return _digits(resolved);
    }
  }
  return _digits(jid);
}

function cacheLidJid(lid, jid) {
  if (!lid || !jid) return;
  if (_rememberPair(lid, jid)) return;
  const cLid = _cleanId(lid);
  const cPn = _normalizePn(jid);
  if (!cPn || !cLid) return;
  if (isLidConverted(cLid)) {
    _rememberPair(cLid.replace("@s.whatsapp.net", "@lid"), cPn);
  } else {
    lidCache.set(cLid, cPn);
    markDirty();
  }
}

async function resolveFromSock(jid, sock) {
  if (!jid || !sock) return lidToJid(jid);
  const clean = _cleanId(jid);
  const num = _digits(clean);
  const lidForm = clean.endsWith("@lid") ? clean : `${num}@lid`;

  const hit = getCachedJid(clean) || getCachedJid(lidForm);
  if (hit) return hit;

  try {
    const repo = sock.signalRepository || sock.repository;
    if (repo?.lidMapping?.getPNForLID) {
      const pnRaw = await repo.lidMapping.getPNForLID(lidForm).catch(() => null);
      const pn = _normalizePn(pnRaw);
      if (pn) {
        _rememberPair(lidForm, pn);
        return pn;
      }
    }
    if (sock.store?.contacts) {
      for (const [keyJid, contact] of Object.entries(sock.store.contacts)) {
        const pair = _extractParticipantPair({ ...contact, id: contact?.id || keyJid });
        if (pair.lid && pair.pn) {
          _rememberPair(pair.lid, pair.pn);
          if (_digits(pair.lid) === num) return pair.pn;
        }
      }
    }
    if (sock.store?.groupMetadata) {
      for (const meta of Object.values(sock.store.groupMetadata)) {
        if (!Array.isArray(meta?.participants)) continue;
        cacheParticipantLids(meta.participants);
        const found = getCachedJid(lidForm);
        if (found) return found;
      }
    }
  } catch {}

  // Jangan kembalikan LID yang diubah jadi @s.whatsapp.net (penyebab +1 29182728 & gagal kirim)
  if (isLidConverted(clean)) return lidForm;
  return clean;
}

function getLidCacheSize() {
  return lidCache.size;
}

const _botNumbers = new Set();

function setBotIdentity(sock) {
  const cands = [
    sock?.user?.id,
    sock?.user?.lid,
    sock?.user?.jid,
    sock?.authState?.creds?.me?.id,
    sock?.authState?.creds?.me?.lid,
  ];
  for (const c of cands) {
    const n = _digits(c);
    if (n) _botNumbers.add(n);
  }
  if (sock?.user?.lid && sock?.user?.id) {
    _rememberPair(sock.user.lid, sock.user.id);
  }
  return _botNumbers;
}

function getBotNumbers() {
  return _botNumbers;
}

function participantNumbers(p) {
  const out = new Set();
  if (!p) return out;
  for (const v of [p.id, p.jid, p.lid, p.phoneNumber]) {
    const n = _digits(v);
    if (n) out.add(n);
    if (v && String(v).endsWith("@lid")) {
      const r = getCachedJid(v);
      if (r) out.add(_digits(r));
    }
  }
  return out;
}

function isBotParticipant(p, extraNumbers = []) {
  const ids = new Set(_botNumbers);
  for (const e of extraNumbers) {
    const n = _digits(e);
    if (n) ids.add(n);
  }
  for (const n of participantNumbers(p)) {
    if (ids.has(n)) return true;
  }
  return false;
}

function _ctxOf(message, depth = 0) {
  if (!message || typeof message !== "object" || depth > 4) return null;
  for (const v of Object.values(message)) {
    if (!v || typeof v !== "object") continue;
    if (v.contextInfo) return v.contextInfo;
    if (v.message) {
      const c = _ctxOf(v.message, depth + 1);
      if (c) return c;
    }
  }
  return null;
}

async function warmLid(sock, raw) {
  if (!raw?.key) return;
  try {
    const k = raw.key;
    if (k.remoteJid && k.remoteJidAlt) _rememberPair(k.remoteJid, k.remoteJidAlt);
    if (k.participant && k.participantAlt) _rememberPair(k.participant, k.participantAlt);
    if (raw.participantPn && k.participant) _rememberPair(k.participant, raw.participantPn);

    const ctx = _ctxOf(raw.message);
    const todo = new Set();
    for (const j of [k.remoteJid, k.participant, ctx?.participant, ...(ctx?.mentionedJid || [])]) {
      const c = _cleanId(j);
      if (!c) continue;
      if ((c.endsWith("@lid") || isLidConverted(c)) && !getCachedJid(c)) {
        todo.add(c.endsWith("@lid") ? c : c.replace("@s.whatsapp.net", "@lid"));
      }
    }
    if (!todo.size) return;

    await Promise.all([...todo].slice(0, 20).map((j) => resolveFromSock(j, sock)));
    const left = [...todo].filter((j) => !getCachedJid(j));
    if (left.length && String(k.remoteJid || "").endsWith("@g.us")) {
      const meta = await sock?.groupMetadata?.(k.remoteJid).catch(() => null);
      if (meta?.participants) cacheParticipantLids(meta.participants);
    }
  } catch {}
}

function installLidListeners(sock) {
  if (!sock || sock.__lidListenersInstalled) return sock;
  sock.__lidListenersInstalled = true;
  try {
    sock.toLidSync = toLidSync;
    sock.ev?.on("lid-mapping.update", (u) => {
      const list = Array.isArray(u) ? u : [u];
      for (const x of list) {
        if (x) _rememberPair(x.lid, x.pn || x.jid || x.phoneNumber);
      }
    });
    sock.ev?.on("chats.phoneNumberShare", ({ lid, jid } = {}) => _rememberPair(lid, jid));
    sock.ev?.on("contacts.upsert", (list) => {
      for (const c of list || []) {
        const { lid, pn } = _extractParticipantPair(c);
        if (lid && pn) _rememberPair(lid, pn);
      }
    });
    sock.ev?.on("contacts.update", (list) => {
      for (const c of list || []) {
        const { lid, pn } = _extractParticipantPair(c);
        if (lid && pn) _rememberPair(lid, pn);
      }
    });
    sock.ev?.on("groups.upsert", (list) => {
      for (const g of list || []) {
        if (g?.participants) cacheParticipantLids(g.participants);
      }
    });
    sock.ev?.on("groups.update", (list) => {
      for (const g of list || []) {
        if (g?.participants) cacheParticipantLids(g.participants);
      }
    });
    sock.ev?.on("messages.upsert", ({ messages } = {}) => {
      for (const msg of messages || []) {
        const k = msg?.key;
        if (!k) continue;
        if (k.remoteJid && k.remoteJidAlt) _rememberPair(k.remoteJid, k.remoteJidAlt);
        if (k.participant && k.participantAlt) _rememberPair(k.participant, k.participantAlt);
        if (msg.participantPn && k.participant) _rememberPair(k.participant, msg.participantPn);
      }
    });
  } catch {}
  return sock;
}

function _sanitizeMentionJid(j, isLidGroup) {
  if (!j || typeof j !== "string") return j;
  const clean = _cleanId(j);
  if (clean.endsWith("@g.us") || clean.endsWith("@newsletter") || clean.endsWith("@broadcast")) {
    return clean;
  }
  if (isLidGroup) {
    if (clean.endsWith("@lid")) return clean;
    if (isLidConverted(clean)) return clean.replace("@s.whatsapp.net", "@lid");
    const mappedLid = pnToLidCache.get(clean);
    return mappedLid || clean;
  }
  // Mode PN normal: pastikan LID yang tidak ter-resolve tetap @lid (bukan @s.whatsapp.net palsu)
  if (clean.endsWith("@lid") || isLidConverted(clean)) {
    const resolved = getCachedJid(clean);
    if (resolved) return resolved;
    return clean.endsWith("@lid") ? clean : clean.replace("@s.whatsapp.net", "@lid");
  }
  return clean;
}

function _fixContextInfoMentions(obj, isLidGroup, depth = 0, seen = new Set()) {
  if (!obj || typeof obj !== "object" || depth > 7 || seen.has(obj)) return;
  if (Buffer.isBuffer(obj) || obj instanceof Uint8Array) return;
  seen.add(obj);

  if (obj.contextInfo && Array.isArray(obj.contextInfo.mentionedJid) && obj.contextInfo.mentionedJid.length) {
    const swaps = new Map();
    obj.contextInfo.mentionedJid = obj.contextInfo.mentionedJid.map((j) => {
      const next = _sanitizeMentionJid(j, isLidGroup);
      const oldD = _digits(j);
      const newD = _digits(next);
      if (oldD && newD && oldD !== newD) swaps.set(oldD, newD);
      return next;
    });
    if (swaps.size) {
      for (const field of ["text", "caption", "contentText", "footerText"]) {
        if (typeof obj[field] !== "string") continue;
        for (const [oldD, newD] of swaps) {
          obj[field] = obj[field].split(`@${oldD}`).join(`@${newD}`);
        }
      }
    }
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") {
      _fixContextInfoMentions(val, isLidGroup, depth + 1, seen);
    }
  }
}

function installMentionFix(sock) {
  if (!sock?.sendMessage || sock.__mentionFixInstalled) return sock;
  sock.__mentionFixInstalled = true;

  const rawSend = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, ...rest) => {
    try {
      const list = content?.mentions;
      const ctxList = content?.contextInfo?.mentionedJid;
      if (Array.isArray(list) || Array.isArray(ctxList)) {
        let isLidGroup = false;
        if (typeof jid === "string" && jid.endsWith("@g.us")) {
          const meta =
            sock.store?.groupMetadata?.[jid] ||
            (await sock.groupMetadata?.(jid).catch(() => null));
          if (meta?.participants) cacheParticipantLids(meta.participants);
          isLidGroup = meta?.addressingMode === "lid";
        }
        const swaps = new Map();
        const conv = (arr) =>
          arr.map((j) => {
            const next = _sanitizeMentionJid(j, isLidGroup);
            const oldD = _digits(j);
            const newD = _digits(next);
            if (oldD && newD && oldD !== newD) swaps.set(oldD, newD);
            return next;
          });
        const next = { ...content };
        if (Array.isArray(list)) next.mentions = conv(list);
        if (Array.isArray(ctxList)) {
          next.contextInfo = { ...content.contextInfo, mentionedJid: conv(ctxList) };
        }
        if (swaps.size) {
          for (const key of ["text", "caption"]) {
            if (typeof next[key] !== "string") continue;
            for (const [oldD, newD] of swaps) {
              next[key] = next[key].split(`@${oldD}`).join(`@${newD}`);
            }
          }
        }
        content = next;
      }
    } catch {}
    return rawSend(jid, content, ...rest);
  };

  if (typeof sock.relayMessage === "function") {
    const rawRelay = sock.relayMessage.bind(sock);
    sock.relayMessage = async (jid, message, opts = {}) => {
      try {
        if (message && typeof message === "object") {
          let isLidGroup = false;
          if (typeof jid === "string" && jid.endsWith("@g.us")) {
            const meta = sock.store?.groupMetadata?.[jid];
            if (meta?.participants) cacheParticipantLids(meta.participants);
            isLidGroup = meta?.addressingMode === "lid";
          }
          _fixContextInfoMentions(message, isLidGroup);
        }
      } catch {}
      return rawRelay(jid, message, opts);
    };
  }

  return sock;
}

export {
  toLidSync,
  warmLid,
  installLidListeners,
  installMentionFix,
  setBotIdentity,
  getBotNumbers,
  participantNumbers,
  isBotParticipant,
  isLid,
  isLidConverted,
  lidToJid,
  lidToJidSafe,
  extractNumber,
  resolveLidFromParticipants,
  resolveAnyLidToJid,
  convertLidArray,
  decodeAndNormalize,
  resolveParticipant,
  getParticipantJid,
  getParticipantJids,
  getMentionJid,
  findParticipantByNumber,
  cacheParticipantLids,
  getCachedJid,
  normalizeToPhoneNumber,
  cacheLidJid,
  resolveFromSock,
  getLidCacheSize,
  savePersistentCache,
};
