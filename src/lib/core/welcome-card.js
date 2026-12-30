import { fetchThumb } from "./media.js";
import fs from "fs";
import axios from "axios";

let _canvas = null;
async function _getCanvas() {
  if (!_canvas) _canvas = await import("@napi-rs/canvas");
  return _canvas;
}

const DEFAULT_AVATAR = "https://i.imgur.com/TuItj4L.png";

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function sanitizeCanvasText(str, fallback = "") {
  const cleaned = String(str ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

function drawHexagonPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const xPos = x + r * Math.cos(angle);
    const yPos = y + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(xPos, yPos);
    else ctx.lineTo(xPos, yPos);
  }
  ctx.closePath();
}

async function loadAvatarSafe(avatarUrl) {
  const { loadImage } = await _getCanvas();
  const blankProfile = async () => {
    const buf = await fetchThumb("ppKosong", false);
    if (buf && buf.length > 200) return loadImage(buf);
    return loadImage(DEFAULT_AVATAR);
  };
  try {
    if (!avatarUrl) return await blankProfile();
    if (typeof avatarUrl === "string" && /^https?:\/\//i.test(avatarUrl)) {
      const response = await axios.get(avatarUrl, {
        responseType: "arraybuffer",
        timeout: 10000,
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      return await loadImage(Buffer.from(response.data));
    }
    if (typeof avatarUrl === "string" && fs.existsSync(avatarUrl)) {
      return await loadImage(fs.readFileSync(avatarUrl));
    }
    if (Buffer.isBuffer(avatarUrl) && avatarUrl.length > 200) {
      return await loadImage(avatarUrl);
    }
    return await blankProfile();
  } catch {
    try {
      return await blankProfile();
    } catch {
      return null;
    }
  }
}

async function loadBackgroundSafe(thumbKey) {
  try {
    const buf = await fetchThumb(thumbKey, false);
    if (!buf || buf.length < 500) return null;
    const { loadImage } = await _getCanvas();
    return await loadImage(buf);
  } catch {
    return null;
  }
}

function drawCoverImage(ctx, img, width, height) {
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = width / Math.max(1, height);
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
}

async function drawCardBackground(ctx, width, height, { thumbKey, isGoodbye = false, style = "hex" }) {
  const bgImg = await loadBackgroundSafe(thumbKey);
  if (bgImg) {
    drawCoverImage(ctx, bgImg, width, height);
    // Overlay gelap transparan agar foto background tetap terlihat jelas dan teks tetap terbaca tajam
    const overlay = ctx.createLinearGradient(0, 0, width, height);
    if (isGoodbye) {
      overlay.addColorStop(0, "rgba(20, 4, 8, 0.72)");
      overlay.addColorStop(0.55, "rgba(42, 8, 14, 0.58)");
      overlay.addColorStop(1, "rgba(18, 4, 8, 0.76)");
    } else {
      overlay.addColorStop(0, "rgba(10, 8, 26, 0.72)");
      overlay.addColorStop(0.55, "rgba(22, 16, 48, 0.56)");
      overlay.addColorStop(1, "rgba(12, 8, 28, 0.76)");
    }
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, width, height);
    return true;
  }

  // Fallback normal jika thumbnail welcome/goodbye tidak tersedia
  if (isGoodbye) {
    if (style === "v4") {
      const bgGradient = ctx.createLinearGradient(0, 0, width, height);
      bgGradient.addColorStop(0, "#1a0b0b");
      bgGradient.addColorStop(0.5, "#4a0e0e");
      bgGradient.addColorStop(1, "#240b0b");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
      ctx.beginPath();
      ctx.arc(width, 0, 300, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, height, 200, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#0f0505";
      ctx.fillRect(0, 0, width, height);
      const bgGlow = ctx.createRadialGradient(width, 0, 0, width, 0, 600);
      bgGlow.addColorStop(0, "rgba(180, 0, 0, 0.4)");
      bgGlow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(255, 50, 50, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = 0; y <= height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }
    }
  } else {
    if (style === "v4") {
      const bgGradient = ctx.createLinearGradient(0, 0, width, height);
      bgGradient.addColorStop(0, "#0f0c29");
      bgGradient.addColorStop(0.5, "#302b63");
      bgGradient.addColorStop(1, "#24243e");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
      ctx.beginPath();
      ctx.arc(width, 0, 300, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, height, 200, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#0f0c29";
      ctx.fillRect(0, 0, width, height);
      const bgGlow = ctx.createRadialGradient(width, height, 0, width, height, 600);
      bgGlow.addColorStop(0, "rgba(48, 43, 99, 0.6)");
      bgGlow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = 0; y <= height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }
    }
  }
  return false;
}

function fitText(ctx, text, maxWidth) {
  const s = String(text || "");
  if (ctx.measureText(s).width <= maxWidth) return s;
  let out = s;
  while (out.length > 2 && ctx.measureText(out + "...").width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + "...";
}

async function createWideDiscordCard(username, avatarUrl, groupName, memberCount) {
  const { createCanvas } = await _getCanvas();
  const width = 1024;
  const height = 450;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const hasBg = await drawCardBackground(ctx, width, height, {
    thumbKey: "welcome",
    isGoodbye: false,
    style: "hex",
  });

  // Panel kaca tipis agar teks tajam di atas background foto maupun gradien
  const cardX = 50, cardY = 50, cardW = width - 100, cardH = height - 100;
  ctx.fillStyle = hasBg ? "rgba(10, 8, 24, 0.48)" : "rgba(255, 255, 255, 0.03)";
  ctx.strokeStyle = hasBg ? "rgba(255, 160, 210, 0.35)" : "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 30);
  ctx.fill();
  ctx.stroke();

  const accent = hasBg ? "#ff85c0" : "#00d2ff";
  const avatarSize = 180;
  const centerX = 200;
  const centerY = height / 2;

  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 35;
  ctx.beginPath();
  ctx.arc(centerX, centerY, avatarSize / 2 - 10, 0, Math.PI * 2);
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawHexagonPath(ctx, centerX, centerY, avatarSize / 2);
  ctx.clip();
  try {
    const avatar = await loadAvatarSafe(avatarUrl);
    if (avatar) {
      ctx.drawImage(avatar, centerX - avatarSize / 2, centerY - avatarSize / 2, avatarSize, avatarSize);
    }
  } catch {
    ctx.fillStyle = "#333";
    ctx.fillRect(centerX - avatarSize / 2, centerY - avatarSize / 2, avatarSize, avatarSize);
  }
  ctx.restore();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  drawHexagonPath(ctx, centerX, centerY, avatarSize / 2 + 5);
  ctx.stroke();

  const textX = 340;
  const maxTextW = width - textX - 80;
  ctx.fillStyle = hasBg ? "rgba(255, 133, 192, 0.22)" : "rgba(0, 210, 255, 0.15)";
  ctx.beginPath();
  ctx.roundRect(textX, 118, 175, 36, 18);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = "bold 18px Arial";
  ctx.fillText("● NEW MEMBER", textX + 16, 142);

  const cleanName = sanitizeCanvasText(username, "Member");
  ctx.font = "900 54px Arial";
  const shownName = fitText(ctx, cleanName, maxTextW);
  const nameWidth = Math.max(100, ctx.measureText(shownName).width);
  const gradient = ctx.createLinearGradient(textX, 0, textX + nameWidth, 0);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(1, hasBg ? "#ffd6ea" : "#92effd");
  ctx.fillStyle = gradient;
  ctx.fillText(shownName, textX, 220);

  const cleanGroup = sanitizeCanvasText(groupName, "Grup");
  ctx.fillStyle = "#e2e2e8";
  ctx.font = "24px Arial";
  ctx.fillText(fitText(ctx, `Bergabung ke: ${cleanGroup}`, maxTextW), textX, 266);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 21px Arial";
  ctx.fillText(`MEMBERS: #${memberCount}`, textX, 322);

  ctx.beginPath();
  ctx.moveTo(width - 250, 350);
  ctx.lineTo(width - 75, 350);
  ctx.lineTo(width - 75, 340);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas.toBuffer("image/png");
}

async function createGoodbyeCard(username, avatarUrl, groupName, memberCount) {
  const { createCanvas } = await _getCanvas();
  const width = 1024;
  const height = 450;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const hasBg = await drawCardBackground(ctx, width, height, {
    thumbKey: "goodbye",
    isGoodbye: true,
    style: "hex",
  });

  const cardX = 50, cardY = 50, cardW = width - 100, cardH = height - 100;
  ctx.fillStyle = hasBg ? "rgba(24, 6, 10, 0.50)" : "rgba(50, 0, 0, 0.3)";
  ctx.strokeStyle = hasBg ? "rgba(255, 90, 110, 0.38)" : "rgba(255, 0, 0, 0.3)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 30);
  ctx.fill();
  ctx.stroke();

  const avatarSize = 180;
  const centerX = 200;
  const centerY = height / 2;

  ctx.save();
  ctx.shadowColor = "#ff3355";
  ctx.shadowBlur = 40;
  drawHexagonPath(ctx, centerX, centerY, avatarSize / 2 - 5);
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawHexagonPath(ctx, centerX, centerY, avatarSize / 2);
  ctx.clip();
  try {
    const avatar = await loadAvatarSafe(avatarUrl);
    if (avatar) {
      ctx.drawImage(avatar, centerX - avatarSize / 2, centerY - avatarSize / 2, avatarSize, avatarSize);
    }
  } catch {
    ctx.fillStyle = "#300";
    ctx.fillRect(centerX - avatarSize / 2, centerY - avatarSize / 2, avatarSize, avatarSize);
  }
  ctx.restore();

  ctx.strokeStyle = "#ff3355";
  ctx.lineWidth = 5;
  drawHexagonPath(ctx, centerX, centerY, avatarSize / 2 + 5);
  ctx.stroke();

  const textX = 340;
  const maxTextW = width - textX - 80;
  ctx.fillStyle = "rgba(255, 40, 70, 0.20)";
  ctx.beginPath();
  ctx.roundRect(textX, 118, 175, 36, 18);
  ctx.fill();
  ctx.fillStyle = "#ff5c77";
  ctx.font = "bold 18px Arial";
  ctx.fillText("● GOODBYE", textX + 24, 142);

  const cleanName = sanitizeCanvasText(username, "Member");
  ctx.font = "900 54px Arial";
  const shownName = fitText(ctx, cleanName, maxTextW);
  const nameWidth = Math.max(100, ctx.measureText(shownName).width);
  const gradient = ctx.createLinearGradient(textX, 0, textX + nameWidth, 0);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(1, "#ff8da1");
  ctx.fillStyle = gradient;
  ctx.fillText(shownName, textX, 220);

  const cleanGroup = sanitizeCanvasText(groupName, "Grup");
  ctx.fillStyle = "#ebd2d6";
  ctx.font = "24px Arial";
  ctx.fillText(fitText(ctx, `Meninggalkan: ${cleanGroup}`, maxTextW), textX, 266);

  ctx.fillStyle = "#ffd6dc";
  ctx.font = "bold 21px Arial";
  ctx.fillText(`REMAINING: #${memberCount}`, textX, 322);

  ctx.beginPath();
  ctx.moveTo(width - 250, 350);
  ctx.lineTo(width - 75, 350);
  ctx.lineTo(width - 75, 340);
  ctx.strokeStyle = "rgba(255, 80, 100, 0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas.toBuffer("image/png");
}

async function createWelcomeCardV4(username, avatarUrl, groupName, memberCount) {
  const { createCanvas } = await _getCanvas();
  const width = 1024;
  const height = 450;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const hasBg = await drawCardBackground(ctx, width, height, {
    thumbKey: "welcome",
    isGoodbye: false,
    style: "v4",
  });

  ctx.save();
  const cardX = 50, cardY = 50, cardW = width - 100, cardH = height - 100;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fillStyle = hasBg ? "rgba(10, 8, 24, 0.48)" : "rgba(255, 255, 255, 0.05)";
  ctx.fill();
  ctx.strokeStyle = hasBg ? "rgba(255, 160, 210, 0.35)" : "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const accent = hasBg ? "#ff85c0" : "#00d2ff";
  const avatarSize = 180;
  const avatarX = 165;
  const avatarY = height / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  try {
    const avatar = await loadAvatarSafe(avatarUrl);
    if (avatar) ctx.drawImage(avatar, avatarX - avatarSize / 2, avatarY - avatarSize / 2, avatarSize, avatarSize);
  } catch {
    ctx.fillStyle = "#ccc";
    ctx.fillRect(avatarX - avatarSize / 2, avatarY - avatarSize / 2, avatarSize, avatarSize);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarSize / 2, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  const textStart = 300;
  const maxTextW = width - textStart - 80;
  ctx.font = "bold 30px Arial";
  ctx.fillStyle = accent;
  ctx.fillText("WELCOME", textStart, 160);
  ctx.font = "bold 56px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(fitText(ctx, sanitizeCanvasText(username, "Member"), maxTextW), textStart, 230);
  ctx.font = "28px Arial";
  ctx.fillStyle = "#e0e0e6";
  ctx.fillText(fitText(ctx, "to " + sanitizeCanvasText(groupName, "Grup"), maxTextW), textStart, 280);

  const tagY = 318;
  const tagText = `Member #${memberCount}`;
  ctx.font = "bold 24px Arial";
  const tagWidth = ctx.measureText(tagText).width + 40;
  drawRoundedRect(ctx, textStart, tagY, tagWidth, 40, 20);
  ctx.fillStyle = hasBg ? "rgba(255, 133, 192, 0.22)" : "rgba(0, 210, 255, 0.15)";
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillText(tagText, textStart + 20, tagY + 28);

  return canvas.toBuffer("image/png");
}

async function createGoodbyeCardV4(username, avatarUrl, groupName, memberCount) {
  const { createCanvas } = await _getCanvas();
  const width = 1024;
  const height = 450;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const hasBg = await drawCardBackground(ctx, width, height, {
    thumbKey: "goodbye",
    isGoodbye: true,
    style: "v4",
  });

  ctx.save();
  const cardX = 50, cardY = 50, cardW = width - 100, cardH = height - 100;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fillStyle = hasBg ? "rgba(24, 6, 10, 0.50)" : "rgba(255, 255, 255, 0.05)";
  ctx.fill();
  ctx.strokeStyle = hasBg ? "rgba(255, 90, 110, 0.38)" : "rgba(255, 50, 50, 0.1)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const avatarSize = 180;
  const avatarX = 165;
  const avatarY = height / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  try {
    const avatar = await loadAvatarSafe(avatarUrl);
    if (avatar) ctx.drawImage(avatar, avatarX - avatarSize / 2, avatarY - avatarSize / 2, avatarSize, avatarSize);
  } catch {
    ctx.fillStyle = "#ccc";
    ctx.fillRect(avatarX - avatarSize / 2, avatarY - avatarSize / 2, avatarSize, avatarSize);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarSize / 2, 0, Math.PI * 2);
  ctx.strokeStyle = "#ff3355";
  ctx.lineWidth = 5;
  ctx.stroke();

  const textStart = 300;
  const maxTextW = width - textStart - 80;
  ctx.font = "bold 30px Arial";
  ctx.fillStyle = "#ff4d6d";
  ctx.fillText("GOODBYE", textStart, 160);
  ctx.font = "bold 56px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(fitText(ctx, sanitizeCanvasText(username, "Member"), maxTextW), textStart, 230);
  ctx.font = "28px Arial";
  ctx.fillStyle = "#ebd2d6";
  ctx.fillText(fitText(ctx, "from " + sanitizeCanvasText(groupName, "Grup"), maxTextW), textStart, 280);

  const tagY = 318;
  const tagText = `Remaining #${memberCount}`;
  ctx.font = "bold 24px Arial";
  const tagWidth = ctx.measureText(tagText).width + 40;
  drawRoundedRect(ctx, textStart, tagY, tagWidth, 40, 20);
  ctx.fillStyle = "rgba(255, 50, 75, 0.20)";
  ctx.fill();
  ctx.strokeStyle = "#ff4d6d";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#ff4d6d";
  ctx.fillText(tagText, textStart + 20, tagY + 28);

  return canvas.toBuffer("image/png");
}

export {
  createWideDiscordCard,
  createGoodbyeCard,
  createWelcomeCardV4,
  createGoodbyeCardV4,
};
