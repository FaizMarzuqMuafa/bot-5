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
import { getCurrent, metadata, link, explain } from './setch.js'

const pluginConfig = {
    name: "upch",
    alias: [],
    category: "channel",
    description: "Upload teks/media ke saluran WhatsApp bawaan",
    usage: ".upch <teks> / reply media",
    example: ".upch Halo semua!",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

function buildNode(to, id, contenttype, content) {
    return {
        tag: 'message',
        attrs: { to, id, type: contenttype === 'text' ? 'text' : 'media' },
        content: [
            { tag: 'meta', attrs: { contenttype } },
            { tag: 'plaintext', attrs: { mediatype: contenttype }, content }
        ]
    }
}

async function handler(m, { sock, text, prefix, reply }) {
    const target = getCurrent()?.id || global.idch || config.saluran?.id
    if (!target || !String(target).endsWith('@newsletter')) {
        return reply(`Tujuan saluran belum diatur. Pakai ${prefix || '.'}setch <link saluran> terlebih dahulu.`)
    }

    const { prepareWAMessageMedia, generateMessageIDV2, proto } = await import('@rexxhayanasidev/elaina-baileys')
    let node = null
    let sendFallback = null

    try {
        if (m.quoted) {
            const mime = m.quoted.mimetype || m.quoted.msg?.mimetype || ''
            const caption = text || ''
            const isSticker = Boolean(m.quoted.isSticker || /webp/i.test(mime))
            const isMedia = isSticker || /^(image|video|audio)/.test(mime)
            const buffer = isMedia ? await m.quoted.download() : null

            if (isSticker && buffer) {
                const isAnim = Boolean(m.quoted.msg?.isAnimated || buffer.includes(Buffer.from('ANIM')))
                const msg = await prepareWAMessageMedia(
                    { sticker: buffer, isAnimated: isAnim },
                    { upload: sock.waUploadToServer, jid: target }
                )
                if (msg.stickerMessage) msg.stickerMessage.isAnimated = isAnim
                node = buildNode(target, generateMessageIDV2(sock.user?.id), 'sticker', proto.Message.encode(msg).finish())
                sendFallback = () => sock.sendMessage(target, { sticker: buffer })
            } else if (mime.startsWith('image') || mime.startsWith('video')) {
                const type = mime.startsWith('image') ? 'image' : 'video'
                const obj = { [type]: buffer }
                if (caption) obj.caption = caption
                const msg = await prepareWAMessageMedia(obj, { upload: sock.waUploadToServer, jid: target })
                node = buildNode(target, generateMessageIDV2(sock.user?.id), type, proto.Message.encode(msg).finish())
                sendFallback = () => sock.sendMessage(target, obj)
            } else if (mime.startsWith('audio')) {
                const waveform = new Uint8Array(Array.from({ length: 64 }, () => 15 + Math.floor(Math.random() * 80)))
                const msg = await prepareWAMessageMedia(
                    { audio: buffer, mimetype: 'audio/ogg; codecs=opus', ptt: true, waveform },
                    { upload: sock.waUploadToServer, jid: target }
                )
                node = buildNode(target, generateMessageIDV2(sock.user?.id), 'audio', proto.Message.encode(msg).finish())
                sendFallback = () => sock.sendMessage(target, { audio: buffer, mimetype: 'audio/ogg; codecs=opus', ptt: true })
            } else {
                const txt = text || m.quoted.text || ''
                if (!txt) return reply('Kirim teks, atau reply ke foto/video/audio/stiker.')
                node = buildNode(target, generateMessageIDV2(sock.user?.id), 'text', proto.Message.encode({ extendedTextMessage: { text: txt } }).finish())
                sendFallback = () => sock.sendMessage(target, { text: txt })
            }
        } else if (text) {
            node = buildNode(target, generateMessageIDV2(sock.user?.id), 'text', proto.Message.encode({ extendedTextMessage: { text } }).finish())
            sendFallback = () => sock.sendMessage(target, { text })
        } else {
            return reply('Kirim teks, atau reply ke foto/video/audio/stiker.')
        }

        try {
            await sock.query(node)
        } catch (queryErr) {
            if (sendFallback) {
                await sendFallback()
            } else {
                throw queryErr
            }
        }

        let url = ''
        try {
            const md = await metadata(sock, { type: 'jid', jid: target })
            if (md.invite) url = link(md.invite)
        } catch {}
        return reply(`✅ *UP CHANNEL SUKSES!*${url ? `\n› Cek di: ${url}` : ''}`)
    } catch (e) {
        console.error('[UPCH]', e)
        return reply(`❌ Gagal upload ke saluran: ${explain(e)}`)
    }
}

export { pluginConfig as config, handler }
