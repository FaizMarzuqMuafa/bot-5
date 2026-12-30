/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import { getDatabase } from '../../src/lib/data/database.js'
import { getThumbUrl } from '../../src/lib/core/media.js'
import config from '../../config.js'

const pluginConfig = {
    name: 'setthumb',
    alias: ['setmedia', 'cekmedia'],
    category: 'owner',
    description: 'Mengatur URL thumbnail bot',
    usage: '.setthumb <key> <url>',
    example: '.setthumb reply https://example.com/reply.jpg',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 3,
    energi: 0,
    isEnabled: true
}

const isUrl = (v) => /^https?:\/\/\S+$/i.test(v || '')
const MEDIA_KEYS = ['allmenu', 'menu', 'sewa', 'daftar', 'reply']
const KEY_ALIASES = {
    ppkosong: 'ppKosong',
    small: 'reply',
    quoted: 'reply',
    location: 'reply',
    fakequoted: 'reply',
}

async function handler(m, { args }) {
    const db = getDatabase()
    const thumbKeys = [...new Set([...MEDIA_KEYS, ...Object.keys(config.thumbUrl || {})])]
    const [key, value] = args

    if (!key) {
        const rows = thumbKeys.map((k) => `• ${k}: ${getThumbUrl(k) || '-'}`)
        return m.reply(
            `🖼️ *MEDIA BOT*\n\n${rows.join('\n')}\n\n` +
            `_Foto allmenu, menu, sewa, daftar, dan reply default dari folder \`src/media/\`._\n\n` +
            `Ubah: \`${m.prefix}setthumb <key> <url>\`\nHapus override: \`${m.prefix}setthumb <key> reset\``
        )
    }

    const lower = String(key).toLowerCase()
    const name = KEY_ALIASES[lower] || key
    if (!thumbKeys.includes(name)) {
        return m.reply(`❌ Key tidak dikenal.\nPilihan: ${thumbKeys.join(', ')}`)
    }

    const current = { ...(db.setting('mediaUrl') || {}) }

    if (value === 'reset') {
        delete current[name]
        if (name === 'reply') {
            delete current.small
            delete current.quoted
            delete current.location
            delete current.fakeQuoted
        }
        db.setting('mediaUrl', current)
        return m.reply(`♻️ Override *${name}* dihapus, kembali memakai media bawaan.`)
    }

    if (!isUrl(value)) {
        return m.reply(`❌ URL tidak valid.\nContoh: \`${m.prefix}setthumb ${name} https://example.com/file\``)
    }

    current[name] = value
    if (name === 'reply') {
        delete current.small
        delete current.quoted
        delete current.location
        delete current.fakeQuoted
    }
    db.setting('mediaUrl', current)
    return m.reply(`✅ *${name}* diatur ke:\n${value}`)
}

export { pluginConfig as config, handler }
