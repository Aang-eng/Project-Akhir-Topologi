/* ============================================================
   BaliStay — BAGIAN PERHITUNGAN / ALGORITMA
   Fokus: jarak Euclidean, filter, skor, dan pengurutan.
   Jarak Euclid BERBOBOT (bobot dipilih pengguna), hanya 4 dimensi: harga, rating, jumlah ulasan, dan bintang hotel.
   ============================================================

   PENJELASAN SINGKAT FILE INI
   Inilah file yang menerapkan METRIK EUCLID. Urutan langkahnya:

     LANGKAH 1  ★ wdist      : rumus jarak Euclid berbobot
     LANGKAH 2  ★ simTerms   : selisih tiap dimensi, mode "Cari Hotel Serupa"
     LANGKAH 3  ★ needTerms  : selisih tiap dimensi, mode "Cari Sesuai Kebutuhan"
     LANGKAH 4    pass       : filter (buang hotel yang tidak memenuhi syarat)
     LANGKAH 5  ★ run        : proses utama -> filter, hitung jarak, skor
     LANGKAH 6    SORTS      : cara mengurutkan hasil

   Semua nilai yang masuk ke sini SUDAH dinormalisasi ke 0–1
   (fungsi nP, nR, nV, nS di js/data.js, LANGKAH 5).
   Bagian yang berhubungan dengan METRIK EUCLID ditandai ★
   ============================================================ */


/* ============================================================
   ★★★ LANGKAH 1 — RUMUS JARAK EUCLID BERBOBOT ★★★
   ============================================================
   Jarak Euclid biasa (n dimensi):
        d(x, y) = √( (x₁−y₁)² + (x₂−y₂)² + … + (xₙ−yₙ)² )

   Versi berbobot yang dipakai BaliStay:
        d = √( Σ wᵢ·tᵢ² / Σ wᵢ )

     tᵢ  = selisih pada dimensi ke-i (xᵢ − yᵢ), sudah 0–1
     wᵢ  = bobot dimensi ke-i (1–5), dipilih pengguna
     Σ wᵢ = jumlah semua bobot; dibagi ini supaya d tetap 0–1

   Isi variabel di dalam fungsi:
     t   = daftar suku, contoh [['price', 0.12], ['rating', -0.05], ...]
     k   = nama dimensi ('price', 'rating', 'rev', 'star')
     v   = selisih tᵢ pada dimensi itu
     w   = bobot dimensi itu, diambil dari S.w
     sw  = Σ wᵢ            (jumlah bobot)
     s   = Σ wᵢ · tᵢ²      (jumlah bobot × selisih kuadrat)

   Langkah di dalam fungsi:
     1. untuk setiap dimensi: tambahkan w ke sw,
        tambahkan w × v × v (selisih DIKUADRATKAN) ke s
     2. hasil = akar dari (s ÷ sw)
   ============================================================ */

/* ---------- Euclid berbobot: d = √( Σ wᵢ·tᵢ² / Σ wᵢ ) ----------
   Hanya 4 dimensi bernilai angka: harga, rating, jumlah ulasan, bintang (semua sudah 0–1).
   Tiap suku t = [kunci, selisih]; bobot w = S.w[kunci] (1–5). */
function wdist(t) {
  let sw = 0, s = 0;                 // sw = Σ wᵢ ,  s = Σ wᵢ·tᵢ²
  t.forEach(([k, v]) => {
    const w = S.w[k];                // bobot dimensi ini
    sw += w;                         // jumlahkan bobot
    s += w * v * v;                  // bobot × selisih²
  });
  return Math.sqrt(s / sw);          // √( Σ wᵢ·tᵢ² / Σ wᵢ )  -> jarak Euclid
}


/* ------------------------------------------------------------
   ★ LANGKAH 2 — Selisih tiap dimensi, mode "CARI HOTEL SERUPA"
   ------------------------------------------------------------
   Membandingkan dua hotel: a (hotel yang dinilai) dan
   b (hotel acuan). Keempat dimensi selalu dihitung:
        selisih = nilai a (sudah 0–1) − nilai b (sudah 0–1)
   Hasilnya diberikan ke wdist() -> jarak Euclid antara a dan b.
   ------------------------------------------------------------ */

/* Mode serupa: selisih hotel a terhadap hotel acuan b */
function simTerms(a, b) {
  return [
    ['price', nP(a.price) - nP(b.price)],         // selisih harga
    ['rating', nR(a.rating) - nR(b.rating)],      // selisih rating
    ['rev', nV(a.rev) - nV(b.rev)],               // selisih jumlah ulasan
    ['star', nS(a.star) - nS(b.star)]             // selisih bintang
  ];
}


/* ------------------------------------------------------------
   ★ LANGKAH 3 — Selisih tiap dimensi, mode "CARI SESUAI KEBUTUHAN"
   ------------------------------------------------------------
   Di sini hotel h dibandingkan dengan HOTEL IDEAL menurut
   kriteria pengguna (c), bukan dengan hotel lain:
     Harga   : ideal = paling murah di dalam rentang anggaran
     Rating  : ideal = setinggi mungkin (5,0  -> nilai 1)
     Ulasan  : ideal = sebanyak mungkin (terbanyak di data -> nilai 1)
     Bintang : ideal = bintang tertinggi yang dicentang
   Selisih 0 = tepat ideal, 1 = paling jauh dari ideal.
   Hanya kriteria yang DICENTANG (on) yang dihitung.
   Hasilnya diberikan ke wdist() -> jarak hotel ke titik ideal.
   ------------------------------------------------------------ */

/* Mode kebutuhan: selisih hotel h terhadap nilai ideal tiap kriteria yang dicentang (0 = ideal, 1 = terjauh) */
function needTerms(h, c) {
  const t = [];

  // Harga: a = batas bawah anggaran, b = batas atas anggaran (keduanya sudah dinormalisasi).
  // Posisi harga hotel di antara a dan b diubah ke 0–1.
  if (c.price.on) {
    const a = nP(Math.max(c.price.min, P_MIN)), b = nP(c.price.max < MAXP ? c.price.max : P_MAX);
    t.push(['price', b > a ? cl((nP(h.price) - a) / (b - a)) : 0]);   // termurah dalam rentang = ideal
  }

  // Rating: jarak ke rating sempurna (nilai normalisasi 1)
  if (c.rating.on)
    t.push(['rating', 1 - nR(h.rating)]);                              // rating tertinggi = ideal

  // Jumlah ulasan: jarak ke ulasan terbanyak (nilai normalisasi 1)
  if (c.rev.on)
    t.push(['rev', 1 - nV(h.rev)]);                                    // ulasan terbanyak = ideal

  // Bintang: mx = bintang tertinggi yang dipilih, mn = terendah yang dipilih
  if (c.star.on && c.star.set.length) {
    const mx = Math.max(...c.star.set), mn = Math.min(...c.star.set);
    t.push(['star', mx > mn ? cl((mx - h.star) / (mx - mn)) : 0]);    // bintang tertinggi pilihan = ideal
  }

  // Kalau tidak ada kriteria angka yang dicentang: pakai rating & ulasan saja
  return t.length ? t : [['rating', 1 - nR(h.rating)], ['rev', 1 - nV(h.rev)]];   // tanpa kriteria: rating & ulasan
}


/* ------------------------------------------------------------
   LANGKAH 4 — FILTER
   ------------------------------------------------------------
   Hotel yang tidak memenuhi syarat dibuang SEBELUM jaraknya
   dihitung. Hasil: 1 = lolos, 0 = dibuang.
   Fasilitas, jenis, dan lokasi hanya menjadi filter karena
   bukan nilai angka, jadi tidak masuk rumus Euclid.
   ------------------------------------------------------------ */
function pass(h, c) {
  // harga di luar rentang (ujung kanan slider = tanpa batas atas)
  if (c.price.on && (h.price < c.price.min || (c.price.max < MAXP && h.price > c.price.max)))
    return 0;

  // rating di bawah rating minimal
  if (c.rating.on && h.rating < c.rating.v)
    return 0;

  // jumlah ulasan di bawah minimal
  if (c.rev.on && h.rev < c.rev.v)
    return 0;

  // bintang tidak termasuk yang dipilih
  if (c.star.on && c.star.set.length && !c.star.set.includes(h.star))
    return 0;

  // jenis penginapan tidak termasuk yang dipilih
  if (c.cat.on && c.cat.set.length && !c.cat.set.includes(h.cat))
    return 0;

  // ak = ada kecamatan dipilih, kk = ada kabupaten dipilih
  const ak = c.area.on && c.area.set.length, kk = c.kab.on && c.kab.set.length;
  if ((ak || kk) && !((ak && c.area.set.includes(h.kec)) || (kk && c.kab.set.includes(h.kab))))
    return 0;   // lokasi: cocok dengan kabupaten ATAU kecamatan yang dipilih

  return 1;
}


/* ============================================================
   ★ LANGKAH 5 — PROSES UTAMA (dipanggil setiap kali tombol Cari ditekan)
   ============================================================
     5a. Saring hotel dengan pass()
     5b. Untuk tiap hotel hitung jarak Euclid h.d:
           - mode serupa    : wdist(simTerms(hotel, acuan))
           - mode kebutuhan : wdist(needTerms(hotel, kriteria))
     5c. Catat alasan singkat (why), misalnya "Harga mirip"
     5d. Ubah jarak menjadi skor kecocokan 0–100 %

   Variabel:
     c    = kriteria pengguna       ref = hotel acuan (mode serupa), null jika mode kebutuhan
     res  = hasil yang lolos filter why = daftar alasan
     dm   = jarak terbesar di hasil (minimal 0,25)
   ============================================================ */
function run() {
  const c = S.c, ref = S.mode === 'similar' ? H[S.sim] : null;

  // 5a. Filter (hotel acuan sendiri tidak ikut ditampilkan)
  const res = H.filter(h => pass(h, c) && (!ref || h.id !== ref.id));

  res.forEach(h => {
    const why = [];
    if (ref) {
      // 5b. ★ JARAK EUCLID antara hotel h dan hotel acuan
      h.d = wdist(simTerms(h, ref));

      // 5c. Alasan kemiripan
      if (h.cat === ref.cat)
        why.push('Jenis sama: ' + h.cat);
      if (h.star === ref.star)
        why.push('Bintang sama');
      if (Math.abs(h.price - ref.price) / ref.price < .25)
        why.push('Harga mirip');
      if (h.kec === ref.kec)
        why.push('Satu daerah: ' + h.kec);
      else if (Math.hypot(h.x - ref.x, h.y - ref.y) < 5)   // ★ jarak Euclid 2 dimensi di peta: √(Δx² + Δy²) < 5 km
        why.push('Lokasi berdekatan');
      if (Math.abs(h.rating - ref.rating) <= .2)
        why.push('Rating setara');
    } else {
      // 5c. Alasan kesesuaian dengan kriteria
      if (c.price.on)
        why.push('Harga dalam rentang (makin murah makin diutamakan)');
      if (c.rating.on)
        why.push('Rating ' + rt(h.rating) + ' (min ' + rt(c.rating.v) + ')');
      if (c.rev.on)
        why.push(nf(h.rev) + ' ulasan');
      if (c.star.on && c.star.set.length)
        why.push('Bintang ' + h.star);
      if (c.area.on && c.area.set.length)
        why.push('Di daerah pilihan: ' + h.kec);
      if (c.cat.on && c.cat.set.length)
        why.push('Jenis: ' + h.cat);
      if (!(c.price.on || c.rating.on || c.rev.on || (c.star.on && c.star.set.length)) && h.rating >= 4.5)
        why.push('Rating pengunjung tinggi');

      // 5b. ★ JARAK EUCLID antara hotel h dan hotel ideal
      h.d = wdist(needTerms(h, c));
    }
    h.why = why;
  });

  // 5d. Skor relatif: skor = (1 − d ÷ dm) × 100
  //     d = 0 -> 100 %, d = jarak terjauh -> 0 %
  /* skor relatif: 100 = jarak 0, 0 = sejauh hasil terjauh (minimal skala 0,25) */
  const dm = Math.max(.25, ...res.map(h => h.d));
  res.forEach(h => h.score = Math.max(0, Math.round((1 - h.d / dm) * 100)));
  return res;
}


/* ------------------------------------------------------------
   LANGKAH 6 — Cara mengurutkan hasil (menu "Urutkan")
   ------------------------------------------------------------ */
const SORTS = {
  rel: (a, b) => a.d - b.d,                              // Paling Relevan = jarak Euclid terkecil di atas
  pa: (a, b) => a.price - b.price,                       // harga termurah
  pd: (a, b) => b.price - a.price,                       // harga termahal
  rt: (a, b) => b.rating - a.rating || b.rev - a.rev,    // rating tertinggi
  rv: (a, b) => b.rev - a.rev                            // ulasan terbanyak
};

/* format angka 2 desimal dengan koma, contoh 0.25 -> "0,25" */
const es = v => v.toFixed(2).replace('.', ',');
