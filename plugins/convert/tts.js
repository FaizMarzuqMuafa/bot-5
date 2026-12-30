/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import { fetchTtsOpusBuffer } from "../../src/lib/features/faa-api.js";

const pluginConfig = {
  name: "tts",
  alias: ["ttslist", "say"],
  category: "convert",
  description: "Ubah teks menjadi Voice Note (Text-to-Speech Lengkap)",
  usage: ".tts <teks>",
  example: ".tts Halo selamat pagi semua",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

function buildWaveform(buf, len = 64) {
  const wf = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    const b = buf && buf.length ? buf[(i * 19 + 7) % buf.length] : i * 11;
    wf[i] = 20 + (b % 75);
  }
  return wf;
}

async function handler(m, { sock, text, args }) {
  const q = (text || (args || []).join(" ") || m.quoted?.text || "").trim();
  if (!q) {
    return m.reply(
      `🎙️ *ᴛᴇxᴛ ᴛᴏ sᴘᴇᴇᴄʜ (ᴛᴛs)*\n\n` +
        `> Masukkan teks atau reply pesan yang ingin dijadikan suara\n` +
        `> Contoh: \`${m.prefix}tts Halo selamat pagi\``
    );
  }

  await m.react("🕕");
  try {
    const opusBuf = await fetchTtsOpusBuffer(q);

    await sock.sendMessage(
      m.chat,
      {
        audio: opusBuf,
        mimetype: "audio/ogg; codecs=opus",
        ptt: true,
        waveform: buildWaveform(opusBuf),
      },
      { quoted: m }
    );

    await m.react("✅");
  } catch (err) {
    await m.react("❌");
    return m.reply(`❌ Gagal menghasilkan suara TTS: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
