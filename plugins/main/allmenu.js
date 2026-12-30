/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import { getJpegThumb } from "../../src/lib/core/media.js";
import { getTimeGreeting } from "../../src/lib/core/formatter.js";
import {
  getCommandsByCategory,
  getCategories,
} from "../../src/lib/core/plugins.js";
import { getCasesByCategory } from "../../src/case/elysia.js";

const pluginConfig = {
  name: "allmenu",
  alias: ["fullmenu", "am", "allcommand", "semua"],
  category: "main",
  description: "Menampilkan semua fitur bot dengan tampilan ringkas dan rapi",
  usage: ".allmenu [kategori]",
  example: ".allmenu ai",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

const CATEGORY_EMOJIS = {
  owner: "👑",
  rpg: "⚔️",
  crypto: "🪙",
  saham: "📈",
  rich: "🕹️",
  stalker: "🔎",
  roleplay: "🎭",
  tebak: "🧩",
  vercel: "▲",
  audiofx: "🎚️",
  devtools: "💻",
  islami: "🕌",
  primbon: "🔮",
  edukasi: "📚",
  quotes: "💬",
  kalkulator: "🧮",
  store: "🛒",
  audio: "🎧",
  maker: "🎨",
  channel: "📢",
  clan: "🏰",
  pushkontak: "📲",
  main: "🏠",
  utility: "🔧",
  tools: "🛠️",
  fun: "🎮",
  game: "🎯",
  download: "📥",
  downloader: "📥",
  search: "🔍",
  sticker: "🖼️",
  media: "🎬",
  ai: "🤖",
  group: "👥",
  religi: "☪️",
  islamic: "🕌",
  info: "ℹ️",
  cek: "🔮",
  menfess: "💌",
  user: "📊",
  canvas: "🎨",
  random: "🎲",
  premium: "💎",
  ephoto: "🖌️",
  jpm: "📨",
  convert: "🔄",
  vps: "☁️",
  linode: "☁️",
  tts: "🗣️",
  anime: "🍥",
  berita: "📰",
};

const CATEGORY_ORDER = [
  "main", "ai", "download", "search", "tools", "sticker", "maker", "canvas",
  "convert", "audio", "audiofx", "channel", "group", "fun", "game", "rich",
  "tebak", "rpg", "clan", "roleplay", "anime", "cek", "menfess", "stalker",
  "user", "crypto", "saham", "edukasi", "islami", "primbon", "quotes",
  "kalkulator", "devtools", "vercel", "store", "jpm", "premium", "pushkontak",
  "owner",
];

function formatVersion(raw) {
  const v = String(raw || "v6 free").trim();
  return /^v/i.test(v) ? v : `v${v}`;
}

function getModeFilter(m, botMode) {
  const modeConfig = {
    md: { allowed: null, excluded: ["panel", "otp"] },
    store: { allowed: ["main", "group", "sticker", "owner", "store"], excluded: [] },
    pushkontak: { allowed: ["main", "group", "sticker", "owner", "pushkontak"], excluded: [] },
    all: { allowed: null, excluded: [] },
  };

  const current = modeConfig[botMode] || modeConfig.md;
  return (category) => {
    const cat = category.toLowerCase();
    if (cat === "owner" && !m.isOwner) return false;
    if (current.allowed && !current.allowed.includes(cat)) return false;
    if (current.excluded?.includes(cat)) return false;
    return true;
  };
}

function sortCategories(categories) {
  return [...categories].sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a.toLowerCase());
    const bi = CATEGORY_ORDER.indexOf(b.toLowerCase());
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.localeCompare(b);
  });
}

function normalizeCommands(commands) {
  return [...new Set((commands || []).map(String).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function categoryBlock(category, commands, prefix) {
  const emoji = CATEGORY_EMOJIS[category.toLowerCase()] || "📁";
  const header = `${emoji} *${category.toUpperCase()}* (${commands.length})`;
  const items = commands.map((cmd) => `  • ${prefix}${cmd}`);
  return `${header}\n${items.join("\n")}`;
}

function findRequestedCategory(input, categories) {
  if (!input) return null;
  const wanted = input.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return categories.find((cat) => cat.toLowerCase() === wanted) || null;
}

async function handler(m, { sock, config: botConfig, db }) {
  const prefix = botConfig.command?.prefix || ".";
  const groupData = m.isGroup ? db.getGroup(m.chat) || {} : {};
  const botMode = groupData.botMode || "md";
  const commandsByCategory = getCommandsByCategory();
  const casesByCategory = getCasesByCategory();
  const visible = getModeFilter(m, botMode);
  const categories = sortCategories(getCategories()).filter(visible);

  const requestedCategory = findRequestedCategory(m.args?.[0], categories);
  const sections = [];
  let totalCommands = 0;

  for (const category of categories) {
    if (requestedCategory && category !== requestedCategory) continue;

    const pluginCommands = normalizeCommands(commandsByCategory[category]);
    const caseCommands = normalizeCommands(casesByCategory[category]);
    const commands = normalizeCommands([...pluginCommands, ...caseCommands]);
    if (!commands.length) continue;

    totalCommands += commands.length;
    sections.push(categoryBlock(category, commands, prefix));
  }

  if (m.args?.[0] && !requestedCategory) {
    const available = categories.join(", ");
    return m.reply(
      `❌ *Kategori tidak ditemukan*\n\n` +
      `Gunakan *${prefix}allmenu* untuk semua fitur, atau *${prefix}allmenu ai* untuk satu kategori.\n\n` +
      `Kategori tersedia:\n${available}`,
    );
  }

  if (!sections.length) {
    return m.reply("⚠️ *Belum ada fitur yang tersedia pada mode ini.*");
  }

  const user = db.getUser(m.sender) || {};
  const botName = botConfig.bot?.name || "Elysia Assistant";
  const versionText = formatVersion(botConfig.bot?.version);
  const ownerName = botConfig.owner?.name || botConfig.bot?.developer || "Arthazy";
  const greeting = getTimeGreeting();
  const role = m.isOwner ? "Owner" : m.isPremium ? "Premium" : "Member";
  const statusEmoji = m.isOwner ? "👑" : m.isPremium ? "💎" : "🆓";
  const remaining = m.isOwner || m.isPremium ? "∞" : (user.energi ?? 0);

  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Makassar" }));
  const timeStr = `${String(now.getHours()).padStart(2, "0")}.${String(now.getMinutes()).padStart(2, "0")}`;
  const messageTime = m.messageTimestamp ? m.messageTimestamp * 1000 : Date.now();
  const ping = Math.max(1, Date.now() - messageTime);
  const uptimeSeconds = Math.floor(process.uptime());
  const days = Math.floor(uptimeSeconds / 86400);
  const hours = Math.floor((uptimeSeconds % 86400) / 3600);
  const minutes = Math.floor((uptimeSeconds % 3600) / 60);
  const uptimeText = days
    ? `${days} hari ${hours} jam`
    : hours
      ? `${hours} jam ${minutes} menit`
      : `${minutes} menit`;

  const introText =
    `Halo *${m.pushName || "User"}*, ${greeting}\n` +
    (requestedCategory
      ? `Menampilkan kategori *${requestedCategory.toUpperCase()}* (${totalCommands} fitur).`
      : `Berikut daftar lengkap fitur *${botName}* (${versionText}).`);

  const infoBlock = [
    "✦ *PROFILE*",
    `› Nama   : ${m.pushName || "User"}`,
    `› Status : ${statusEmoji} ${role}`,
    `› Limit  : ${remaining}`,
    "",
    "✦ *SYSTEM*",
    `› Bot    : ${botName}`,
    `› Versi  : ${versionText}`,
    `› Owner  : ${ownerName}`,
    `› Fitur  : ${totalCommands} command`,
    `› Waktu  : ${timeStr} WITA`,
    `› Uptime : ${uptimeText}`,
  ].join("\n");

  const fullListBody =
    `${infoBlock}\n\n` +
    `───────────────\n\n` +
    `${sections.join("\n\n")}\n\n` +
    `_${botName} • ${versionText}_`;

  const fallbackText = `${introText}\n\n${fullListBody}`;

  try {
    const thumbnail = await getJpegThumb("allmenu", { width: 300, height: 170 });

    const categoryRows = categories
      .map((category) => {
        const categoryCommands = normalizeCommands([
          ...(commandsByCategory[category] || []),
          ...(casesByCategory[category] || []),
        ]);
        const emoji = CATEGORY_EMOJIS[category.toLowerCase()] || "📁";
        return {
          title: `${emoji} ${category.toUpperCase()}`,
          description: `${categoryCommands.length} fitur tersedia`,
          id: `${prefix}allmenu ${category}`,
        };
      })
      .filter((row) => row.description !== "0 fitur tersedia");

    const categorySections = [];
    const chunkSize = 10;
    for (let i = 0; i < categoryRows.length; i += chunkSize) {
      categorySections.push({
        title: i === 0 ? "PILIH KATEGORI" : `KATEGORI ${Math.floor(i / chunkSize) + 1}`,
        rows: categoryRows.slice(i, i + chunkSize),
      });
    }
    const paramsJson = JSON.stringify({ title: "☰ Menu", sections: categorySections });

    const saluranId = botConfig.saluran?.id || "120363393471527483@newsletter";
    const saluranName = botConfig.saluran?.name || botName;

    await sock.relayMessage(
      m.chat,
      {
        buttonsMessage: {
          buttons: [
            {
              buttonId: "pilihan_menu",
              buttonText: { displayText: "☰ Menu" },
              type: 1,
              nativeFlowInfo: {
                name: "single_select",
                paramsJson,
              },
            },
          ],
          locationMessage: {
            name: `${botName} · ${versionText}`,
            address: `⏱ ${uptimeText} · ◷ ${timeStr} WITA · ⌁ ${ping}ms`,
            ...(thumbnail ? { jpegThumbnail: thumbnail } : {}),
          },
          contentText: introText,
          footerText: fullListBody,
          contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 777,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
              newsletterJid: saluranId,
              newsletterName: saluranName,
              serverMessageId: 127,
            },
          },
          headerType: 6,
          messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2,
          },
        },
      },
      {},
    );
  } catch (error) {
    console.error("[AllMenu] Error:", error);
    await m.reply(fallbackText);
  }
}

export { pluginConfig as config, handler };
