/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import { CRYPTO_ASSETS, STOCK_ASSETS, getMarketState, formatPct, sparkline, getUserHoldings, saveUserHoldings, buyAsset, sellAsset } from "../../src/lib/features/elysia-market.js";
import { getDatabase } from "../../src/lib/data/database.js";
const pluginConfig = {
  name: "cekbbri",
  alias: [],
  category: "saham",
  description: 'Cek harga & tren cepat saham BBRI',
  usage: '.cekbbri',
  example: '.cekbbri',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {

  const state = getMarketState();
  const meta = STOCK_ASSETS['BBRI'];
  const d = state.saham['BBRI'];
  return m.reply(`${meta.icon} *${meta.name} (BBRI)*\n• Harga: *Rp${d.price.toLocaleString("id-ID")}* (${formatPct(d.price, d.prevPrice)})\n• Grafik: \`${sparkline(d.history)}\``);

}

export { pluginConfig as config, handler };
