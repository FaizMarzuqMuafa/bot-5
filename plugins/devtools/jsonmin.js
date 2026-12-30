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
  name: "jsonmin",
  alias: [],
  category: "devtools",
  description: 'Perkecil JSON jadi satu baris (Minify)',
  usage: '.jsonmin <input>',
  example: '.jsonmin <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  try{return m.reply(JSON.stringify(JSON.parse(m.text)));}catch(e){return m.reply("❌ JSON tidak valid: "+e.message);}
}

export { pluginConfig as config, handler };
