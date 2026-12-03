BaliStay — Struktur Kode (semua file berada dalam satu folder, tanpa subfolder)

index.html           : kerangka halaman
style.css, animasi.css : desain dan animasi
muat-data.js         : membaca hotel.xlsx/.xls/.csv, lalu memuat js lain berurutan
xlsx.full.min.js     : library SheetJS untuk membaca .xlsx/.xls
data-bawaan.js       : data cadangan (440 penginapan)
data.js              : konstanta, normalisasi min-maks, bobot bawaan, state
perhitungan.js       : filter, jarak Euclid berbobot, skor, pengurutan
website.js           : tampilan, navigasi, peta, modal, tombol
efek.js              : efek gerak
hotel.csv            : data hotel (lihat BACA_SAYA.txt)
jalankan.bat / .sh   : membuka website lewat server lokal
NORMALISASI (min-maks): x' = (x - min) / (maks - min), hasil 0-1
  Harga & jumlah ulasan : min dan maks dari data, dihitung pada log(x + 1), log basis 10
  Rating                : rentang tetap 0,1 - 5,0
  Bintang               : rentang tetap 1 - 5

JARAK EUCLID BERBOBOT (hanya 4 dimensi: harga, rating, jumlah ulasan, bintang)
  d = sqrt( sum(w * t^2) / sum(w) )
  Bobot w = 1-5 (Rendah, Sedang, Normal, Tinggi, Utama), bawaan Normal. Diatur di jendela
  "Atur Preferensi" / "Ubah pencarian". Fasilitas, jenis, dan lokasi hanya menjadi filter.
  Tombol "Cara perhitungan Euclid" di halaman hasil menampilkan tabel perhitungannya
  (mode Cari Sesuai Kebutuhan dan Cari Hotel Serupa).

DATA EXCEL / CSV
  1. Simpan sebagai hotel.xlsx (atau hotel.xls / hotel.csv).
  2. Klik dua kali jalankan.bat (butuh Python), browser terbuka di http://localhost:8000.
  3. Ganti file lalu refresh halaman.
  Jika index.html dibuka langsung (file://), browser memblokir pembacaan folder ini dan
  yang tampil adalah data bawaan.
