/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import {
  parseRef,
  extractNewsletterFromMessage,
  getCurrent,
  metadata,
  link,
  explain,
} from './setch.js'

const pluginConfig = {
    name: "chinfo",
    alias: ["infoch"],
    category: "channel",
    description: "Melihat informasi lengkap WhatsApp Channel",
    usage: ".chinfo <link saluran / jid>",
    example: ".chinfo https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock, text, prefix, reply }) {
    const raw = String(text || '').trim()
    try {
        let ref = parseRef(raw) || extractNewsletterFromMessage(m)
        if (!ref && !raw && getCurrent()) ref = { type: 'jid', jid: getCurrent().id }
        if (!ref) return reply(`Kirim link saluran atau reply pesan saluran.\nContoh: ${prefix || '.'}chinfo https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O`)

        const md = await metadata(sock, ref)
        const date = md.created
            ? new Date(md.created * 1000).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' })
            : '-'
        const desc = md.desc ? (md.desc.length > 350 ? `${md.desc.slice(0, 349)}…` : md.desc) : ''

        return reply(
            `📢 *INFO SALURAN*\n\n` +
            `› Nama      : *${md.name}*${md.verified ? ' ✅' : ''}\n` +
            `› Pengikut  : ${md.subs.toLocaleString('id-ID')}\n` +
            `› Dibuat    : ${date}\n` +
            (md.role ? `› Peran Bot : ${md.role.toLowerCase()}\n` : '') +
            (md.invite ? `› Link      : ${link(md.invite)}\n` : '') +
            `› ID (JID)  : \`${md.id}\`` +
            (desc ? `\n\n*Deskripsi*\n${desc}` : '')
        )
    } catch (err) {
        console.log('[CH] chinfo:', err.message)
        return reply(`❌ ${explain(err)}`)
    }
}

export { pluginConfig as config, handler }
