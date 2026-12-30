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
  name: "binenc",
  alias: [],
  category: "devtools",
  description: 'Konversi teks ke Biner (0 & 1)',
  usage: '.binenc <input>',
  example: '.binenc <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan teks!");return m.reply([...m.text].map(c=>c.charCodeAt(0).toString(2).padStart(8,"0")).join(" "));
}

export { pluginConfig as config, handler };
