/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const pluginConfig = {
  name: "tafsirmimpi",
  alias: [],
  category: "primbon",
  description: 'Tafsir simbol mimpi umum',
  usage: '.tafsirmimpi [nama]',
  example: '.tafsirmimpi [nama]',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const P=['Mimpi air jernih: tanda ketenangan dan rezeki baik.', 'Mimpi terbang: pertanda ambisi tinggi dan kemajuan.', 'Mimpi bertemu teman lama: akan ada kabar baik datang.'];const pick=P[Math.floor(Math.random()*P.length)];const who=m.text?`*${m.text}* — `:"";return m.reply(`🔮 *${pluginConfig.name.toUpperCase()}*\n> ${who}${pick}`);
}

export { pluginConfig as config, handler };
