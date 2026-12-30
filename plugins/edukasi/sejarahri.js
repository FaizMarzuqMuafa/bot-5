/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const pluginConfig = {
  name: "sejarahri",
  alias: [],
  category: "edukasi",
  description: 'Ringkasan tonggak sejarah kemerdekaan RI',
  usage: '.sejarahri',
  example: '.sejarahri',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📜 *TONGGAK SEJARAH RI*\\n• 20 Mei 1908: Kebangkitan Nasional\\n• 28 Okt 1928: Sumpah Pemuda\\n• 17 Agu 1945: Proklamasi Kemerdekaan\\n• 10 Nov 1945: Pertempuran Surabaya');
}

export { pluginConfig as config, handler };
