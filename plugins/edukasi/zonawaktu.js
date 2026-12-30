/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const pluginConfig = {
  name: "zonawaktu",
  alias: [],
  category: "edukasi",
  description: 'Pembagian 3 Zona Waktu di Indonesia',
  usage: '.zonawaktu',
  example: '.zonawaktu',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🕒 *ZONA WAKTU INDONESIA*\\n• WIB (UTC+7): Sumatra, Jawa, Kalbar, Kalteng\\n• WITA (UTC+8): Bali, NTB, NTT, Kalimantan lainnya, Sulawesi\\n• WIT (UTC+9): Maluku & Papua');
}

export { pluginConfig as config, handler };
