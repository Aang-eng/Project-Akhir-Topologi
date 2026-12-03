/* ============================================================
   BaliStay — DATA & PERSIAPAN
   Dataset penginapan, konstanta, helper, normalisasi, dan state.
   ============================================================

   PENJELASAN SINGKAT FILE INI
   File ini dijalankan setelah js/muat-data.js selesai membaca data.
   Tugasnya menyiapkan data supaya siap dihitung jaraknya di
   js/perhitungan.js. Urutan langkahnya:

     LANGKAH 1  Ambil data aktif (D) dan daftar fasilitas
     LANGKAH 2  Fungsi bantu tampilan ($, esc, rp, rt, nf)
     LANGKAH 3  Ubah tiap baris data menjadi objek hotel (H)
     LANGKAH 4  Batas slider, batas peta, fungsi cl
     LANGKAH 5  ★ NORMALISASI MIN–MAKS (persiapan jarak Euclid)
     LANGKAH 6  Bobot bawaan, langkah slider, daftar kawasan & jenis
     LANGKAH 7  Kriteria bawaan, state (S), dan favorit

   Bagian yang berhubungan dengan METRIK EUCLID ditandai ★
   ============================================================ */


/* ------------------------------------------------------------
   LANGKAH 1 — Ambil data aktif
   ------------------------------------------------------------
   D = daftar semua baris hotel. Isinya disiapkan oleh
   js/muat-data.js: dari file di folder data/ kalau ada,
   kalau tidak dari data bawaan (js/data-bawaan.js).
   Format satu baris:
     [nama, harga, rating, ulasan, kecamatan, kabupaten,
      jenis, bintang, lat, lng, bitmask fasilitas]
   ------------------------------------------------------------ */

/* Data aktif ditentukan oleh js/muat-data.js (file di folder data/ > data bawaan) */
const D = window.D_AKTIF;

/* Daftar 12 fasilitas. Urutannya = urutan bit di "bitmask fasilitas"
   (bit ke-0 = Kolam renang, bit ke-1 = WiFi, dan seterusnya). */
const FAC = ['Kolam renang', 'WiFi', 'AC', 'Spa', 'Sarapan', 'Parkir', 'Antar jemput bandara',
  'Restoran', 'Pusat kebugaran', 'Fasilitas anak', 'Resepsionis 24 jam', 'Bar/lounge'];

/* OUT = titik-titik garis pantai Pulau Bali [bujur, lintang], dipakai untuk menggambar peta */
const OUT = [[114.43, -8.17], [114.6, -8.15], [114.9, -8.1], [115.2, -8.1], [115.5, -8.1],
  [115.7, -8.15], [115.67, -8.33], [115.57, -8.5], [115.45, -8.56], [115.28, -8.68],
  [115.22, -8.75], [115.23, -8.81], [115.09, -8.86], [115.13, -8.78], [115.16, -8.72],
  [115.13, -8.65], [115.09, -8.61], [114.8, -8.4], [114.55, -8.33]];

/* Batas slider; diperbarui dari data di bawah (harga dibulatkan ke juta, ulasan ke ratusan) */
let MAXP = 50000000, MAXV = 10000;


/* ------------------------------------------------------------
   LANGKAH 2 — Fungsi bantu tampilan
   ------------------------------------------------------------ */

const $ = s => document.querySelector(s),            // ambil elemen HTML, contoh $('#list')
  esc = s => String(s).replace(/[&<>"]/g,            // amankan teks sebelum dimasukkan ke HTML
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID'),   // 350000 -> "Rp350.000"
  rt = n => n.toFixed(1).replace('.', ','),                    // 4.5    -> "4,5"
  nf = n => n.toLocaleString('id-ID');                         // 1268   -> "1.268"

/* K = ubah lintang (la) & bujur (lo) menjadi posisi dalam km untuk peta.
   1 derajat kira-kira 110 km. */
const K = (la, lo) => [(lo - 115.1) * 110.1, la * 110.57];


/* ------------------------------------------------------------
   LANGKAH 3 — Ubah tiap baris data menjadi objek hotel
   ------------------------------------------------------------
   H = daftar semua hotel. Satu hotel berbentuk:
     id      nomor urut
     name    nama penginapan
     price   harga per malam (Rp)
     rating  rating pengunjung (0,1 – 5,0)
     rev     jumlah ulasan
     kec     kecamatan / kawasan
     kab     kabupaten
     cat     jenis (Hotel, Villa, Resort, ...)
     star    bintang hotel (1 – 5)
     lat,lng koordinat
     fac     bitmask fasilitas
     x, y    posisi di peta (km), dari fungsi K
   ------------------------------------------------------------ */
const H = D.map((r, i) => {
  const h = {
    id: i, name: r[0], price: r[1], rating: r[2], rev: r[3], kec: r[4], kab: r[5],
    cat: r[6], star: r[7], lat: r[8], lng: r[9], fac: r[10]
  };
  [h.x, h.y] = K(h.lat, h.lng);
  return h;
});


/* ------------------------------------------------------------
   LANGKAH 4 — Batas slider, batas peta, fungsi cl
   ------------------------------------------------------------ */

/* mm = ambil [nilai terkecil, nilai terbesar] dari sebuah daftar angka */
const mm = a => [Math.min(...a), Math.max(...a)];

/* Batas kanan slider mengikuti data:
   harga termahal dibulatkan ke atas per Rp1 juta, ulasan terbanyak per 100 */
MAXP = Math.ceil(Math.max(...H.map(h => h.price)) / 1e6) * 1e6;
MAXV = Math.ceil(Math.max(...H.map(h => h.rev)) / 100) * 100;   // batas slider mengikuti data

/* Batas wilayah peta (posisi x dan y terkecil–terbesar) */
const [XL, XH] = mm(H.map(h => h.x)),
  [YL, YH] = mm(H.map(h => h.y));

/* cl = jepit nilai supaya tetap di antara 0 dan 1 (< 0 jadi 0, > 1 jadi 1) */
const cl = x => Math.min(1, Math.max(0, x));


/* ============================================================
   ★ LANGKAH 5 — NORMALISASI MIN–MAKS (persiapan JARAK EUCLID)
   ============================================================
   Rumus:  x′ = (x − min) / (max − min)        hasil 0 – 1

   Kenapa perlu?
   Jarak Euclid menjumlahkan selisih tiap dimensi. Satuan keempat
   dimensi berbeda jauh: harga ratusan ribu rupiah, rating cuma
   0–5. Tanpa disamakan, selisih harga akan menenggelamkan
   selisih rating. Setelah dinormalisasi semuanya berskala 0–1,
   jadi setiap hotel bisa dipandang sebagai satu titik:
        hotel  ->  ( nP(harga), nR(rating), nV(ulasan), nS(bintang) )

   Cara menormalisasi tiap dimensi:
     Harga & jumlah ulasan : ambil log(x + 1) dulu, lalu min–maks
                             dengan min & maks dari DATA.
                             log dipakai karena sebarannya sangat timpang
                             (Rp89 ribu sampai Rp28 juta). +1 supaya
                             hotel dengan 0 ulasan tetap bisa dihitung
                             (log 1 = 0). Log di sini berbasis 10.
     Rating                : langsung min–maks, rentang tetap 0,1 – 5,0
     Bintang               : langsung min–maks, rentang tetap 1 – 5
   ============================================================ */

/* ---------- Normalisasi min–maks: x′ = (x − min) / (max − min), hasil 0–1 ----------
   Harga & jumlah ulasan : min dan max dari DATA, dihitung pada log(x+1), log basis 10 (sebaran miring ke kanan).
   Rating                : rentang tetap 0,1 – 5,0.
   Bintang               : rentang tetap 1 – 5. */

/* 5a. Nilai min & maks tiap dimensi */
const P_MIN = Math.min(...H.map(h => h.price)), P_MAX = Math.max(...H.map(h => h.price)),   // harga termurah & termahal
  V_MIN = Math.min(...H.map(h => h.rev)), V_MAX = Math.max(...H.map(h => h.rev)),           // ulasan tersedikit & terbanyak
  R_MIN = 0.1, R_MAX = 5.0,                                                                 // rentang rating
  S_MIN = 1, S_MAX = 5;                                                                     // rentang bintang

/* 5b. Rumus min–maks. Jika hi = lo (semua nilai sama) hasilnya 0. */
const mm01 = (x, lo, hi) => hi > lo ? cl((x - lo) / (hi - lo)) : 0;

/* 5c. Normalisasi per dimensi — inilah empat dimensi yang masuk ke rumus Euclid
       nP = harga, nV = jumlah ulasan, nR = rating, nS = bintang */
const nP = p => mm01(Math.log10(p + 1), Math.log10(P_MIN + 1), Math.log10(P_MAX + 1)),   // harga  : log dulu, lalu min–maks
  nV = v => mm01(Math.log10(v + 1), Math.log10(V_MIN + 1), Math.log10(V_MAX + 1)),       // ulasan : log dulu, lalu min–maks
  nR = r => mm01(r, R_MIN, R_MAX),                                                 // rating : langsung min–maks
  nS = s => mm01(s, S_MIN, S_MAX);                                                 // bintang: langsung min–maks


/* ------------------------------------------------------------
   LANGKAH 6 — Bobot bawaan, langkah slider, daftar kawasan & jenis
   ------------------------------------------------------------ */

/* ★ Bobot w untuk jarak Euclid berbobot.
   Skala 1–5 = Rendah, Sedang, Normal, Tinggi, Utama. */
/* Bobot kepentingan (1–5: Rendah, Sedang, Normal, Tinggi, Utama); bawaan Normal untuk semua */
const defW = () => ({ price: 3, rating: 3, rev: 3, star: 3 });

/* Langkah slider tetap: harga per Rp100.000, jumlah ulasan per 100 */
const STEP_P = 100000, STEP_V = 100;

/* Daftar kecamatan (areas) dan jenis penginapan (cats),
   diurutkan dari yang paling banyak hotelnya */
const areas = Object.entries(H.reduce((o, h) => (o[h.kec] = (o[h.kec] || 0) + 1, o), {}))
  .sort((a, b) => b[1] - a[1]).map(a => a[0]);
const cats = Object.entries(H.reduce((o, h) => (o[h.cat] = (o[h.cat] || 0) + 1, o), {}))
  .sort((a, b) => b[1] - a[1]).map(a => a[0]);


/* ------------------------------------------------------------
   LANGKAH 7 — Kriteria bawaan, state, dan favorit
   ------------------------------------------------------------ */

/* Kriteria / filter pencarian. on: 1 = dicentang, 0 = tidak dipakai */
const defC = () => ({
  price: { on: 0, min: 300000, max: 1500000 },   // rentang harga
  rating: { on: 0, v: 4 },                       // rating minimal
  rev: { on: 0, v: 100 },                        // jumlah ulasan minimal
  star: { on: 0, set: [] },                      // bintang yang dipilih
  cat: { on: 0, set: [] },                       // jenis penginapan
  area: { on: 0, set: [] },                      // kecamatan
  kab: { on: 0, set: [] }                        // kabupaten
});

/* S = state, yaitu semua pilihan pengguna saat ini:
     w     bobot Euclid            mode  'need' (sesuai kebutuhan) / 'similar' (hotel serupa)
     c     kriteria/filter         sim   id hotel acuan (mode serupa)
     sort  cara urut hasil         shown jumlah kartu yang tampil
     hl    hotel yang disorot di peta
     sel   tab kriteria yang terbuka di jendela preferensi
     base  hasil perhitungan terakhir */
const S = { w: defW(), mode: 'need', c: defC(), sim: null, sort: 'rel', shown: 20, hl: null, sel: 'price', base: [] };

/* FAV = daftar favorit, disimpan di browser (localStorage) supaya tidak hilang */
let FAV = new Set();
try {
  FAV = new Set(JSON.parse(localStorage.getItem('bs_fav') || '[]'));
} catch (e) { }

const saveFav = () => {
  try {
    localStorage.setItem('bs_fav', JSON.stringify([...FAV]));
  } catch (e) { }
  $('#fcount').textContent = FAV.size;
};
