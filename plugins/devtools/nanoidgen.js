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
  name: "nanoidgen",
  alias: [],
  category: "devtools",
  description: 'Generate ID acak aman (NanoID)',
  usage: '.nanoidgen <input>',
  example: '.nanoidgen <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const len=Math.min(64,Math.max(6,parseInt(m.text,10)||21));const a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";const b=crypto.randomBytes(len);return m.reply(`🔑 \`${[...b].map(x=>a[x%a.length]).join("")}\``);
}

export { pluginConfig as config, handler };
