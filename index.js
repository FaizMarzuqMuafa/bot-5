require("dotenv").config();

const fs = require("fs");
const path = require("path");
const { Telegraf, Markup } = require("telegraf");

const token = process.env.BOT_TOKEN;
if (!token) {
  console.error("BOT_TOKEN belum diisi. Jalankan START.bat dan masukkan token BotFather.");
  process.exit(1);
}

const bot = new Telegraf(token);
const DATA_FILE = path.join(__dirname, "data.json");
const MAX_QUEUE = 200;
const USERNAME_RE = /^[A-Za-z0-9._]{1,30}$/;

let database = {};
try {
  if (fs.existsSync(DATA_FILE)) {
    database = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    if (!database || typeof database !== "object" || Array.isArray(database)) database = {};
  }
} catch (error) {
  console.error("data.json tidak dapat dibaca:", error.message);
  console.error("Buat salinan data.json lalu periksa format JSON-nya.");
  process.exit(1);
}

const pendingInput = new Map();

function saveDatabase() {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(database, null, 2), "utf8");
  fs.renameSync(temp, DATA_FILE);
}

function getQueue(userId) {
  const key = String(userId);
  if (!Array.isArray(database[key])) database[key] = [];
  return database[key];
}

function mainKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("➕ Tambah username", "ADD")],
    [Markup.button.callback("📋 Lihat antrean", "LIST")],
    [Markup.button.callback("🧹 Hapus yang selesai", "CLEAR_DONE")],
    [Markup.button.callback("ℹ️ Bantuan & keamanan", "HELP")]
  ]);
}

function cleanUsername(value) {
  return String(value || "").trim().replace(/^@/, "");
}

function parseUsernames(text) {
  return String(text || "")
    .split(/[\s,;]+/)
    .map(cleanUsername)
    .filter(Boolean);
}

function addUsernames(userId, rawText) {
  const queue = getQueue(userId);
  const candidates = parseUsernames(rawText);
  const added = [];
  const duplicates = [];
  const invalid = [];

  for (const username of candidates) {
    if (!USERNAME_RE.test(username)) {
      invalid.push(username.slice(0, 40));
      continue;
    }

    if (queue.some(item => item.username.toLowerCase() === username.toLowerCase())) {
      duplicates.push(username);
      continue;
    }

    if (queue.length >= MAX_QUEUE) break;

    queue.push({
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      username,
      status: "pending",
      addedAt: new Date().toISOString(),
      completedAt: null
    });
    added.push(username);
  }

  saveDatabase();
  return { added, duplicates, invalid, count: queue.length };
}

function statusLabel(item) {
  return item.status === "done" ? "✅ Selesai manual" : "🕒 Belum ditandai";
}

async function showList(ctx, edit = false) {
  const queue = getQueue(ctx.from.id);
  if (queue.length === 0) {
    const message = "📋 Antrean masih kosong.\n\nTekan «Tambah username» untuk memasukkan target.";
    if (edit) {
      try { return await ctx.editMessageText(message, mainKeyboard()); }
      catch { return await ctx.reply(message, mainKeyboard()); }
    }
    return ctx.reply(message, mainKeyboard());
  }

  const pending = queue.filter(x => x.status === "pending").length;
  const done = queue.length - pending;
  const lines = [
    "📋 *ANTREAN INSTAGRAM*",
    `Total: ${queue.length} · Belum ditandai: ${pending} · Selesai: ${done}`,
    "",
    "Pilih tombol pada username untuk membuka profil, menandai selesai secara manual, atau menghapus target."
  ];

  const rows = [];
  for (const item of queue.slice(0, 25)) {
    const label = item.status === "done" ? `✅ @${item.username}` : `🕒 @${item.username}`;
    rows.push([
      Markup.button.url(label, `https://www.instagram.com/${encodeURIComponent(item.username)}/`),
      Markup.button.callback(item.status === "done" ? "↩️ Pending" : "✓ Selesai", `TOGGLE:${item.id}`),
      Markup.button.callback("✖", `DELETE:${item.id}`)
    ]);
  }

  rows.push([Markup.button.callback("⬅️ Menu", "MENU")]);
  const text = lines.join("\n");

  if (edit) {
    try {
      return await ctx.editMessageText(text, {
        parse_mode: "Markdown",
        ...Markup.inlineKeyboard(rows)
      });
    } catch (error) {
      if (!String(error.description || "").includes("message is not modified")) {
        return ctx.reply(text, { parse_mode: "Markdown", ...Markup.inlineKeyboard(rows) });
      }
      return;
    }
  }
  return ctx.reply(text, { parse_mode: "Markdown", ...Markup.inlineKeyboard(rows) });
}

bot.start(async ctx => {
  pendingInput.delete(ctx.from.id);
  const queue = getQueue(ctx.from.id);
  await ctx.reply(
    "📸 *INSTAGRAM FOLLOW MANAGER*\n\n" +
    "Kelola daftar username Instagram dari Telegram.\n\n" +
    "• Tambahkan satu atau banyak username.\n" +
    "• Buka profil dengan tombol.\n" +
    "• Lakukan follow sendiri di Instagram.\n" +
    "• Tandai status selesai atau hapus target.\n\n" +
    `Username tersimpan: *${queue.length}*\n\n` +
    "Bot ini tidak meminta password, session cookie, atau token Instagram dan tidak melakukan follow otomatis.",
    { parse_mode: "Markdown", ...mainKeyboard() }
  );
});

bot.command("menu", ctx => ctx.reply("Pilih menu:", mainKeyboard()));

bot.action("MENU", async ctx => {
  await ctx.answerCbQuery();
  await ctx.reply("Menu utama:", mainKeyboard());
});

bot.action("ADD", async ctx => {
  await ctx.answerCbQuery();
  pendingInput.set(ctx.from.id, "add");
  await ctx.reply(
    "Kirim username Instagram yang ingin dimasukkan.\n\n" +
    "Bisa satu username atau beberapa sekaligus, pisahkan dengan spasi, koma, atau baris baru.\n" +
    "Contoh: `username1` atau `username1, username2`",
    { parse_mode: "Markdown" }
  );
});

bot.action("LIST", async ctx => {
  await ctx.answerCbQuery();
  await showList(ctx);
});

bot.action("HELP", async ctx => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "ℹ️ *BANTUAN & KEAMANAN*\n\n" +
    "1. Tambahkan username melalui menu.\n" +
    "2. Tekan tombol username untuk membuka profil Instagram.\n" +
    "3. Follow secara manual di aplikasi atau situs Instagram.\n" +
    "4. Kembali ke bot dan tekan «Selesai» untuk memperbarui status.\n\n" +
    "🔐 *Keamanan:* jangan kirim cookies, password, kode OTP, atau token login ke bot. Cookie dapat memberi akses ke sesi akun. Bot ini tidak membaca atau menggunakan cookie Instagram.\n\n" +
    "Status «Selesai» adalah catatan manual, bukan verifikasi dari Instagram.",
    { parse_mode: "Markdown", ...mainKeyboard() }
  );
});

bot.action("CLEAR_DONE", async ctx => {
  await ctx.answerCbQuery();
  const queue = getQueue(ctx.from.id);
  const before = queue.length;
  database[String(ctx.from.id)] = queue.filter(item => item.status !== "done");
  saveDatabase();
  const removed = before - database[String(ctx.from.id)].length;
  await ctx.reply(`🧹 ${removed} target selesai dihapus dari antrean.`, mainKeyboard());
});

bot.action(/^TOGGLE:(.+)$/, async ctx => {
  await ctx.answerCbQuery();
  const id = ctx.match[1];
  const queue = getQueue(ctx.from.id);
  const item = queue.find(x => x.id === id);
  if (!item) return ctx.reply("Target tidak ditemukan. Muat ulang antrean.");
  item.status = item.status === "done" ? "pending" : "done";
  item.completedAt = item.status === "done" ? new Date().toISOString() : null;
  saveDatabase();
  await showList(ctx, true);
});

bot.action(/^DELETE:(.+)$/, async ctx => {
  await ctx.answerCbQuery();
  const id = ctx.match[1];
  const queue = getQueue(ctx.from.id);
  const index = queue.findIndex(x => x.id === id);
  if (index < 0) return ctx.reply("Target tidak ditemukan.");
  const [removed] = queue.splice(index, 1);
  saveDatabase();
  await ctx.reply(`Target @${removed.username} dihapus.`, mainKeyboard());
});

bot.on("text", async ctx => {
  const mode = pendingInput.get(ctx.from.id);
  if (mode !== "add") return;
  pendingInput.delete(ctx.from.id);

  const result = addUsernames(ctx.from.id, ctx.message.text);
  const parts = [];
  if (result.added.length) parts.push("✅ Ditambahkan: " + result.added.map(x => "@" + x).join(", "));
  if (result.duplicates.length) parts.push("↪️ Duplikat dilewati: " + result.duplicates.map(x => "@" + x).join(", "));
  if (result.invalid.length) parts.push("⚠️ Format tidak valid: " + result.invalid.join(", "));
  if (!result.added.length && !result.duplicates.length && !result.invalid.length) {
    parts.push("Tidak ada username yang terbaca. Coba kirim username lagi.");
  }
  if (result.count >= MAX_QUEUE) parts.push(`Batas antrean ${MAX_QUEUE} username tercapai.`);

  await ctx.reply(parts.join("\n") + `\n\nTotal antrean: ${result.count}`, mainKeyboard());
});

bot.catch((error, ctx) => {
  console.error("Bot error:", error);
  if (ctx) ctx.reply("Terjadi kesalahan. Coba kembali dengan /menu.").catch(() => {});
});

bot.launch()
  .then(() => console.log("Instagram Follow Manager aktif."))
  .catch(error => {
    console.error("Gagal menjalankan bot:", error.message || error);
    console.error("Periksa token BOT_TOKEN di file .env. Jika token pernah dibagikan, revoke di BotFather dan gunakan token baru.");
    process.exit(1);
  });

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
