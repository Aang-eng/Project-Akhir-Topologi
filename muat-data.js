/* ============================================================
   BaliStay — muat-data.js
   TAHAP 0 : MEMBACA DATA (dijalankan paling awal)
   ------------------------------------------------------------
   Langkah kerja file ini:
     0.1  Coba buka file di folder data/ (xlsx -> xls -> csv)
     0.2  Baca isinya menjadi tabel baris-kolom (parseCSV / barisExcel)
     0.3  Kenali nama kolom (Nama, Harga, Rating, ...) lewat ALIAS
     0.4  Ubah tiap baris jadi format D (keD): angka dirapikan,
          lokasi dipecah, koordinat diperkirakan, fasilitas -> bitmask
     0.5  Kalau gagal / tidak ada file, pakai data bawaan
     0.6  Muat data.js -> perhitungan.js -> website.js -> efek.js

   Urutan sumber data:
     1. File di folder: data/hotel.xlsx, data/hotel.xls, atau data/hotel.csv
     2. Data bawaan (js/data-bawaan.js)
   Setelah data siap, file js/data.js, perhitungan.js, website.js,
   dan efek.js dimuat berurutan.

   Catatan: membaca file dari folder memakai fetch(), jadi website harus
   dibuka lewat server lokal (jalankan.bat / jalankan.sh). Jika index.html
   dibuka dengan klik ganda (file://), browser memblokirnya dan yang
   dipakai adalah data bawaan.
   ============================================================ */
(function () {
  'use strict';

  const FILE_FOLDER = ['hotel.xlsx', 'hotel.xls', 'hotel.csv'];
  const SKRIP = ['data.js', 'perhitungan.js', 'website.js', 'efek.js'];

  // Urutan = urutan bit fasilitas (harus sama dengan FAC di data.js)
  const FAC_NAMA = ['Kolam renang', 'WiFi', 'AC', 'Spa', 'Sarapan', 'Parkir', 'Antar jemput bandara',
    'Restoran', 'Pusat kebugaran', 'Fasilitas anak', 'Resepsionis 24 jam', 'Bar/lounge'];
  // Untuk kolom fasilitas berupa teks panjang hasil scraping Tiket.com
  const FAC_RX = [/kolam renang/i, /wifi/i, /AC(?![a-z])/, /Spa(?![a-z])/, /sarapan/i, /parkir/i,
    /antar\s*\/?\s*jemput bandara/i, /restoran/i, /pusat kebugaran/i, /fasilitas anak/i,
    /resepsionis 24/i, /bar\/lounge/i];

  // Nama kolom yang dikenali (huruf kecil, tanpa spasi/simbol)
  const ALIAS = {
    name: ['title', 'nama', 'namahotel', 'namapenginapan', 'name', 'hotel'],
    price: ['pricestartsfrom', 'harga', 'price', 'hargamulai', 'hargapermalam'],
    rating: ['rating', 'skor', 'nilai'],
    rev: ['reviewcount', 'ulasan', 'jumlahulasan', 'reviews', 'review'],
    loc: ['location', 'lokasi'],
    kec: ['kecamatan', 'district', 'area', 'kawasan'],
    kab: ['kabupaten', 'kab', 'kota', 'regency'],
    cat: ['category', 'kategori', 'jenis', 'jenispenginapan', 'type', 'tipe'],
    star: ['starhotelvillaresort', 'bintang', 'star', 'stars'],
    fac: ['facilities', 'fasilitas'],
    lat: ['lat', 'latitude'],
    lng: ['lng', 'lon', 'long', 'longitude']
  };

  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');

  /* ---------- [0.4] Tabel koordinat dari data bawaan (untuk memperkirakan posisi) ---------- */
  const B = window.D_BAWAAN || [];
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const kNama = new Map(), kKec = new Map(), kKab = new Map(), kecKab = new Map();
  B.forEach(r => {
    const n = String(r[0]).toLowerCase(), kc = String(r[4]).toLowerCase(), kb = String(r[5]).toLowerCase();
    if (!kNama.has(n)) kNama.set(n, [r[8], r[9]]);
    if (!kKec.has(kc)) kKec.set(kc, []); kKec.get(kc).push([r[8], r[9]]);
    if (!kKab.has(kb)) kKab.set(kb, []); kKab.get(kb).push([r[8], r[9]]);
    if (!kecKab.has(kc)) kecKab.set(kc, r[5]);
  });
  const pusat = list => [median(list.map(p => p[0])), median(list.map(p => p[1]))];
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* ---------- [0.4] Pembaca angka ("Rp350.000" -> 350000, "4,5" -> 4.5) ---------- */
  const bulat = v => typeof v === 'number' ? Math.round(v) : parseInt(String(v == null ? '' : v).replace(/[^\d]/g, ''), 10);
  function desimal(v) {
    if (typeof v === 'number') return v;
    let s = String(v == null ? '' : v).trim().replace(/[^\d.,-]/g, '');
    if (!s) return NaN;
    if (s.includes('.') && s.includes(',')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(',', '.');
    return parseFloat(s);
  }
  const benar = v => {
    if (typeof v === 'number') return v > 0;
    const t = String(v == null ? '' : v).trim();
    return t === '✓' || t === '✔' || ['1', 'ya', 'yes', 'y', 'true', 'ada', 'x', 'v'].includes(norm(t));
  };

  /* ---------- [0.2] Pembaca CSV (pemisah ; , atau tab; kutip ganda didukung) ---------- */
  function parseCSV(teks) {
    teks = teks.replace(/^\uFEFF/, '');
    const baris1 = teks.split(/\r?\n/, 1)[0] || '';
    const hit = c => baris1.split(c).length;
    const FS = [';', ',', '\t'].reduce((a, c) => hit(c) > hit(a) ? c : a, ',');
    const out = []; let row = [], cur = '', q = false;
    for (let i = 0; i < teks.length; i++) {
      const c = teks[i];
      if (q) {
        if (c === '"') { if (teks[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === FS) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && teks[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if (row.some(x => String(x).trim() !== '')) out.push(row);
        row = [];
      } else cur += c;
    }
    row.push(cur);
    if (row.some(x => String(x).trim() !== '')) out.push(row);
    return out;
  }

  /* ---------- [0.2] Pembaca Excel (SheetJS dimuat saat diperlukan) ---------- */
  let sjPromise = null;
  function muatSkripSatu(src) {
    return new Promise((ok, gagal) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Gagal memuat ' + src));
      document.body.appendChild(s);
    });
  }
  const muatSheetJS = () => window.XLSX ? Promise.resolve() : (sjPromise = sjPromise || muatSkripSatu('xlsx.full.min.js'));
  async function barisExcel(buf) {
    await muatSheetJS();
    const wb = XLSX.read(buf, { type: 'array' });
    let best = [];
    wb.SheetNames.forEach(n => {
      const r = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' })
        .filter(x => x.some(c => String(c).trim() !== ''));
      if (r.length > best.length) best = r;
    });
    return best;
  }
  const barisCSV = buf => parseCSV(new TextDecoder('utf-8').decode(buf));
  const adalahExcel = u => (u[0] === 0x50 && u[1] === 0x4B) || (u[0] === 0xD0 && u[1] === 0xCF);

  /* ---------- [0.3 + 0.4] Baris tabel -> format D (dipakai data.js) ---------- */
  function keD(rows) {
    // cari baris judul: baris pertama (maks. 10 baris awal) yang mengenali >= 3 nama kolom
    const semua = [].concat(...Object.values(ALIAS));
    let hi = -1;
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      if (rows[i].filter(c => semua.includes(norm(c))).length >= 3) { hi = i; break; }
    }
    if (hi < 0) throw new Error('baris judul kolom tidak ditemukan (butuh kolom seperti Nama, Harga, Rating, Ulasan, Lokasi)');
    const kol = {}, facKol = [];
    const judul = rows[hi].map(norm);
    Object.keys(ALIAS).forEach(k => { const i = judul.findIndex(h => ALIAS[k].includes(h)); if (i >= 0) kol[k] = i; });
    FAC_NAMA.forEach((n, bit) => { const i = judul.indexOf(norm(n)); if (i >= 0) facKol.push([i, bit]); });

    const kurang = [];
    if (kol.name == null) kurang.push('Nama');
    if (kol.price == null) kurang.push('Harga');
    if (kol.rating == null) kurang.push('Rating');
    if (kol.rev == null) kurang.push('Ulasan');
    if (kol.loc == null && kol.kec == null) kurang.push('Lokasi (atau Kecamatan)');
    if (kurang.length) throw new Error('kolom tidak ditemukan: ' + kurang.join(', '));

    const D = [], seen = new Map(), dilewati = [];
    let estimasi = 0;
    rows.slice(hi + 1).forEach(r => {
      const nama = String(r[kol.name] == null ? '' : r[kol.name]).trim();
      if (!nama) return;
      const harga = bulat(r[kol.price]);
      if (!(harga > 0)) { dilewati.push(nama + ' (harga kosong)'); return; }
      let kec = '', kab = '';
      if (kol.kec != null) { kec = String(r[kol.kec] || '').trim(); if (kol.kab != null) kab = String(r[kol.kab] || '').trim(); }
      else {
        const p = String(r[kol.loc] || '').split(',').map(x => x.trim()).filter(Boolean);
        kec = p[0] || ''; kab = p.slice(1).join(', ');
      }
      if (!kab) kab = kecKab.get(kec.toLowerCase()) || '-';
      if (!kec) { dilewati.push(nama + ' (lokasi kosong)'); return; }

      let lat = kol.lat != null ? desimal(r[kol.lat]) : NaN, lng = kol.lng != null ? desimal(r[kol.lng]) : NaN;
      if (!isFinite(lat) || !isFinite(lng)) {
        const key = nama.toLowerCase();
        let p = kNama.get(key), perkiraan = false;
        if (!p) {
          const c = kKec.get(kec.toLowerCase()) || kKab.get(kab.toLowerCase());
          if (!c) { dilewati.push(nama + ' (kecamatan "' + kec + '" belum punya koordinat)'); return; }
          p = pusat(c); perkiraan = true;
          const h = hash(nama);
          p = [p[0] + ((h % 2001) / 2000 - .5) * .006, p[1] + (((h >>> 11) % 2001) / 2000 - .5) * .006];
        }
        lat = p[0]; lng = p[1];
        if (perkiraan) estimasi++;
      }

      let bits = 0;
      if (facKol.length) facKol.forEach(([i, bit]) => { if (benar(r[i])) bits |= 1 << bit; });
      else if (kol.fac != null) { const t = String(r[kol.fac] || ''); FAC_RX.forEach((rx, bit) => { if (rx.test(t)) bits |= 1 << bit; }); }

      let rating = kol.rating != null ? desimal(r[kol.rating]) : NaN;
      if (!isFinite(rating)) rating = 0;
      const rev = bulat(r[kol.rev]);
      const star = kol.star != null ? bulat(r[kol.star]) : 0;
      const baris = [nama, harga, Math.round(rating * 10) / 10, isFinite(rev) ? rev : 0, kec, kab,
        kol.cat != null && String(r[kol.cat]).trim() ? String(r[kol.cat]).trim() : 'Hotel',
        isFinite(star) ? star : 0, Math.round(lat * 1e4) / 1e4, Math.round(lng * 1e4) / 1e4, bits];
      if (seen.has(nama.toLowerCase())) D[seen.get(nama.toLowerCase())] = baris;   // hotel dobel: pakai yang terakhir
      else { seen.set(nama.toLowerCase(), D.length); D.push(baris); }
    });
    if (!D.length) throw new Error('tidak ada baris data yang valid');

    const catatan = [];
    if (estimasi) catatan.push(estimasi + ' hotel memakai posisi perkiraan kecamatan (file tidak punya kolom Lat/Lng).');
    if (dilewati.length) catatan.push(dilewati.length + ' baris dilewati: ' + dilewati.slice(0, 3).join('; ') + (dilewati.length > 3 ? '…' : '') + '.');
    return { D, catatan };
  }

  /* ---------- [0.1] Sumber: folder data/ ---------- */
  async function dariFolder() {
    for (const f of FILE_FOLDER) {
      let res;
      try { res = await fetch(f, { cache: 'no-store' }); }
      catch (e) { return null; }                         // file:// -> browser memblokir; pakai data bawaan
      if (!res.ok) continue;                             // file tidak ada
      const buf = await res.arrayBuffer(), u = new Uint8Array(buf);
      if (f.endsWith('.csv')) {
        if (String.fromCharCode(u[0], u[1]).trim().startsWith('<')) continue;   // halaman HTML, bukan CSV
        return { nama: f, rows: barisCSV(buf) };
      }
      if (!adalahExcel(u)) continue;
      return { nama: f, rows: await barisExcel(buf) };
    }
    return null;
  }

  /* ---------- [0.6] Muat skrip aplikasi berurutan ---------- */
  async function muatAplikasi() { for (const s of SKRIP) await muatSkripSatu(s); }

  function tampilkanCatatan(catatan) {
    if (catatan.length && window.toast) setTimeout(() => toast(catatan.join(' ')), 2600);
  }

  /* ---------- [0.5] Alur utama: folder data/ -> kalau gagal pakai data bawaan ---------- */
  async function mulai() {
    let D = null, catatan = [];
    try {
      const f = await dariFolder();
      if (f && f.rows) { const r = keD(f.rows); D = r.D; catatan = r.catatan; }
    } catch (e) { catatan.push('File di folder data/ tidak dipakai, ' + e.message + '. Memakai data bawaan.'); }
    window.D_AKTIF = D || window.D_BAWAAN;
    try { await muatAplikasi(); tampilkanCatatan(catatan); }
    catch (e) { console.error(e); document.body.insertAdjacentHTML('afterbegin', '<p style="padding:20px;color:#b00">Gagal memuat aplikasi: ' + e.message + '</p>'); }
  }
  mulai();
})();
