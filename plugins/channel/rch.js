/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import fetch from 'node-fetch'
import { parseRef, extractNewsletterFromMessage, metadata, explain } from './setch.js'

const pluginConfig = {
    name: "rch",
    alias: ["reactch"],
    category: "channel",
    description: "Mengirim reaction emoji ke postingan WhatsApp Channel",
    usage: ".rch <url pesan channel> <emoji> atau reply pesan saluran + .rch <emoji>",
    example: ".rch https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O/12 👍",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock, text, prefix, command, reply }) {
    const p = prefix || '.'
    const cmd = command || 'rch'
    const raw = String(text || '').trim()

    let ref = parseRef(raw)
    let reaction = ''
    let url = ''

    if (ref) {
        const matchUrl = raw.match(/(?:https?:\/\/)?(?:www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+\/\d+/i)
        url = matchUrl ? (matchUrl[0].startsWith('http') ? matchUrl[0] : `https://${matchUrl[0]}`) : ''
        reaction = raw.replace(/(?:https?:\/\/)?(?:www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+(?:\/\d+)?/i, '').trim() || '👍'
    } else {
        const fwd = extractNewsletterFromMessage(m)
        if (fwd?.jid && fwd?.serverId) {
            ref = fwd
            reaction = raw || '👍'
        }
    }

    if (!ref || !ref.serverId) {
        return reply(
            `❌ *Format Salah!*\n\n` +
            `Kirim link postingan channel (harus ada nomor post di belakang) + emoji, atau reply pesan terusan channel.\n` +
            `Contoh:\n› ${p}${cmd} https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O/12 👍`
        )
    }

    // 1. Coba kirim reaction secara native melalui @rexxhayanasidev/elaina-baileys
    if (typeof sock?.newsletterReactMessage === 'function') {
        try {
            let jid = ref.type === 'jid' ? ref.jid : null
            let chName = ref.name || 'WhatsApp Channel'
            if (!jid) {
                const md = await metadata(sock, ref)
                jid = md.id
                chName = md.name || chName
            }
            if (jid) {
                await sock.newsletterReactMessage(jid, String(ref.serverId), reaction)
                return reply(
                    `✅ *Reaction berhasil dikirim!*\n\n` +
                    `› Channel  : ${chName}\n` +
                    `› Post ID  : ${ref.serverId}\n` +
                    `› Reaction : ${reaction}`
                )
            }
        } catch (nativeErr) {
            console.warn('[RCH native fallback]', nativeErr?.message || nativeErr)
        }
    }

    // 2. Fallback via API jika native react gagal & tersedia URL lengkap
    if (!url) {
        return reply('❌ Gagal mengirim reaction secara langsung. Coba sertakan link lengkap postingan channel.')
    }

    try {
        const api = `https://api-cloud.my.id/tools/rchv2?link=${encodeURIComponent(url)}&emoji=${encodeURIComponent(reaction)}`
        const res = await fetch(api)
        const json = await res.json()
        if (!json.status && json.status !== 200 && !json.success) {
            throw new Error(json.message || json.msg || 'Gagal mengirim reaction.')
        }
        return reply(
            `✅ *Reaction berhasil dikirim!*\n\n` +
            `› Channel  : WhatsApp Channel\n` +
            `› Reaction : ${reaction}`
        )
    } catch (error) {
        console.error('[RCH ERROR]', error)
        return reply(`❌ Gagal mengirim reaction.\n› ${explain(error)}`)
    }
}

export { pluginConfig as config, handler }
