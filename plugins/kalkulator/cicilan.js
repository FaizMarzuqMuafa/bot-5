/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const pluginConfig = {
  name: "cicilan",
  alias: [],
  category: "kalkulator",
  description: 'Simulasi cicilan bulanan (.cicilan total bulan)',
  usage: '.cicilan',
  example: '.cicilan',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [t,b]=(m.text||"").split(/\s+/).map(Number);if(!t||!b)return m.reply("Format: .cicilan <total> <bulan>");return m.reply(`💳 Cicilan *${b}x*: *Rp${Math.ceil(t/b).toLocaleString("id-ID")}/bulan*`);
}

export { pluginConfig as config, handler };
