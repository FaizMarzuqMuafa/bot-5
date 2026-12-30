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
  metadata,
  link,
  explain,
} from './setch.js'

const pluginConfig = {
    name: "cvidch",
    alias: [],
    category: "channel",
    description: "Konversi ID newsletter ke info dan link saluran",
    usage: ".cvidch <id@newsletter>",
    example: ".cvidch 120363393471527483@newsletter",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock, text, prefix, command, reply }) {
    const raw = String(text || '').trim()
    let ref = parseRef(raw)
    if (!ref && /^\d{15,25}$/.test(raw)) {
        ref = { type: 'jid', jid: `${raw}@newsletter` }
    }
    if (!ref) ref = extractNewsletterFromMessage(m)

    if (!ref) {
        return reply(`Contoh: ${prefix || '.'}${command} 120363393471527483@newsletter\nAtau reply pesan yang mengandung ID/link saluran.`)
    }

    try {
        const md = await metadata(sock, ref)
        const url = md.invite ? link(md.invite) : '-'
        return reply(
            `📢 *INFO SALURAN*\n\n` +
            `› Nama     : *${md.name}*${md.verified ? ' ✅' : ''}\n` +
            `› Pengikut : ${md.subs.toLocaleString('id-ID')}\n` +
            `› ID       : \`${md.id}\`\n` +
            `› Link     : ${url}`
        )
    } catch (e) {
        return reply(`❌ ${explain(e)}`)
    }
}

export { pluginConfig as config, handler }
