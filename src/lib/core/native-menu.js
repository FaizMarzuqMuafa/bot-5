import config from "../../../config.js";
import sharp from "sharp";
import { getJpegThumb } from "./media.js";

export async function sendElysiaNativeMenu(
  sock,
  m,
  {
    buttonId = "pilihan_menu",
    sections = [],
    pickerTitle = "☰ Menu",
    contentText = "",
    footerText = "",
    address = "Elysia Assistant",
    thumbKey = "reply",
    thumbUrl = "",
  } = {}
) {
  const botName = config.bot?.name || "Elysia Assistant";
  const ver = config.bot?.version || "v6 free";
  let thumbnail = null;
  if (thumbUrl && /^https?:\/\//.test(thumbUrl)) {
    try {
      const res = await fetch(thumbUrl);
      const raw = Buffer.from(await res.arrayBuffer());
      thumbnail = await sharp(raw).rotate().resize(300, 300, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    } catch {}
  }
  if (!thumbnail) thumbnail = await getJpegThumb(thumbKey);
  const paramsJson = JSON.stringify({ title: pickerTitle, sections });
  const contextInfo = {
    ...(m.sender ? { mentionedJid: [m.sender] } : {}),
    forwardingScore: 777,
    isForwarded: true,
    forwardedNewsletterMessageInfo: {
      newsletterJid: config.saluran?.id || "120363393471527483@newsletter",
      newsletterName: config.saluran?.name || botName,
      serverMessageId: 127,
    },
  };
  try {
    return await sock.relayMessage(
      m.chat,
      {
        buttonsMessage: {
          buttons: [
            {
              buttonId,
              buttonText: { displayText: "☰ Menu" },
              type: 1,
              nativeFlowInfo: { name: "single_select", paramsJson },
            },
          ],
          locationMessage: {
            name: `${botName} · ${ver}`,
            address,
            ...(thumbnail ? { jpegThumbnail: thumbnail } : {}),
          },
          contentText,
          ...(footerText ? { footerText } : {}),
          contextInfo,
          headerType: 6,
          messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2,
          },
        },
      },
      {}
    );
  } catch (err) {
    console.warn("[NativeMenu] relayMessage gagal, fallback teks:", err?.message || err);
    const rowsText = sections
      .flatMap((s) => [
        s.title ? `*${s.title}*` : "",
        ...(s.rows || []).map((r) => `  • ${r.title}${r.description ? ` — ${r.description}` : ""}`),
      ])
      .filter(Boolean)
      .join("\n");
    const fallback = [contentText, rowsText, footerText].filter(Boolean).join("\n\n");
    return sock.sendMessage(m.chat, { text: fallback }, { quoted: m });
  }
}
