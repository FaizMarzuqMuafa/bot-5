/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import { getThumb, fetchThumb, getJpegThumb } from "../../src/lib/core/media.js";
import {
  prepareWAMessageMedia,
  generateWAMessageFromContent,
  proto,
} from "@rexxhayanasidev/elaina-baileys";
import { formatUptime, getTimeGreeting } from "../../src/lib/core/formatter.js";
import {
  getCommandsByCategory,
  getCategories,
} from "../../src/lib/core/plugins.js";
import { sendRichMenu } from "../rich/richmenu.js";

const pluginConfig = {
  name: "menu",
  alias: ["help", "bantuan", "commands", "m"],
  category: "main",
  description: "Menampilkan menu utama bot",
  usage: ".menu",
  example: ".menu",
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
  ephoto: "🖌️",
  jpm: "📨",
  anime: "🍥",
  asupan: "🎞️",
  convert: "🔄",
  berita: "📰",
  nsfw: "🔞",
  linode: "☁️",
  cecan: "💃",
  tts: "🗣️",
  vps: "🌊",
};

function formatVersion(raw) {
  const v = String(raw || "v6 free").trim();
  return /^v/i.test(v) ? v : `v${v}`;
}

function getSortedCategories(m, botMode) {
  const categories = getCategories();
  const commandsByCategory = getCommandsByCategory();
  const categoryOrder = [
    "main",
    "ai",
    "download",
    "search",
    "tools",
    "sticker",
    "maker",
    "canvas",
    "convert",
    "audio",
    "audiofx",
    "channel",
    "group",
    "fun",
    "game",
    "rich",
    "tebak",
    "rpg",
    "clan",
    "roleplay",
    "anime",
    "cek",
    "menfess",
    "stalker",
    "user",
    "crypto",
    "saham",
    "edukasi",
    "islami",
    "primbon",
    "quotes",
    "kalkulator",
    "devtools",
    "vercel",
    "store",
    "jpm",
    "premium",
    "pushkontak",
    "owner",
  ];
  const modeAllowedMap = {
    md: null,
    store: ["main", "group", "sticker", "owner", "store"],
    pushkontak: ["main", "group", "sticker", "owner", "pushkontak"],
  };
  const modeExcludeMap = {
    md: ["pushkontak"],
    store: null,
    pushkontak: null,
  };
  const allowedCats = modeAllowedMap[botMode];
  const excludeCats = modeExcludeMap[botMode] || [];
  const sortedCats = [...categories].sort((a, b) => {
    const indexA = categoryOrder.indexOf(a.toLowerCase());
    const indexB = categoryOrder.indexOf(b.toLowerCase());
    return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB) || a.localeCompare(b);
  });

  const result = [];
  let totalCmds = 0;
  for (const cat of sortedCats) {
    if (cat === "owner" && !m.isOwner) continue;
    if (allowedCats && !allowedCats.includes(cat.toLowerCase())) continue;
    if (excludeCats && excludeCats.includes(cat.toLowerCase())) continue;
    const cmds = commandsByCategory[cat] || [];
    if (cmds.length === 0) continue;
    const emoji = CATEGORY_EMOJIS[cat.toLowerCase()] || "📁";
    result.push({ cat, cmds, emoji });
  }
  for (const cat of categories) {
    totalCmds += (commandsByCategory[cat] || []).length;
  }
  return { sorted: result, totalCmds, commandsByCategory };
}

// Hasil upload gambar header dipakai ulang agar menu terkirim cepat
let _headerCache = { key: null, media: null, ts: 0 };
const HEADER_CACHE_TTL = 15 * 60 * 1000;

async function handler(m, { sock, config: botConfig, db, uptime }) {
  const menuVariant = Number(
    db?.setting?.("menuVariant") || botConfig.ui?.menuVariant || 1
  );

  // Variant 5: RichMenu (HTML Interactive)
  if (menuVariant === 5) {
    try {
      await sendRichMenu(m, { sock, config: botConfig, db, uptime });
      return;
    } catch (err) {
      console.error("[Menu V5 RichMenu] Fallback ke V1:", err?.message || err);
    }
  }

  const groupData = m.isGroup ? db.getGroup(m.chat) || {} : {};
  const botMode = groupData.botMode || "md";

  let imageBuffer = null;
  let thumbBuffer = null;
  try {
    imageBuffer = (await fetchThumb("menu", false)) || getThumb("menu");
    thumbBuffer = (await fetchThumb("reply", false)) || getThumb("reply");
  } catch (e) {
    console.error("Gagal load assets:", e.message);
  }

  const prefix = botConfig.command?.prefix || ".";
  const saluranId = botConfig.saluran?.id || "120363393471527483@newsletter";
  const saluranName =
    botConfig.saluran?.name || botConfig.bot?.name || "Elysia Assistant";

  const { sorted: menuSorted, totalCmds } = getSortedCategories(m, botMode);
  const uptimeFormatted = formatUptime(uptime);
  const user = (await db.getUser(m.sender)) || {};

  const now = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Makassar" })
  );
  const pad = (n) => String(n).padStart(2, "0");
  const timeStr = `${pad(now.getHours())}.${pad(now.getMinutes())}`;
  const botName = botConfig.bot?.name || "Elysia Assistant";
  const ownerName = botConfig.owner?.name || botConfig.bot?.developer || "Arthazy";
  const versionText = formatVersion(botConfig.bot?.version);
  const greeting = getTimeGreeting();
  const role = m.isOwner ? "Owner" : m.isPremium ? "Premium" : "Member";
  const statusEmoji = m.isOwner ? "👑" : m.isPremium ? "💎" : "🆓";
  const remaining = m.isOwner || m.isPremium ? "∞" : (user.energi ?? 0);

  const bodyText =
    `Halo *${m.pushName || "User"}*, ${greeting}\n` +
    `Saya *${botName}*, asisten WhatsApp otomatis siap membantu kebutuhan kamu.`;

  const footerText = [
    "✦ *PROFILE*",
    `› Nama   : ${m.pushName || "User"}`,
    `› Status : ${statusEmoji} ${role}`,
    `› Limit  : ${remaining}`,
    "",
    "✦ *SYSTEM*",
    `› Bot     : ${botName}`,
    `› Versi   : ${versionText}`,
    `› Owner   : ${ownerName}`,
    `› Fitur   : ${totalCmds} command`,
    `› Waktu   : ${timeStr} WITA`,
    `› Uptime  : ${uptimeFormatted}`,
    "",
    `Ketik *${prefix}allmenu* untuk melihat semua fitur.`,
  ].join("\n");

  const categorySummary = menuSorted
    .map(({ cat, emoji, cmds }) => `  • ${emoji} *${prefix}allmenu ${cat}* (${cmds.length})`)
    .join("\n");

  const fullCaption =
    `${bodyText}\n\n` +
    `${footerText}\n\n` +
    `✦ *KATEGORI (${menuSorted.length})*\n` +
    `${categorySummary}`;

  // Variant 4: Minimalist Text
  if (menuVariant === 4) {
    return m.reply(fullCaption);
  }

  // Variant 3: Image Caption
  if (menuVariant === 3) {
    try {
      const img = imageBuffer || thumbBuffer;
      if (img && img.length > 200) {
        return await sock.sendMessage(
          m.chat,
          {
            image: img,
            caption: fullCaption,
            contextInfo: {
              mentionedJid: [m.sender],
              forwardingScore: 1,
              isForwarded: true,
              ...(saluranId
                ? {
                    forwardedNewsletterMessageInfo: {
                      newsletterJid: saluranId,
                      newsletterName: saluranName,
                      serverMessageId: 127,
                    },
                  }
                : {}),
            },
          },
          { quoted: m }
        );
      }
    } catch (err) {
      console.error("[Menu V3 Image] Fallback ke teks:", err?.message || err);
    }
    return m.reply(fullCaption);
  }

  const categoryRows = menuSorted.map(({ cat, emoji, cmds }) => ({
    title: `${emoji || "▪"} ${String(cat).toUpperCase()}`,
    description: `${cmds.length} fitur tersedia`,
    id: `${prefix}allmenu ${cat}`,
  }));

  const menuRows = [
    { title: "📋 All Menu", description: `Lihat semua ${totalCmds} fitur bot`, id: `${prefix}allmenu` },
    { title: "🕹️ Rich Menu", description: "Buka tampilan HTML interaktif", id: `${prefix}richmenu` },
    { title: "👤 Profile", description: "Lihat informasi akun kamu", id: `${prefix}profile` },
    { title: "📜 Rules", description: "Baca panduan dan aturan bot", id: `${prefix}rules` },
    { title: "👑 Owner Bot", description: "Hubungi pengembang bot", id: `${prefix}owner` },
    ...categoryRows,
  ];

  const chunkRows = (arr, size = 10) => {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  };
  const catSections = chunkRows(categoryRows, 10).map((rows, i, all) => ({
    title: all.length > 1 ? `KATEGORI FITUR ${i + 1}/${all.length}` : "KATEGORI FITUR",
    rows,
  }));

  // Variant 2: Location Button Menu
  if (menuVariant === 2) {
    try {
      const locThumb = await getJpegThumb("menu", { width: 300, height: 170 });
      const paramsJson = JSON.stringify({
        title: "Menu",
        sections: [
          { title: "MAIN MENU", rows: menuRows.slice(0, 5) },
          ...catSections,
        ],
      });
      await sock.relayMessage(
        m.chat,
        {
          buttonsMessage: {
            buttons: [
              {
                buttonId: "pilihan_menu_v2",
                buttonText: { displayText: "Menu" },
                type: 1,
                nativeFlowInfo: {
                  name: "single_select",
                  paramsJson,
                },
              },
            ],
            locationMessage: {
              name: `${botName} · ${versionText}`,
              address: `⏱ ${uptimeFormatted} · ◷ ${timeStr} WITA`,
              ...(locThumb ? { jpegThumbnail: locThumb } : {}),
            },
            contentText: bodyText,
            footerText,
            contextInfo: {
              mentionedJid: [m.sender],
              forwardingScore: 777,
              isForwarded: true,
              ...(saluranId
                ? {
                    forwardedNewsletterMessageInfo: {
                      newsletterJid: saluranId,
                      newsletterName: saluranName,
                      serverMessageId: 127,
                    },
                  }
                : {}),
            },
            headerType: 6,
            messageContextInfo: {
              deviceListMetadata: {},
              deviceListMetadataVersion: 2,
            },
          },
        },
        {}
      );
      return;
    } catch (err) {
      console.error("[Menu V2 Location] Fallback ke teks:", err?.message || err);
      return m.reply(fullCaption);
    }
  }

  // Variant 1 (Default): Native Flow Interactive Card
  const buttons = [
    {
      name: "single_select",
      buttonParamsJson: JSON.stringify({
        title: "Menu",
        sections: [
          { title: "MAIN MENU", rows: menuRows.slice(0, 5) },
          ...catSections,
        ],
        icon: "DEFAULT",
      }),
    },
    {
      name: "single_select",
      buttonParamsJson: JSON.stringify({
        title: "Support",
        sections: [
          {
            title: `SUPPORT ${botName.toUpperCase()}`,
            rows: [
              { title: "Contact Owner", description: "Chat langsung dengan pengembang", id: `${prefix}owner` },
              { title: "Donasi", description: "Dukung pengembangan bot", id: `${prefix}donasi` },
            ],
          },
        ],
        icon: "REVIEW",
      }),
    },
    {
      name: "cta_url",
      buttonParamsJson: JSON.stringify({
        display_text: "Website",
        url: botConfig.info?.website || "https://arthazyspace.my.id",
        merchant_url: botConfig.info?.website || "https://arthazyspace.my.id",
      }),
    },
  ];

  try {
    let headerMedia = null;
    const sourceImage = imageBuffer || thumbBuffer;
    if (sourceImage && sourceImage.length) {
      const cacheKey = `${sourceImage.length}:${sourceImage.subarray(0, 24).toString("hex")}`;
      if (
        _headerCache.key === cacheKey &&
        Date.now() - _headerCache.ts < HEADER_CACHE_TTL
      ) {
        headerMedia = _headerCache.media;
      } else {
        try {
          headerMedia = await Promise.race([
            prepareWAMessageMedia(
              { image: sourceImage },
              { upload: sock.waUploadToServer }
            ),
            new Promise((_, rej) => setTimeout(() => rej(new Error("Upload timeout")), 10000)),
          ]);
          _headerCache = { key: cacheKey, media: headerMedia, ts: Date.now() };
        } catch (mediaError) {
          console.warn("[Menu Native Flow] Gagal menyiapkan gambar:", mediaError.message);
        }
      }
    }

    const IM = proto.Message.InteractiveMessage;
    const interactiveMessage = IM.create({
      header: IM.Header.create({
        hasMediaAttachment: !!headerMedia,
        ...(headerMedia ? { imageMessage: headerMedia.imageMessage } : {}),
      }),
      body: IM.Body.create({ text: bodyText }),
      footer: IM.Footer.create({ text: footerText }),
      nativeFlowMessage: IM.NativeFlowMessage.create({
        buttons,
        messageParamsJson: "",
      }),
      contextInfo: {
        mentionedJid: [m.sender],
        forwardingScore: 1,
        isForwarded: true,
        ...(saluranId
          ? {
              forwardedNewsletterMessageInfo: {
                newsletterJid: saluranId,
                newsletterName: saluranName,
                serverMessageId: 127,
              },
            }
          : {}),
      },
    });

    const msg = generateWAMessageFromContent(
      m.chat,
      {
        viewOnceMessage: {
          message: {
            messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
            interactiveMessage,
          },
        },
      },
      { quoted: m, userJid: sock.user?.id || sock.user?.jid || m.sender }
    );

    const additionalNodes = [
      {
        tag: "biz",
        attrs: {},
        content: [
          {
            tag: "interactive",
            attrs: { type: "native_flow", v: "1" },
            content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }],
          },
        ],
      },
    ];
    await sock.relayMessage(m.chat, msg.message, { messageId: msg.key.id, additionalNodes });
  } catch (error) {
    console.error("[Menu Native Flow] Gagal mengirim menu:", error);
    await m.reply(`${bodyText}\n\n${footerText}`);
  }
}

export default {
  config: pluginConfig,
  handler,
};
