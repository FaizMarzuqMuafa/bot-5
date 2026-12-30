/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import crypto from "node:crypto";
const pluginConfig = {
  name: "b64dec",
  alias: [],
  category: "devtools",
  description: 'Decode Base64 ke teks',
  usage: '.b64dec <input>',
  example: '.b64dec <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan Base64!");return m.reply(Buffer.from(m.text.trim(),"base64").toString("utf8"));
}

export { pluginConfig as config, handler };
