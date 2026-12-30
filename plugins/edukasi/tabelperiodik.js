/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const pluginConfig = {
  name: "tabelperiodik",
  alias: [],
  category: "edukasi",
  description: 'Daftar 20 unsur kimia pertama',
  usage: '.tabelperiodik',
  example: '.tabelperiodik',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('⚗️ *20 UNSUR KIMIA PERTAMA*\\n1.H 2.He 3.Li 4.Be 5.B 6.C 7.N 8.O 9.F 10.Ne\\n11.Na 12.Mg 13.Al 14.Si 15.P 16.S 17.Cl 18.Ar 19.K 20.Ca');
}

export { pluginConfig as config, handler };
