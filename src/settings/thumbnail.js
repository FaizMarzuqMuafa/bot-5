/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ version: v6 free
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
// Bagian config: thumbnail
// Foto menu, allmenu, sewa, daftar, dan reply otomatis diambil dari folder ./src/media/
export default {
  thumbUrl: {
    ppKosong: "https://cdn.zass.in/Mek743AGot.jpeg",

    // Gambar background sambutan grup (dipakai otomatis di canvas join/leave; bila kosong/gagal akan memakai canvas normal)
    welcome: "https://cdn.zass.in/P0bAQ7HRMv.jpg",
    goodbye: "https://cdn.zass.in/17Ly3jWUph.jpeg",
  },

  // Latar canvas = file jpg lokal (tanpa URL). Ganti saja file jpg-nya dengan nama & ukuran yang sama.
  thumbFile: {
    levelup: "src/assets/thumbs/levelup.jpg",
    boostexp: "src/assets/thumbs/boostexp.jpg",
    leaderboard: "src/assets/thumbs/leaderboard.jpg",
    toplevel: "src/assets/thumbs/toplevel.jpg",
    ranklist: "src/assets/thumbs/ranklist.jpg",
  },

  // Ukuran (px) latar canvas. Gambar jpg apa pun otomatis di-crop "cover" ke ukuran ini,
  // tapi paling bagus kalau file jpg-nya dibuat dengan ukuran persis seperti di bawah.
  thumbSize: {
    levelup: { width: 1200, height: 630 }, // kartu landscape: avatar + angka level
    boostexp: { width: 1200, height: 630 }, // kartu landscape: avatar + EXP didapat
    leaderboard: { width: 1080, height: 1560 }, // portrait: header + 10 baris peringkat uang
    toplevel: { width: 1080, height: 1560 }, // portrait: header + 10 baris peringkat level
    ranklist: { width: 1200, height: 1500 }, // portrait: header + grid 3 x 7 pangkat
  },
};
