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
import config from "../../config.js";
import { Button } from "../../src/lib/core/builder.js";
import {
  parseRef,
  extractNewsletterFromMessage,
  metadata,
  link,
  explain,
} from "./setch.js";

const pluginConfig = {
  name: "idch",
  alias: ["cekidch", "channelid"],
  category: "channel",
  description: "Mengambil ID WhatsApp Channel dari link, JID, atau reply pesan saluran",
  usage: ".idch <link channel / jid> atau reply pesan saluran",
  example: ".idch https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

async function scrapeChannelTitle(code) {
  if (!code) return "";
  try {
    const { data } = await axios.get(`https://whatsapp.com/channel/${code}`, {
      headers: { "User-Agent": UA },
      timeout: 15000,
    });
    const html = String(data || "");
    const ogTitle = html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1];
    if (ogTitle && !/^whatsapp$/i.test(ogTitle.trim())) return ogTitle.trim();
    const title = html.match(/<title>(.*?)<\/title>/i)?.[1];
    if (title) return title.replace(/<\/?[^>]+(>|$)/g, "").split("|")[0].trim();
  } catch {}
  return "";
}

async function handler(m, { sock, text, prefix }) {
  const p = prefix || m.prefix || ".";
  const rawInput = String(text || "").trim();

  let ref = parseRef(rawInput);
  if (!ref && /^\d{15,25}$/.test(rawInput)) {
    ref = { type: "jid", jid: `${rawInput}@newsletter`, serverId: null };
  }
  if (!ref) {
    ref = extractNewsletterFromMessage(m);
  }

  if (!ref) {
    return m.reply(
      `📢 *CHANNEL ID CHECKER*\n\n` +
        `Kirim link saluran, JID, atau reply pesan terusan dari saluran.\n` +
        `Contoh: ${p}idch https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O`
    );
  }

  try {
    let md = null;
    try {
      md = await metadata(sock, ref);
    } catch (metaErr) {
      // Jika berasal dari pesan forward saluran, JID sudah pasti valid meski query metadata gagal
      if (ref.type === "jid" && ref.fromForward) {
        md = {
          id: ref.jid,
          name: ref.name || "WhatsApp Channel",
          subs: 0,
          invite: "",
          verified: false,
          role: "",
        };
      } else {
        throw metaErr;
      }
    }

    const channelId = md.id;
    let channelName = md.name && md.name !== "-" ? md.name : "";
    if (!channelName && (ref.code || md.invite)) {
      channelName = await scrapeChannelTitle(ref.code || md.invite);
    }
    channelName ||= "WhatsApp Channel";

    const subscribers =
      md.subs > 0 ? md.subs.toLocaleString("id-ID") : "-";
    const inviteUrl = md.invite
      ? link(md.invite)
      : ref.code
        ? link(ref.code)
        : "";
    const botName = config.bot?.name || "Elysia Assistant";
    const ver = config.bot?.version || "v6 free";

    const lines = [
      `📢 *CHANNEL ID CHECKER*`,
      ``,
      `› Nama     : *${channelName}*${md.verified ? " ✅" : ""}`,
      `› Pengikut : ${subscribers}`,
      `› ID       : \`${channelId}\``,
    ];
    if (inviteUrl) lines.push(`› Link     : ${inviteUrl}`);
    if (ref.serverId) lines.push(`› Post ID  : ${ref.serverId}`);
    const teks = lines.join("\n");

    try {
      const btn = new Button(sock)
        .setBody(teks)
        .setFooter(`${botName} • ${ver}`)
        .addButton("cta_copy", {
          display_text: "📋 Salin ID Channel",
          copy_code: channelId,
        });
      return await btn.send(m.chat, { quoted: m.raw || m });
    } catch {
      return await sock.sendMessage(
        m.chat,
        { text: `${teks}\n\n_${botName} • ${ver}_` },
        { quoted: m.raw || m }
      );
    }
  } catch (err) {
    console.error("❌ idch Error:", err);
    return m.reply(`❌ Gagal mengambil ID channel.\n› ${explain(err)}`);
  }
}

export { pluginConfig as config, handler };
