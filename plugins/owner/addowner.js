/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import config, { getOwnerName } from "../../config.js";
import { getDatabase } from "../../src/lib/data/database.js";
import {
  addJadibotOwner,
  removeJadibotOwner,
  getJadibotOwners,
} from "../../src/lib/data/jadibot-database.js";
import fs from "fs";
import path from "path";
import {
  isLid,
  resolveAnyLidToJid,
  resolveFromSock,
  cacheParticipantLids,
} from "../../src/lib/core/lid.js";
import { getGroupMode } from "../group/botmode.js";

const pluginConfig = {
  name: "addowner",
  alias: ["addown", "setowner", "delowner", "dedown", "ownerlist", "listowner"],
  category: "owner",
  description: "Kelola owner bot (mode-aware)",
  usage: ".addowner <nomor/@tag/reply>",
  example: ".addowner 6281234567890",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function resolveTargetToRealNumber(rawJid, m, sock) {
  if (!rawJid) return { number: "", isUnresolvedLid: false };
  let jid = String(rawJid).trim();
  const participants = m.groupMembers || [];

  jid = resolveAnyLidToJid(jid, participants);

  if (isLid(jid) && sock) {
    jid = await resolveFromSock(jid, sock);
  }

  if (isLid(jid) && m.isGroup && sock) {
    try {
      const fresh = await sock.groupMetadata(m.chat);
      if (fresh?.participants?.length) {
        cacheParticipantLids(fresh.participants);
        jid = resolveAnyLidToJid(jid, fresh.participants);
      }
    } catch {}
  }

  if (isLid(jid)) {
    return { number: "", isUnresolvedLid: true, rawLid: jid };
  }

  let num = jid.split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
  if (num.startsWith("08")) num = "62" + num.slice(1);
  else if (num.startsWith("0")) num = "62" + num.slice(1);
  return { number: num, isUnresolvedLid: false };
}

async function extractTarget(m, sock) {
  if (m.quoted) {
    const raw = m.quoted.senderRaw || m.quoted.sender || m.quoted.key?.participant || "";
    return await resolveTargetToRealNumber(raw, m, sock);
  }

  const rawMention = m.mentionedRaw?.[0] || m.mentionedJid?.[0] || "";
  if (rawMention) {
    return await resolveTargetToRealNumber(rawMention, m, sock);
  }

  if (m.args[0]) {
    let targetNumber = m.args[0].replace(/[^0-9]/g, "");
    if (targetNumber.startsWith("08")) targetNumber = "62" + targetNumber.slice(1);
    else if (targetNumber.startsWith("0")) targetNumber = "62" + targetNumber.slice(1);
    return { number: targetNumber.length <= 15 ? targetNumber : "", isUnresolvedLid: false };
  }

  return { number: "", isUnresolvedLid: false };
}

function extractCustomName(m) {
  const args = Array.isArray(m.args) ? m.args : [];
  if (!args.length) return "";
  const first = String(args[0] || "").trim();
  const isTagOrNum =
    /^@?\d{7,16}$/.test(first.replace(/[\s+-]/g, "")) ||
    first.startsWith("@");
  const rest = isTagOrNum ? args.slice(1) : args;
  return rest.join(" ").trim();
}

function savePanelConfig() {
  try {
    const configPath = path.join(process.cwd(), "config.js");
    let content = fs.readFileSync(configPath, "utf8");

    const ownerPanelsStr = JSON.stringify(config.pterodactyl.ownerPanels || []);
    content = content.replace(/ownerPanels:\s*\[.*?\]/s, `ownerPanels: ${ownerPanelsStr}`);

    const sellersStr = JSON.stringify(config.pterodactyl.sellers || []);
    content = content.replace(/sellers:\s*\[.*?\]/s, `sellers: ${sellersStr}`);

    fs.writeFileSync(configPath, content, "utf8");
    return true;
  } catch (e) {
    console.error("[AddOwner] Failed to save panel config:", e.message);
    return false;
  }
}

function removeFromSellers(targetNumber) {
  if (!config.pterodactyl.sellers) return false;
  const idx = config.pterodactyl.sellers.findIndex((s) => String(s).trim() === String(targetNumber).trim());
  if (idx !== -1) {
    config.pterodactyl.sellers.splice(idx, 1);
    return true;
  }
  return false;
}

function removeFromOwnerPanels(targetNumber) {
  if (!config.pterodactyl.ownerPanels) return false;
  const idx = config.pterodactyl.ownerPanels.findIndex((s) => String(s).trim() === String(targetNumber).trim());
  if (idx !== -1) {
    config.pterodactyl.ownerPanels.splice(idx, 1);
    return true;
  }
  return false;
}

function toMentionJid(value) {
  const number = String(value || "").replace(/[^0-9]/g, "");
  return number ? `${number}@s.whatsapp.net` : null;
}

async function handler(m, { sock, jadibotId, isJadibot }) {
  const db = getDatabase();
  const cmd = m.command.toLowerCase();
  const groupMode = m.isGroup ? getGroupMode(m.chat, db) : "private";
  const isCpanelMode = m.isGroup && groupMode === "cpanel";

  const isAdd = ["addowner", "addown", "setowner"].includes(cmd);
  const isDel = ["delowner", "dedown"].includes(cmd);
  const isList = ["ownerlist", "listowner"].includes(cmd);

  if (!config.pterodactyl) config.pterodactyl = {};
  if (!config.pterodactyl.ownerPanels) config.pterodactyl.ownerPanels = [];
  if (!config.pterodactyl.sellers) config.pterodactyl.sellers = [];
  if (!db.data.owner) db.data.owner = [];

  if (isList) {
    if (isJadibot && jadibotId) {
      const jbOwners = getJadibotOwners(jadibotId);
      if (jbOwners.length === 0) {
        return m.reply(`📋 *ᴅᴀꜰᴛᴀʀ ᴏᴡɴᴇʀ ᴊᴀᴅɪʙᴏᴛ*\n\n> Belum ada owner terdaftar.\n> Gunakan \`${m.prefix}addowner\` untuk menambah.`);
      }
      let txt = `📋 *DAFTAR OWNER JADIBOT* — ${jadibotId}\n\n`;
      const mentions = jbOwners.map(toMentionJid).filter(Boolean);
      jbOwners.forEach((s, i) => {
        const number = String(s || "").replace(/[^0-9]/g, "");
        const name = getOwnerName(number);
        txt += `${i + 1}. 👑 @${number}${name !== "Owner" ? ` — *${name}*` : ""}\n`;
      });
      txt += `\nTotal: *${jbOwners.length}* owner`;
      return m.reply(txt, { mentions });
    } else if (isCpanelMode) {
      const panelOwners = config.pterodactyl.ownerPanels || [];
      const fullOwners = db.data.owner || [];
      const allOwners = [...new Set([...panelOwners, ...fullOwners])];
      if (allOwners.length === 0) {
        return m.reply(`📋 *ᴅᴀꜰᴛᴀʀ ᴏᴡɴᴇʀ ᴘᴀɴᴇʟ*\n\n> Belum ada owner panel terdaftar.`);
      }
      let txt = `📋 *DAFTAR OWNER PANEL*\n\n`;
      const mentions = allOwners.map(toMentionJid).filter(Boolean);
      allOwners.forEach((s, i) => {
        const label = panelOwners.includes(s) && fullOwners.includes(s) ? "👑🖥️" : fullOwners.includes(s) ? "👑" : "🖥️";
        const number = String(s || "").replace(/[^0-9]/g, "");
        const name = getOwnerName(number);
        txt += `${i + 1}. ${label} @${number}${name !== "Owner" ? ` — *${name}*` : ""}\n`;
      });
      txt += `\nTotal: *${allOwners.length}* owner | 👑 Full, 🖥️ Panel`;
      return m.reply(txt, { mentions });
    } else {
      const configOwners = (config.owner?.number || []).map(String);
      const dbOwners = db.data.owner || [];
      const allOwners = [...new Set([...configOwners, ...dbOwners])];
      if (allOwners.length === 0) {
        return m.reply(`📋 *ᴅᴀꜰᴛᴀʀ ᴏᴡɴᴇʀ*\n\n> Belum ada owner terdaftar.`);
      }
      let txt = `📋 *DAFTAR OWNER*\n\n`;
      const mentions = allOwners.map(toMentionJid).filter(Boolean);
      allOwners.forEach((s, i) => {
        const number = String(s || "").replace(/[^0-9]/g, "");
        const isMain = configOwners.some((o) => o.replace(/[^0-9]/g, "") === number);
        const isDb = dbOwners.some((o) => String(o).replace(/[^0-9]/g, "") === number);
        const label = isMain && isDb ? "👑⭐" : isMain ? "⭐" : "👑";
        const name = getOwnerName(number);
        txt += `${i + 1}. ${label} @${number}${name !== "Owner" ? ` — *${name}*` : ""}\n`;
      });
      txt += `\nTotal: *${allOwners.length}* owner | ⭐ Main, 👑 Added`;
      return m.reply(txt, { mentions });
    }
  }

  const target = await extractTarget(m, sock);
  if (target.isUnresolvedLid) {
    return m.reply(
      `⚠️ *NOMOR ASLI TIDAK TERDETEKSI (MODE LID)*\n\n` +
        `> WhatsApp menyembunyikan nomor telepon asli dari tag tersebut.\n` +
        `> Ketik nomornya secara langsung:\n` +
        `\`${m.prefix}${cmd} 6281234567890\``
    );
  }

  const targetNumber = target.number;
  const customName = isAdd ? extractCustomName(m) : "";

  if (!targetNumber) {
    return m.reply(
      `👑 *${isAdd ? "ADD" : "DEL"} OWNER*\n\n` +
        `Reply/tag/ketik nomor user\n` +
        `\`Contoh: ${m.prefix}${cmd} 6281234567890\`\n` +
        `\`Dengan nama: ${m.prefix}${cmd} 6281234567890 NamaOwner\``
    );
  }

  if (targetNumber.length < 10 || targetNumber.length > 15) {
    return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Format nomor tidak valid`);
  }

  const mentionJid = toMentionJid(targetNumber);

  if (isJadibot && jadibotId) {
    if (isAdd) {
      if (addJadibotOwner(jadibotId, targetNumber)) {
        await m.react("👑");
        return m.reply(`✅ Berhasil menambahkan @${targetNumber} sebagai owner jadibot`, { mentions: [mentionJid] });
      }
      return m.reply(`❌ \`${targetNumber}\` sudah menjadi owner Jadibot ini.`);
    } else if (isDel) {
      if (removeJadibotOwner(jadibotId, targetNumber)) {
        await m.react("✅");
        return m.reply(`✅ Berhasil menghapus @${targetNumber} dari owner jadibot`, { mentions: [mentionJid] });
      }
      return m.reply(`❌ \`${targetNumber}\` bukan owner Jadibot ini.`);
    }
    return;
  }

  if (isCpanelMode) {
    if (isAdd) {
      if (config.pterodactyl.ownerPanels.includes(targetNumber)) {
        return m.reply(`❌ \`${targetNumber}\` sudah menjadi owner panel.`);
      }
      let roleChanged = "";
      if (removeFromSellers(targetNumber)) roleChanged = `\n> ⚡ Auto-upgrade dari Seller ke Owner Panel`;
      config.pterodactyl.ownerPanels.push(targetNumber);
      if (savePanelConfig()) {
        await m.react("👑");
        return m.reply(`✅ Berhasil menambahkan @${targetNumber} sebagai owner panel${roleChanged}`, { mentions: [mentionJid] });
      }
      config.pterodactyl.ownerPanels = config.pterodactyl.ownerPanels.filter((s) => s !== targetNumber);
      return m.reply(`❌ Gagal menyimpan ke config.js`);
    } else if (isDel) {
      const ownerList = config.pterodactyl.ownerPanels || [];
      const found = ownerList.find((o) => String(o).trim() === String(targetNumber).trim());
      if (!found) {
        return m.reply(`❌ \`${targetNumber}\` bukan owner panel.\n\n> Current list: ${ownerList.join(", ") || "empty"}`);
      }
      config.pterodactyl.ownerPanels = ownerList.filter((s) => String(s).trim() !== String(targetNumber).trim());
      if (savePanelConfig()) {
        await m.react("✅");
        return m.reply(`✅ Berhasil menghapus @${targetNumber} dari owner panel`, { mentions: [mentionJid] });
      }
      return m.reply(`❌ Gagal menyimpan ke config.js`);
    }
  } else {
    if (isAdd) {
      if (db.data.owner.includes(targetNumber)) {
        return m.reply(`❌ \`${targetNumber}\` sudah menjadi full owner.`);
      }
      let roleChanged = "";
      if (removeFromSellers(targetNumber)) {
        roleChanged = `\n> ⚡ Auto-upgrade dari Seller`;
        savePanelConfig();
      }
      if (removeFromOwnerPanels(targetNumber)) {
        roleChanged = `\n> ⚡ Auto-upgrade dari Panel Owner`;
        savePanelConfig();
      }
      db.data.owner.push(targetNumber);
      if (customName) {
        const nameMap = db.setting("ownerNames") || {};
        nameMap[targetNumber] = customName;
        db.setting("ownerNames", nameMap);
      }
      db.save();

      await m.react("👑");
      return m.reply(
        `✅ Berhasil menambahkan @${targetNumber} sebagai full owner${customName ? ` (${customName})` : ""}${roleChanged}`,
        { mentions: [mentionJid] }
      );
    } else if (isDel) {
      const index = db.data.owner.indexOf(targetNumber);
      if (index === -1) {
        return m.reply(`❌ \`${targetNumber}\` bukan full owner.`);
      }
      db.data.owner.splice(index, 1);
      const nameMap = db.setting("ownerNames") || {};
      delete nameMap[targetNumber];
      db.setting("ownerNames", nameMap);
      db.save();

      await m.react("✅");
      return m.reply(`✅ Berhasil menghapus @${targetNumber} dari full owner`, { mentions: [mentionJid] });
    }
  }
}

export {
  pluginConfig as config,
  handler,
  removeFromSellers,
  removeFromOwnerPanels,
};
