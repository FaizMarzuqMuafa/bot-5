/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const pluginConfig = {
  name: "c2f",
  alias: [],
  category: "kalkulator",
  description: 'Konversi Celsius ke Fahrenheit',
  usage: '.c2f',
  example: '.c2f',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const c=Number(m.text);if(isNaN(c)||!m.text)return m.reply("Contoh: .c2f 30");return m.reply(`🌡️ *${c}°C* = *${((c*9/5)+32).toFixed(2)}°F*`);
}

export { pluginConfig as config, handler };
