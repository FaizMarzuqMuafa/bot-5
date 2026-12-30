/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const pluginConfig = {
  name: "pahlawannasional",
  alias: [],
  category: "edukasi",
  description: 'Daftar tokoh Pahlawan Nasional Indonesia',
  usage: '.pahlawannasional',
  example: '.pahlawannasional',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🇮🇩 *PAHLAWAN NASIONAL*\\n• Ir. Soekarno & Drs. Moh. Hatta\\n• R.A. Kartini | Ki Hajar Dewantara\\n• Jenderal Sudirman | Pangeran Diponegoro\\n• Cut Nyak Dien | Pattimura');
}

export { pluginConfig as config, handler };
