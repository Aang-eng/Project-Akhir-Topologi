# 🌴 BaliStay Trip

Website pencarian dan rekomendasi penginapan di Bali berbasis **jarak Euclid berbobot** (harga, rating, jumlah ulasan, bintang).

## Demo
Setelah GitHub Pages aktif: `https://USERNAME.github.io/NAMA-REPO/`

## Menjalankan lokal
Jalankan `jalankan.bat` (Windows) atau `./jalankan.sh` (Mac/Linux), lalu buka http://localhost:8000.
(Dibuka langsung via `file://`, browser memblokir pembacaan `hotel.csv`, sehingga yang tampil hanya data bawaan.)

## File
- `index.html` – halaman utama
- `style.css`, `animasi.css` – tampilan
- `data.js`, `perhitungan.js`, `website.js`, `efek.js`, `muat-data.js` – logika (Euclid ada di `perhitungan.js`)
- `data-bawaan.js` – data cadangan; `xlsx.full.min.js` – pembaca Excel
- `hotel.csv` – data penginapan (bisa diganti `hotel.xlsx`, lihat `BACA_SAYA.txt`)
- `balistay_euclid.py` – versi Python perhitungan
