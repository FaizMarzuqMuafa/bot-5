/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import crypto from "crypto";
import config from "../../config.js";
import { fetchThumb } from "../../src/lib/core/media.js";
import { getDatabase } from "../../src/lib/data/database.js";
import { calculateLevel, getRankInfo } from "../../src/lib/data/level.js";

const pluginConfig = {
  name: "daftar",
  alias: ["reg", "register", "verifikasi", "verify"],
  category: "user",
  description: "Daftar sebagai petualang resmi di Elysia Assistant",
  usage: ".daftar <nama>.<umur>",
  example: ".daftar Arthazy.19",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

function makeSerial(sender) {
  const hash = crypto
    .createHash("md5")
    .update(String(sender) + ":" + Date.now() + ":" + Math.random())
    .digest("hex")
    .toUpperCase();
  return `ELYSIA-${hash.slice(0, 4)}-${hash.slice(4, 8)}`;
}

function parseRegInput(rawText, fallbackName) {
  const text = String(rawText || "").trim();
  if (!text) return null;

  // Format: Nama.Umur atau Nama|Umur atau Nama,Umur
  let m = text.match(
    /^([^.|,]+)[.|,]\s*(\d{1,3})(?:[.|,]\s*(L|P|pria|wanita|cowok|cewek))?$/i
  );
  if (m) {
    return {
      name: m[1].trim(),
      age: parseInt(m[2], 10),
      gender: m[3] || "Rahasia",
    };
  }

  // Format: Nama Umur
  m = text.match(/^(.+?)\s+(\d{1,3})$/);
  if (m) {
    return {
      name: m[1].trim(),
      age: parseInt(m[2], 10),
      gender: "Rahasia",
    };
  }

  // Hanya angka umur -> gunakan pushName
  if (/^\d{1,3}$/.test(text)) {
    return {
      name: fallbackName || "Petualang",
      age: parseInt(text, 10),
      gender: "Rahasia",
    };
  }

  return null;
}

function resolveCanonicalJid(jid, sock) {
  if (!jid) return "";
  const raw = String(jid);
  if (raw.endsWith("@lid") && sock?.getJid) {
    const resolved = sock.getJid(raw);
    if (resolved) return resolved;
  }
  return raw;
}

async function sendWithDaftarThumb(sock, m, caption, mentions = []) {
  try {
    const daftarBuf = await fetchThumb("daftar", false);
    if (daftarBuf && daftarBuf.length > 200) {
      await sock.sendMessage(
        m.chat,
        {
          image: daftarBuf,
          caption,
          ...(mentions.length ? { mentions } : {}),
        },
        { quoted: m }
      );
      return;
    }
  } catch {}
  await m.reply(caption, mentions.length ? { mentions } : {});
}

async function handler(m, { sock }) {
  const db = getDatabase();
  const targetJid = resolveCanonicalJid(m.sender, sock);
  const user = db.getUser(targetJid) || db.setUser(targetJid);
  if (!user) {
    return m.reply("⚠️ Gagal membaca data akun kamu. Coba lagi ya!");
  }
  const p = m.prefix || ".";
  const botName = config.bot?.name || "Elysia Assistant";

  // Jika sudah terdaftar -> tampilkan teks simpel berisi info akun & benefit daftar
  if (user.isRegistered) {
    const sn = user.serialNumber || makeSerial(targetJid);
    if (!user.serialNumber) {
      db.setUser(targetJid, { serialNumber: sn });
      await db.save();
    }
    const regName = user.regName || user.name || m.pushName || "Petualang";
    return m.reply(
      `✅ *Kamu sudah terdaftar di ${botName}*\n\n` +
        `› Nama      : ${regName}\n` +
        `› Serial ID : \`${sn}\`\n\n` +
        `*Benefit Terdaftar*\n` +
        `• Akses penuh fitur RPG, Clan, & Game\n` +
        `• Bonus starter pack sudah aktif (+Rp 25.000 koin, +15.000 EXP, +15 energi, 5 Health Potion, 1 Common Crate)\n` +
        `• Progress level, koin, dan inventori tersimpan otomatis\n\n` +
        `Cek profil: \`${p}profile\` · Cek SN: \`${p}ceksn\` · Hapus: \`${p}unreg ${sn}\``
    );
  }

  // Belum memasukkan nama/umur -> kirim teks panduan + thumbnail daftar
  const parsed = parseRegInput(m.text, m.pushName);
  if (!parsed) {
    const sampleName = m.pushName || "Arthazy";
    const promptText =
      `📜 *PENDAFTARAN ${botName.toUpperCase()}*\n\n` +
      `Masukkan nama dan umur kamu untuk mendaftar ke database:\n` +
      `› Format : \`${p}${m.command || "daftar"} Nama.Umur\`\n` +
      `› Contoh : \`${p}daftar ${sampleName}.19\` atau \`${p}daftar ${sampleName} 19\`\n\n` +
      `*Benefit Mendaftar*\n` +
      `• +Rp 25.000 Koin Awal\n` +
      `• +15.000 EXP & +15 Energi Tambahan\n` +
      `• +5 Health Potion & 1 Common Crate\n` +
      `• Akses penuh fitur RPG, Clan, Game, & penyimpanan profil`;

    return sendWithDaftarThumb(sock, m, promptText);
  }

  const { name, age } = parsed;
  if (name.length < 2 || name.length > 35) {
    return m.reply("⚠️ Nama harus terdiri dari *2 hingga 35 karakter*!");
  }
  if (age < 7 || age > 90) {
    return m.reply("⚠️ Umur pendaftaran harus di antara *7 hingga 90 tahun*!");
  }

  const sn = makeSerial(targetJid);
  const nowIso = new Date().toISOString();
  const isFirstReg = !user.hasClaimedRegBonus && !user.hasClaimedRegisterReward;

  const bonusKoin = isFirstReg ? 25000 : 0;
  const bonusExp = isFirstReg ? 15000 : 0;
  const bonusEnergi = isFirstReg ? 15 : 0;

  const newKoin = (Number(user.koin) || 0) + bonusKoin;
  const newExp = (Number(user.exp) || 0) + bonusExp;
  const newLevel = calculateLevel(newExp);
  const newEnergi =
    user.energi === -1 ? -1 : (Number(user.energi) || 10) + bonusEnergi;

  const nextInventory = { ...(user.inventory || {}) };
  if (isFirstReg) {
    nextInventory.healthpotion = (Number(nextInventory.healthpotion) || 0) + 5;
    nextInventory.common = (Number(nextInventory.common) || 0) + 1;
  }

  db.setUser(targetJid, {
    name,
    isRegistered: true,
    regName: name,
    regAge: age,
    regGender: parsed.gender || "Rahasia",
    serialNumber: sn,
    registeredAt: nowIso,
    lastRegisteredAt: nowIso,
    unregisteredAt: null,
    registrationCount: (Number(user.registrationCount) || 0) + 1,
    hasClaimedRegBonus: true,
    hasClaimedRegisterReward: true,
    koin: newKoin,
    exp: newExp,
    level: newLevel,
    energi: newEnergi,
    inventory: nextInventory,
  });
  await db.save();

  // Sinkronkan ke global.db.data.users untuk plugin RPG
  if (global.db?.data?.users) {
    const cleanNum = targetJid.replace(/@.+/g, "").split(":")[0];
    const rpgKey = `${cleanNum}@s.whatsapp.net`;
    const gu = (global.db.data.users[rpgKey] ||= {});
    gu.registered = true;
    gu.name = name;
    gu.age = age;
    gu.regTime = Date.now();
    gu.sn = sn;
    if (isFirstReg) {
      gu.money = (Number(gu.money) || 0) + bonusKoin;
      gu.exp = (Number(gu.exp) || 0) + bonusExp;
      gu.potion = (Number(gu.potion) || 0) + 5;
      gu.common = (Number(gu.common) || 0) + 1;
    }
    if (m.sender !== rpgKey && global.db.data.users[m.sender]) {
      global.db.data.users[m.sender].registered = true;
      global.db.data.users[m.sender].name = name;
      global.db.data.users[m.sender].age = age;
      global.db.data.users[m.sender].sn = sn;
    }
  }

  const rankInfo = getRankInfo(newLevel);
  const dateFmt = new Date(nowIso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const cleanTag = targetJid.split("@")[0].split(":")[0];

  const cardText =
    `🎉 *PENDAFTARAN BERHASIL*\n\n` +
    `› Nama      : ${name}\n` +
    `› Umur      : ${age} Tahun\n` +
    `› Tag       : @${cleanTag}\n` +
    `› Pangkat   : ${rankInfo.title} (Lv.${newLevel})\n` +
    `› Serial ID : \`${sn}\`\n` +
    `› Tanggal   : ${dateFmt}\n` +
    (isFirstReg
      ? `\n*Bonus Diterima*\n` +
        `• +Rp ${bonusKoin.toLocaleString("id-ID")} Koin\n` +
        `• +${bonusExp.toLocaleString("id-ID")} EXP\n` +
        `• +${bonusEnergi} Energi\n` +
        `• +5 Health Potion & 1 Common Crate\n`
      : "") +
    `\nCek profil: \`${p}profile\` · Cek SN: \`${p}ceksn\` · Hapus: \`${p}unreg ${sn}\``;

  await m.react("🎉").catch(() => {});
  return sendWithDaftarThumb(sock, m, cardText, [targetJid]);
}

export { pluginConfig as config, handler };
