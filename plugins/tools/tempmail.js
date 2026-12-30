import https from 'https';
import crypto from 'crypto';
import * as cheerio from 'cheerio';
import te from '../../src/lib/core/error.js';

const pluginConfig = {
    name: 'tempmail',
    alias: ['temp-mail', 'mailsementara', 'getmail'],
    category: 'tools',
    description: 'Membuat email sementara dan mengecek pesan masuk otomatis.',
    usage: '.tempmail',
    example: '.tempmail',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 15,
    energi: 0,
    isEnabled: true
};

const BASE_URL = "https://temp-mail.app";
const MAX_RETRIES = 10;
const RETRY_DELAY = 3000;

function apiRequest(visitorId, cookie, path, params = {}) {
    const urlObj = new URL(`${BASE_URL}${path}`);
    Object.keys(params).forEach(key => urlObj.searchParams.append(key, params[key]));

    return new Promise((resolve, reject) => {
        const options = {
            hostname: urlObj.hostname,
            path: urlObj.pathname + urlObj.search,
            method: 'GET',
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Cache-Control': 'no-cache',
                'Visitor-Id': visitorId, 
                'Cookie': cookie,
                'Referer': 'https://temp-mail.app/'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            let newCookie = cookie;
            if (res.headers['set-cookie']) {
                newCookie = res.headers['set-cookie'].join('; ');
            }
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try { 
                    const parsedJson = JSON.parse(data);
                    resolve({ json: parsedJson, cookie: newCookie }); 
                } 
                catch (e) { 
                    reject(new Error("API mengembalikan respon non-JSON (Kemungkinan diblokir Cloudflare).")); 
                }
            });
        });
        req.on('error', reject);
        req.end();
    });
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function parseEmailContent(htmlString) {
    if (!htmlString) return { clean_text: "", links: [] };
    const $ = cheerio.load(htmlString);
    const links = [];
    $('a[href]').each((i, elem) => {
        const href = $(elem).attr('href');
        if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
            links.push(href);
        }
    });
    $('script, style').remove();
    const cleanText = $('body').text().replace(/\n\s*\n/g, '\n').trim();
    return { clean_text: cleanText, links: links };
}

async function handler(m, { sock }) {
    try {
        let visitorId = crypto.randomUUID();
        let cookie = "";

        if (m.react) await m.react('⏳');
        await m.reply('🌸 *Elysia* | Sedang membuat email sementara...');

        // Request Generate Email
        let addrRes = await apiRequest(visitorId, cookie, '/api/mail/address', {
            refresh: 'true', expire: '1440', part: 'main'
        });
        
        cookie = addrRes.cookie;
        const emailAddress = addrRes.json?.address;
        if (!emailAddress) throw new Error("Gagal generate email dari server.");

        let txt = `⛩️ *ᴛᴇᴍᴘ-ᴍᴀɪʟ Elysia* ⛩️\n\n`;
        txt += `| Informasi | Keterangan |\n`;
        txt += `| :--- | :--- |\n`;
        txt += `| *Email* | \`${emailAddress}\` |\n`;
        txt += `| *Status* | 🔍 Menunggu pesan masuk... |\n`;
        txt += `| *Dev* | Elysia |\n\n`;
        txt += `_Bot akan memantau kotak masuk selama beberapa saat._`;

        const sentMsg = await sock.sendMessage(m.chat, { text: txt }, { quoted: m });

        let receivedMessages = null;
        for (let i = 1; i <= MAX_RETRIES; i++) {
            await sleep(RETRY_DELAY);
            let inboxRes = await apiRequest(visitorId, cookie, '/api/mail/list', { part: 'main' });
            cookie = inboxRes.cookie;
            const messages = inboxRes.json?.message || inboxRes.json?.messages || [];

            if (Array.isArray(messages) && messages.length > 0) {
                receivedMessages = messages.map(msg => {
                    const parsed = parseEmailContent(msg.content || msg.body || '');
                    return {
                        from: msg.fromName || msg.fromAddress || 'Unknown',
                        subject: msg.subject || 'Tanpa Subjek',
                        preview: msg.preview || '',
                        content: parsed.clean_text || msg.preview || 'Tidak ada isi pesan',
                        links: parsed.links
                    };
                });
                break;
            }
        }

        if (receivedMessages && receivedMessages.length > 0) {
            let resText = `🌸 *ᴘᴇsᴀɴ ᴍᴀsᴜᴋ ᴅɪᴛᴇᴍᴜᴋᴀɴ!* 🌸\n\n`;
            resText += `| Detail | Informasi |\n`;
            resText += `| :--- | :--- |\n`;
            resText += `| *Email* | \`${emailAddress}\` |\n`;
            resText += `| *Total* | ${receivedMessages.length} Pesan |\n\n`;

            for (let idx = 0; idx < receivedMessages.length; idx++) {
                const msg = receivedMessages[idx];
                resText += `📩 *Pesan #${idx + 1}*\n`;
                resText += `• *Dari:* ${msg.from}\n`;
                resText += `• *Subjek:* ${msg.subject}\n`;
                resText += `• *Isi:* ${msg.content.substring(0, 300)}...\n`;
                if (msg.links.length > 0) {
                    resText += `• *Link:* ${msg.links[0]}\n`;
                }
                resText += `\n`;
            }
            resText += `_By Elysia_`;
            await sock.sendMessage(m.chat, { text: resText }, { quoted: sentMsg });
        } else {
            await sock.sendMessage(m.chat, { text: `⛩️ *Elysia*\n\nWaktu habis. Tidak ada pesan yang masuk ke email \`${emailAddress}\`.` }, { quoted: sentMsg });
        }

    } catch (error) {
        console.error("Tempmail Error:", error);
        if (m.react) await m.react('☢');
        await m.reply(`❌ *GAGAL*\n\n> ` + error.message);
    }
}

export { pluginConfig as config, handler };