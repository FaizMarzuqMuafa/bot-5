/**
———–·「 Information 」·–———
✧ bot name: Elysia
✧ creator/dev: Elysia
✧ channel: https://whatsapp.com/channel/0029Vb8iM1JIN9irRpFgjX1k
————–· 「 YT: Elysia 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const obfuscateJs = ElysiaRuntime.obfuscateJs;

const pluginConfig = {
    name: "enc",
    alias: [],
    category: "tools",
    description: "enc <code>",
    usage: ".enc <code>",
    example: ".enc <code>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, reply }) {
      if (!text) return reply('Masukkan kode JavaScript yang ingin di-obfuscate')

      try {
          const code = await obfuscateJs(text)

          await sock.sendMessage(m.chat, {
              document: Buffer.from(code),
              fileName: `obfuscated-${Date.now()}.js`,
              mimetype: 'application/javascript'
          }, { quoted: m })
      } catch (e) {
          console.error(e)
          reply(e.friendly ? e.message : 'Gagal meng-obfuscate kode')
      }
  }

export { pluginConfig as config, handler }
