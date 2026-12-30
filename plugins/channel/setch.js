/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import config from '../../config.js'
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const pluginConfig = {
    name: "setch",
    alias: [],
    category: "channel",
    description: "Atur saluran WhatsApp bawaan bot",
    usage: ".setch <link saluran / jid> | off",
    example: ".setch https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

const saveDB = ElysiaRuntime.saveDB;

export class ChannelError extends Error {}

export function parseRef(input) {
    const s = String(input || '').trim()
    if (!s) return null
    let m = s.match(/(?:https?:\/\/)?(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]{8,64})(?:\/(\d+))?/i)
    if (m) return { type: 'invite', code: m[1], serverId: m[2] || null }
    m = s.match(/(\d{8,25})@newsletter/i)
    if (m) return { type: 'jid', jid: `${m[1]}@newsletter`, serverId: null }
    return null
}

function findForwardedNewsletter(obj, depth = 0, seen = new Set()) {
    if (!obj || typeof obj !== 'object' || depth > 8 || seen.has(obj)) return null
    if (Buffer.isBuffer(obj) || obj instanceof Uint8Array) return null
    seen.add(obj)

    const info = obj.forwardedNewsletterMessageInfo || obj.contextInfo?.forwardedNewsletterMessageInfo
    if (info && (info.newsletterJid || info.newsletter_jid)) {
        return {
            jid: info.newsletterJid || info.newsletter_jid,
            name: info.newsletterName || info.newsletter_name || '',
            serverId: info.serverMessageId != null ? String(info.serverMessageId) : null,
        }
    }

    for (const key of ['quoted', 'raw', 'msg', 'message', 'contextInfo', 'extendedTextMessage', 'imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage', 'ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2']) {
        if (obj[key] && typeof obj[key] === 'object') {
            const found = findForwardedNewsletter(obj[key], depth + 1, seen)
            if (found) return found
        }
    }
    return null
}

export function extractNewsletterFromMessage(m) {
    if (!m) return null
    const fwd = findForwardedNewsletter(m.quoted) || findForwardedNewsletter(m)
    if (fwd?.jid) {
        return {
            type: 'jid',
            jid: fwd.jid,
            name: fwd.name || '',
            serverId: fwd.serverId || null,
            fromForward: true,
        }
    }
    const quotedText = m.quoted?.text || m.quoted?.body || m.quoted?.caption || ''
    if (quotedText) {
        const ref = parseRef(quotedText)
        if (ref) return ref
    }
    return null
}

export function need(sock, ...fns) {
    const missing = fns.filter((f) => typeof sock?.[f] !== 'function')
    if (missing.length) {
        throw new ChannelError(`Versi Baileys di bot ini belum punya fitur saluran (${missing.join(', ')}). Update paket @rexxhayanasidev/elaina-baileys dulu.`)
    }
}

const textOf = (v) => (v && typeof v === 'object' ? v.text ?? v.value ?? '' : v ?? '')

function unwrapMetadata(raw) {
    if (!raw || typeof raw !== 'object') return null
    if (raw.data?.xwa2_newsletter) return raw.data.xwa2_newsletter
    if (raw.xwa2_newsletter) return raw.xwa2_newsletter
    if (raw.newsletter && typeof raw.newsletter === 'object') return raw.newsletter
    if (raw.result && typeof raw.result === 'object' && (raw.result.id || raw.result.jid || raw.result.thread_metadata)) return raw.result
    return raw
}

export function normalize(rawMd) {
    const md = unwrapMetadata(rawMd) || {}
    const tm = md.thread_metadata || {}
    const vm = md.viewer_metadata || tm.viewer_metadata || {}
    const id = md.id || md.jid || tm.id || ''
    const invite = md.invite || tm.invite || tm.invite_code || ''
    const subsRaw = md.subscribers ?? md.subscribers_count ?? tm.subscribers_count ?? tm.subscribers ?? 0
    const createdRaw = md.creation_time ?? tm.creation_time ?? 0
    return {
        id: String(id || ''),
        name: String(textOf(md.name) || textOf(tm.name) || '-'),
        desc: String(textOf(md.description) || textOf(tm.description) || ''),
        invite: String(invite || ''),
        subs: Number(subsRaw) || 0,
        verified: /verified/i.test(String(md.verification || tm.verification || '')),
        created: Number(createdRaw) || 0,
        role: String(vm.role || vm.view_role || md.role || '').toUpperCase(),
        state: String(md.state?.type ?? md.state ?? tm.state?.type ?? ''),
        picture: md.picture || tm.picture?.direct_path || tm.preview?.direct_path || '',
    }
}

export async function metadata(sock, ref) {
    need(sock, 'newsletterMetadata')
    let raw = null
    let lastErr = null

    const attempts = ref.type === 'jid'
        ? [
            () => sock.newsletterMetadata('jid', ref.jid),
            () => sock.newsletterMetadata(ref.jid),
          ]
        : [
            () => sock.newsletterMetadata('invite', ref.code),
            () => sock.newsletterMetadata('INVITE', ref.code),
          ]

    for (const run of attempts) {
        try {
            const res = await run()
            const norm = normalize(res)
            if (norm.id) return norm
            raw = res
        } catch (err) {
            lastErr = err
        }
    }

    if (ref.type === 'jid' && typeof sock.newsletterFetchAllParticipating === 'function') {
        try {
            const all = await sock.newsletterFetchAllParticipating()
            const entry = all && (all[ref.jid] || Object.values(all).find((x) => (x?.id || x?.jid) === ref.jid))
            if (entry) {
                const norm = normalize(entry)
                if (norm.id) return norm
            }
        } catch {}
    }

    if (raw) {
        const norm = normalize(raw)
        if (norm.id) return norm
    }
    if (lastErr) throw lastErr
    throw new ChannelError('Saluran tidak ditemukan. Periksa link atau ID-nya.')
}

export const isAdminRole = (role) => role === 'OWNER' || role === 'ADMIN'
export const link = (invite) => (invite ? `https://whatsapp.com/channel/${invite}` : '')

export const getCurrent = () => {
    const saved = global.db?.settings?.channelKit?.current || global.db?.channelKit?.current || null
    if (saved?.id) return saved
    if (config.saluran?.id && String(config.saluran.id).endsWith('@newsletter')) {
        return {
            id: config.saluran.id,
            name: config.saluran.name || config.bot?.name || 'Elysia Assistant',
            role: '',
            isDefaultConfig: true,
        }
    }
    return null
}

export function setCurrent(c) {
    global.db ||= {}
    global.db.settings ||= {}
    global.db.settings.channelKit ||= {}
    global.db.settings.channelKit.current = c
    global.db.channelKit ||= {}
    global.db.channelKit.current = c
    try { saveDB(global.db) } catch {}
}

export async function pickTarget(sock, rawText, prefix = '.') {
    const raw = String(rawText || '')
    const m = raw.match(/^\s*(\S+)\s*([\s\S]*)$/)
    if (m && parseRef(m[1])) {
        const ref = parseRef(m[1])
        const md = await metadata(sock, ref)
        return { id: md.id, name: md.name, role: md.role, rest: m[2].trim(), serverId: ref.serverId, md }
    }
    const cur = getCurrent()
    if (!cur) {
        throw new ChannelError(`Belum ada saluran tujuan. Atur dulu dengan: ${prefix}setch <link saluran>\n(atau tulis link saluran di awal perintah ini)`)
    }
    return { id: cur.id, name: cur.name, role: cur.role || '', rest: raw.trim(), serverId: null, md: null }
}

export function assertCanPost(t) {
    if (t.role && !isAdminRole(t.role)) {
        throw new ChannelError(`Akun bot hanya "${t.role.toLowerCase()}" di saluran *${t.name}*, bukan admin/pemilik, jadi tidak bisa memposting.\nJadikan nomor bot admin saluran, lalu ulangi .setch.`)
    }
}

export function explain(err) {
    const m = String((err && (err.message || err)) || 'error tidak diketahui')
    if (err instanceof ChannelError) return m
    if (/not-authorized|forbidden|\b40[13]\b|unauthorized/i.test(m)) return 'Akun bot tidak punya izin di saluran ini (harus pemilik/admin saluran).'
    if (/\b404\b|not-found|item-not-found/i.test(m)) return 'Saluran atau pesan tidak ditemukan. Periksa link/ID-nya.'
    if (/time(d)? ?out/i.test(m)) return 'WhatsApp tidak merespons (timeout). Coba lagi sebentar lagi.'
    return m
}

async function handler(m, { sock, text, prefix, reply }) {
    const p = prefix || '.'
    const arg = String(text || '').trim()
    const cur = getCurrent()

    if (!arg && !extractNewsletterFromMessage(m)) {
        return reply(
            `📢 *SALURAN TUJUAN*\n\n` +
            (cur
                ? `› Nama : ${cur.name}\n› ID   : \`${cur.id}\`\n› Role : ${cur.role ? cur.role.toLowerCase() : 'default config'}`
                : 'Belum diatur') +
            `\n\n*Cara Pakai*\n• ${p}setch <link saluran / jid>\n• ${p}setch off (hapus)\n• Atau reply pesan terusan saluran + ${p}setch\n\n_Nomor bot harus menjadi admin/pemilik saluran agar bisa memposting._`
        )
    }
    if (['off', 'hapus', 'reset'].includes(arg.toLowerCase())) {
        setCurrent(null)
        return reply('✅ Saluran bawaan dihapus.')
    }

    const ref = parseRef(arg) || extractNewsletterFromMessage(m)
    if (!ref) return reply(`Link/ID saluran tidak valid.\nContoh: ${p}setch https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O`)
    try {
        const md = await metadata(sock, ref)
        setCurrent({ id: md.id, name: md.name, role: md.role })
        const warn = md.role && !isAdminRole(md.role)
            ? `\n⚠️ Akun bot hanya "${md.role.toLowerCase()}" di saluran ini. Jadikan admin dulu supaya bisa memposting.`
            : ''
        return reply(
            `✅ *Saluran bawaan diatur*\n\n` +
            `› Nama     : ${md.name}\n` +
            `› ID       : \`${md.id}\`\n` +
            `› Pengikut : ${md.subs.toLocaleString('id-ID')}` +
            (md.role ? `\n› Peran    : ${md.role.toLowerCase()}` : '') +
            warn
        )
    } catch (err) {
        console.log('[CH] setch:', err.message)
        return reply(`❌ ${explain(err)}`)
    }
}

export { pluginConfig as config, handler }
