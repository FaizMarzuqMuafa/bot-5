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
  name: "jsonfmt",
  alias: [],
  category: "devtools",
  description: 'Rapikan format JSON (Beautify)',
  usage: '.jsonfmt <input>',
  example: '.jsonfmt <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  try{return m.reply("```json\n"+JSON.stringify(JSON.parse(m.text),null,2)+"\n```");}catch(e){return m.reply("❌ JSON tidak valid: "+e.message);}
}

export { pluginConfig as config, handler };
