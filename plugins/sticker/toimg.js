/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import sharp from "sharp";

const pluginConfig = {
  name: "toimg",
  alias: ["stikertoimg", "s2img"],
  category: "sticker",
  description: "Ubah stiker menjadi gambar PNG",
  usage: ".toimg (reply sticker)",
  example: ".toimg",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, conn, usedPrefix = ".", command = "toimg" }) {
  const client = sock || conn;
  if (!m.quoted) {
    return m.reply(`Reply sticker dengan command *${usedPrefix + command}*`);
  }

  const q = m.quoted;
  const mime = String(q.mimetype || q.msg?.mimetype || q.message?.[q.type]?.mimetype || "");
  const isSticker = Boolean(q.isSticker || q.type === "stickerMessage" || /webp/i.test(mime));

  if (!isSticker) {
    return m.reply("Itu bukan sticker");
  }

  await m.react("⏳").catch(() => {});
  try {
    const media = await q.download();
    if (!media?.length) throw new Error("Gagal mengunduh stiker");

    const img = await sharp(media).png({ quality: 100 }).toBuffer();
    await client.sendMessage(m.chat, { image: img }, { quoted: m });
    await m.react("✅").catch(() => {});
  } catch (e) {
    console.error("[toimg]", e);
    await m.react("❌").catch(() => {});
    return m.reply("Gagal convert sticker ke image");
  }
}

export { pluginConfig as config, handler };
