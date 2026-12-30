/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import axios from 'axios'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { layoutBrat, drawBratLayout, preloadEmoji } from '../../src/lib/core/brat-emoji.js'
import { createRequire } from 'node:module'

const config = ElysiaRuntime.config;

  const pluginConfig = {
      name: 'bratgura',
      alias: ["bgura"],
      category: "sticker",
      description: 'Membuat sticker anime chibi dengan teks brat style',
      usage: '.bratanime4 <text>',
      example: '.bratanime4 Besok cenin',
      cooldown: 10,
      energi: 1,
      isEnabled: true
  }

  function getWrappedLines(ctx, text, maxWidth) {
      const words = text.split(' ')
      const lines = []
      let currentLine = ''

      for (const word of words) {
          if (ctx.measureText(word).width > maxWidth) {
              if (currentLine) { lines.push(currentLine); currentLine = '' }
              let charLine = ''
              for (const char of word) {
                  if (ctx.measureText(charLine + char).width > maxWidth) {
                      lines.push(charLine)
                      charLine = char
                  } else {
                      charLine += char
                  }
              }
              if (charLine) currentLine = charLine
          } else {
              const test = currentLine ? `${currentLine} ${word}` : word
              if (ctx.measureText(test).width > maxWidth && currentLine) {
                  lines.push(currentLine)
                  currentLine = word
              } else {
                  currentLine = test
              }
          }
      }
      if (currentLine) lines.push(currentLine)
      return lines
  }

  async function handler(m, { sock }) {
      const text = m.args.join(' ')
      if (!text) {
          return m.reply(`*ʙʀᴀᴛᴀɴɪᴍᴇ4 sᴛɪᴄᴋᴇʀ*\n\n> Masukkan teks\n\n\`Contoh: ${m.prefix}bratanime4 Besok cenin\``)
      }

      m.react('🕕')

      try {
          const bgUrls = [
              'https://files.catbox.moe/m9teca.jpg',
              'https://litter.catbox.moe/akn5gg.jpg',
              'https://tmpfiles.org/dl/wvwAALkspgUu/file.jpg',
              'https://gofile.io/d/s5gzIu',
              'https://put.icu/s/l9b7k5sm.png',
              'https://c.termai.cc/i132/s2x.png'
          ]

          let bgImage = null
          for (const url of bgUrls) {
              try {
                  const response = await axios.get(url, { responseType: 'arraybuffer', timeout: 8000 })
                  bgImage = await loadImage(Buffer.from(response.data))
                  break
              } catch (e) {
                  console.warn(`Bratanime4: Gagal load dari ${url}, mencoba link berikutnya...`)
              }
          }

          if (!bgImage) throw new Error('Semua link gambar gagal dimuat')

          const canvas = createCanvas(bgImage.width, bgImage.height)
          const ctx = canvas.getContext('2d')

          ctx.drawImage(bgImage, 0, 0)

          const W = bgImage.width
          const H = bgImage.height

          const textAreaX = Math.floor(W * 0.55)
          const textAreaY = Math.floor(H * 0.08)
          const textAreaW = Math.floor(W * 0.42)
          const textAreaH = Math.floor(H * 0.80)

          const padding = 10

          await preloadEmoji(text)

          const fontFor = (sz) => `bold ${sz}px Arial`
          const layout = layoutBrat(ctx, text, {
              maxWidth: textAreaW - padding * 2,
              maxHeight: textAreaH - padding * 2,
              maxFontSize: 80,
              minFontSize: 12,
              fontDecrement: 2,
              lineHeightMult: 1.2,
              fontFor
          })

          drawBratLayout(ctx, layout, {
              centerX: textAreaX + (textAreaW / 2),
              centerY: textAreaY + (textAreaH / 2),
              color: '#000000',
              fontFor
          })

          const buffer = canvas.toBuffer('image/jpeg')

          await sock.sendImageAsSticker(m.chat, buffer, m, {
              packname: config.sticker.packname,
              author: config.sticker.author
          })

          m.react('✅')
      } catch (err) {
          console.error('Bratanime4 error:', err)
          m.react('❌')
          m.reply('❌ Gagal membuat sticker bratanime4, coba lagi nanti.\n> ' + err.message)
      }
  }

export { pluginConfig as config, handler }
