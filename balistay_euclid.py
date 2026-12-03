"""
==================================================================
 BaliStay — balistay_euclid.py
 Versi Python dari perhitungan di website (js/data.js + js/perhitungan.js)
 Mata kuliah Topologi — Bab RUANG METRIK (metrik Euclid)
==================================================================

 Cara menjalankan (dari folder utama proyek):
     python balistay_euclid.py
     python balistay_euclid.py --acuan "Cove Kanaya"

 Hanya memakai pustaka bawaan Python (csv, math, argparse),
 jadi tidak perlu install apa-apa.

 File ini TIDAK menambah fitur. Isinya hanya perhitungan yang sama
 dengan website, ditulis ulang dalam Python supaya mudah dijelaskan.
 Nama fungsi di JavaScript disebutkan di tiap langkah.

 Alur program (sama dengan website):
   LANGKAH 1  Baca data hotel dari data/hotel.csv        (js/muat-data.js)
   LANGKAH 2  ★ Normalisasi min–maks ke 0–1              (nP, nR, nV, nS di js/data.js)
   LANGKAH 3  ★ JARAK EUCLID BERBOBOT                    (wdist di js/perhitungan.js)
   LANGKAH 4  ★ Mode "Cari Hotel Serupa"                 (presetSimilar + simTerms)
   LANGKAH 5  ★ Mode "Cari Sesuai Kebutuhan"             (pass + needTerms)
   LANGKAH 6  Skor kecocokan & pengurutan                (run + SORTS)
   Tambahan tampilan: tabel langkah hitung Euclid        (openExplain di js/website.js)
==================================================================
"""

import argparse
import csv
import math
import os

# Lokasi file data (folder yang sama dengan skrip)
FOLDER_PROYEK = os.path.dirname(os.path.abspath(__file__))
FILE_DATA = os.path.join(FOLDER_PROYEK, "hotel.csv")

# Keempat dimensi yang masuk ke rumus Euclid
DIMENSI = ["price", "rating", "rev", "star"]
NAMA_DIMENSI = {"price": "Harga", "rating": "Rating", "rev": "Jumlah ulasan", "star": "Bintang"}

# Bobot 1–5 (Rendah, Sedang, Normal, Tinggi, Utama). Bawaan: 3 = Normal
NAMA_BOBOT = ["Rendah", "Sedang", "Normal", "Tinggi", "Utama"]
BOBOT_BAWAAN = {"price": 3, "rating": 3, "rev": 3, "star": 3}


# ------------------------------------------------------------------
# Fungsi bantu format angka gaya Indonesia
# ------------------------------------------------------------------
def rupiah(n):
    return "Rp" + f"{round(n):,}".replace(",", ".")


def koma(x, desimal=3):
    return f"{x:.{desimal}f}".replace(".", ",")


def bulat_js(x):
    """Pembulatan seperti Math.round() di JavaScript (0,5 dibulatkan ke atas)."""
    return math.floor(x + 0.5)


# ==================================================================
# LANGKAH 1 — BACA DATA
# ------------------------------------------------------------------
# File CSV hasil scraping Tiket.com, pemisah titik koma (;):
#   Title;Price Starts From;Rating;Review Count;Location;Category;Star...;Facilities
# Hasil: list of dict, satu dict = satu hotel.
# ==================================================================
def ambil_angka_bulat(teks):
    """'Rp 350.000' -> 350000 (ambil digitnya saja)."""
    digit = "".join(ch for ch in str(teks) if ch.isdigit())
    return int(digit) if digit else 0


def ambil_desimal(teks):
    """'4,5' atau '4.5' -> 4.5"""
    teks = str(teks).strip().replace(",", ".")
    try:
        return float(teks)
    except ValueError:
        return 0.0


def baca_data(path=FILE_DATA):
    hotel_list = []
    posisi_nama = {}          # untuk hotel bernama sama: yang terakhir dipakai

    with open(path, encoding="utf-8-sig", newline="") as f:
        for baris in csv.DictReader(f, delimiter=";"):
            nama = (baris.get("Title") or "").strip()
            harga = ambil_angka_bulat(baris.get("Price Starts From"))
            if not nama or harga <= 0:
                continue                                   # baris tidak valid dilewati

            lokasi = [x.strip() for x in (baris.get("Location") or "").split(",") if x.strip()]
            hotel = {
                "name": nama,
                "price": harga,                                                  # Rp per malam
                "rating": bulat_js(ambil_desimal(baris.get("Rating")) * 10) / 10,  # 0,1 – 5,0
                "rev": ambil_angka_bulat(baris.get("Review Count")),            # jumlah ulasan
                "star": ambil_angka_bulat(baris.get("Star Hotel/Villa/Resort")),  # 1 – 5
                "kec": lokasi[0] if lokasi else "-",
                "kab": ", ".join(lokasi[1:]) if len(lokasi) > 1 else "-",
                "cat": (baris.get("Category") or "").strip() or "Hotel",
            }

            kunci = nama.lower()
            if kunci in posisi_nama:
                hotel_list[posisi_nama[kunci]] = hotel
            else:
                posisi_nama[kunci] = len(hotel_list)
                hotel_list.append(hotel)

    for i, h in enumerate(hotel_list):
        h["id"] = i
    return hotel_list


# ==================================================================
# LANGKAH 2 — NORMALISASI MIN–MAKS
# ------------------------------------------------------------------
#   x' = (x - min) / (maks - min)          hasil selalu 0 – 1
#
#   Harga & ulasan : pakai log(x + 1) dulu, log basis 10 (sebaran sangat miring),
#                    min & maks diambil dari data
#   Rating         : rentang tetap 0,1 – 5,0
#   Bintang        : rentang tetap 1 – 5
#
# Setelah dinormalisasi, setiap hotel bisa dipandang sebagai satu titik:
#   hotel  ->  (harga', rating', ulasan', bintang')
# Sama dengan nP, nR, nV, nS di js/data.js (LANGKAH 5)
# ==================================================================
class Normalisasi:
    R_MIN, R_MAKS = 0.1, 5.0
    S_MIN, S_MAKS = 1, 5

    def __init__(self, hotel_list):
        harga = [h["price"] for h in hotel_list]
        ulasan = [h["rev"] for h in hotel_list]
        self.P_MIN, self.P_MAKS = min(harga), max(harga)
        self.V_MIN, self.V_MAKS = min(ulasan), max(ulasan)
        # batas atas slider harga di website (dibulatkan ke atas per Rp1 juta)
        self.MAXP = math.ceil(self.P_MAKS / 1e6) * 1e6

    @staticmethod
    def min_maks(x, minimum, maksimum):
        if maksimum <= minimum:
            return 0.0
        return min(1.0, max(0.0, (x - minimum) / (maksimum - minimum)))

    def harga(self, p):
        return self.min_maks(math.log10(p + 1), math.log10(self.P_MIN + 1), math.log10(self.P_MAKS + 1))

    def ulasan(self, v):
        return self.min_maks(math.log10(v + 1), math.log10(self.V_MIN + 1), math.log10(self.V_MAKS + 1))

    def rating(self, r):
        return self.min_maks(r, self.R_MIN, self.R_MAKS)

    def bintang(self, s):
        return self.min_maks(s, self.S_MIN, self.S_MAKS)

    def titik(self, h):
        """Ubah satu hotel menjadi 4 nilai yang sudah dinormalisasi."""
        return {
            "price": self.harga(h["price"]),
            "rating": self.rating(h["rating"]),
            "rev": self.ulasan(h["rev"]),
            "star": self.bintang(h["star"]),
        }


# ==================================================================
# ★★★ LANGKAH 3 — METRIK EUCLID BERBOBOT ★★★
# ------------------------------------------------------------------
# Euclid biasa:      d(x, y) = √( Σ (xᵢ − yᵢ)² )
# Versi BaliStay:    d(x, y) = √( Σ wᵢ·(xᵢ − yᵢ)²  /  Σ wᵢ )
#
#   tᵢ = xᵢ − yᵢ  selisih dimensi ke-i  (sudah 0–1)
#   wᵢ            bobot dimensi ke-i    (1–5)
#   ÷ Σ wᵢ        supaya d tetap 0–1
#
# Fungsi ini SAMA dengan wdist() di js/perhitungan.js
# ==================================================================
def jarak_euclid_berbobot(daftar_suku, bobot):
    """daftar_suku = [(dimensi, selisih), ...]  ->  d"""
    jumlah_bobot = 0           # Σ wᵢ
    jumlah_kuadrat = 0.0       # Σ wᵢ·tᵢ²
    for dimensi, selisih in daftar_suku:
        w = bobot[dimensi]
        jumlah_bobot += w
        jumlah_kuadrat += w * selisih * selisih      # selisih DIKUADRATKAN, dikali bobot
    return math.sqrt(jumlah_kuadrat / jumlah_bobot)  # dibagi Σw lalu DIAKARKAN


# ==================================================================
# LANGKAH 4 — MODE "CARI HOTEL SERUPA"
# ------------------------------------------------------------------
# Jarak antara dua hotel: selisih keempat dimensi -> jarak_euclid_berbobot.
# Sama dengan simTerms() di js/perhitungan.js.
# Seperti di website, hasil dibatasi dulu ke kabupaten & jenis yang sama
# dengan acuan; bila hasilnya < 5, filter dilonggarkan (presetSimilar di js/website.js).
# ==================================================================
def selisih_mode_serupa(a, b, norm):
    ta, tb = norm.titik(a), norm.titik(b)
    return [(k, ta[k] - tb[k]) for k in DIMENSI]


def cari_serupa(hotel_list, acuan, norm, bobot=BOBOT_BAWAAN):
    lainnya = [h for h in hotel_list if h["id"] != acuan["id"]]
    sama_kab_jenis = [h for h in lainnya if h["kab"] == acuan["kab"] and h["cat"] == acuan["cat"]]
    sama_kab = [h for h in lainnya if h["kab"] == acuan["kab"]]
    if len(sama_kab_jenis) >= 5:
        kandidat = sama_kab_jenis
    elif len(sama_kab) >= 5:
        kandidat = sama_kab
    else:
        kandidat = lainnya

    hasil = []
    for h in kandidat:
        jarak = jarak_euclid_berbobot(selisih_mode_serupa(h, acuan, norm), bobot)   # ★ Euclid
        hasil.append({**h, "d": jarak})
    return beri_skor_dan_urutkan(hasil)


# ==================================================================
# LANGKAH 5 — MODE "CARI SESUAI KEBUTUHAN"
# ------------------------------------------------------------------
# Hotel dibandingkan dengan TITIK IDEAL (hotel impian):
#   Harga   : termurah dalam rentang anggaran  -> selisih 0
#   Rating  : 5,0                              -> selisih 0
#   Ulasan  : terbanyak di data                -> selisih 0
#   Bintang : tertinggi yang dipilih           -> selisih 0
# Hanya kriteria yang aktif yang dihitung.
# lolos_filter = pass(), selisih_mode_kebutuhan = needTerms() di js/perhitungan.js
# ==================================================================
def kriteria_kosong():
    return {
        "price": None,     # (min, maks)  contoh (300000, 1500000)
        "rating": None,    # rating minimal, contoh 4.2
        "rev": None,       # ulasan minimal, contoh 500
        "star": None,      # daftar bintang, contoh [4, 5]
    }


def lolos_filter(h, c, norm):
    if c["price"] and (h["price"] < c["price"][0] or (c["price"][1] < norm.MAXP and h["price"] > c["price"][1])):
        return False
    if c["rating"] is not None and h["rating"] < c["rating"]:
        return False
    if c["rev"] is not None and h["rev"] < c["rev"]:
        return False
    if c["star"] and h["star"] not in c["star"]:
        return False
    return True


def selisih_mode_kebutuhan(h, c, norm):
    suku = []
    if c["price"]:
        bawah = norm.harga(max(c["price"][0], norm.P_MIN))
        atas = norm.harga(c["price"][1] if c["price"][1] < norm.MAXP else norm.P_MAKS)
        selisih = min(1.0, max(0.0, (norm.harga(h["price"]) - bawah) / (atas - bawah))) if atas > bawah else 0.0
        suku.append(("price", selisih))
    if c["rating"] is not None:
        suku.append(("rating", 1 - norm.rating(h["rating"])))
    if c["rev"] is not None:
        suku.append(("rev", 1 - norm.ulasan(h["rev"])))
    if c["star"]:
        tinggi, rendah = max(c["star"]), min(c["star"])
        selisih = min(1.0, max(0.0, (tinggi - h["star"]) / (tinggi - rendah))) if tinggi > rendah else 0.0
        suku.append(("star", selisih))
    if not suku:   # tanpa kriteria: rating & ulasan saja
        suku = [("rating", 1 - norm.rating(h["rating"])), ("rev", 1 - norm.ulasan(h["rev"]))]
    return suku


def cari_kebutuhan(hotel_list, c, norm, bobot=BOBOT_BAWAAN):
    hasil = []
    for h in hotel_list:
        if not lolos_filter(h, c, norm):
            continue
        jarak = jarak_euclid_berbobot(selisih_mode_kebutuhan(h, c, norm), bobot)   # ★ Euclid
        hasil.append({**h, "d": jarak})
    return beri_skor_dan_urutkan(hasil)


# ==================================================================
# LANGKAH 6 — SKOR KECOCOKAN & PENGURUTAN
# ------------------------------------------------------------------
#   skor = (1 − d / d_maks) × 100      d_maks = jarak terjauh (minimal 0,25)
#   urutan "Paling Relevan" = jarak terkecil di atas
# Sama dengan bagian akhir run() dan SORTS.rel di js/perhitungan.js
# ==================================================================
def beri_skor_dan_urutkan(hasil):
    if not hasil:
        return hasil
    d_maks = max([0.25] + [h["d"] for h in hasil])
    for h in hasil:
        h["score"] = max(0, bulat_js((1 - h["d"] / d_maks) * 100))
    return sorted(hasil, key=lambda h: h["d"])


# ------------------------------------------------------------------
# Tampilan tabel langkah Euclid (sama seperti tombol
# "Cara perhitungan Euclid" di website)
# ------------------------------------------------------------------
def cetak_langkah_euclid(judul, daftar_suku, bobot):
    print(f"\n  Langkah hitung jarak Euclid — {judul}")
    print(f"  {'Dimensi':<14}{'selisih t':>11}{'bobot w':>9}{'w × t²':>11}")
    sw, s = 0, 0.0
    for k, t in daftar_suku:
        w = bobot[k]
        sw += w
        s += w * t * t
        print(f"  {NAMA_DIMENSI[k]:<14}{koma(abs(t)):>11}{w:>9}{koma(w * t * t, 4):>11}")
    print(f"  {'Σ':<14}{'':>11}{sw:>9}{koma(s, 4):>11}")
    print(f"  d = √( {koma(s, 4)} ÷ {sw} ) = √{koma(s / sw, 4)} = {koma(math.sqrt(s / sw))}")


def cetak_hasil(hasil, n=5):
    print(f"  {'No':<4}{'Nama penginapan':<42}{'Harga':>13}{'Rating':>8}{'Ulasan':>8}{'★':>3}{'d':>8}{'Skor':>6}")
    for i, h in enumerate(hasil[:n], 1):
        print(f"  {i:<4}{h['name'][:40]:<42}{rupiah(h['price']):>13}{koma(h['rating'], 1):>8}"
              f"{h['rev']:>8}{h['star']:>3}{koma(h['d']):>8}{h['score']:>5}%")


# ------------------------------------------------------------------
# PROGRAM UTAMA (demo untuk presentasi)
# ------------------------------------------------------------------
def main():
    parser = argparse.ArgumentParser(description="BaliStay — metrik Euclid (Topologi)")
    parser.add_argument("--acuan", default="Cove Kanaya", help="nama hotel acuan untuk mode serupa")
    args = parser.parse_args()

    garis = "=" * 70

    # LANGKAH 1
    hotel_list = baca_data()
    print(garis)
    print(" LANGKAH 1 — Baca data")
    print(garis)
    print(f"  {len(hotel_list)} penginapan dibaca dari data/hotel.csv")

    # LANGKAH 2
    norm = Normalisasi(hotel_list)
    print("\n" + garis)
    print(" LANGKAH 2 — Normalisasi min–maks (semua nilai jadi 0–1)")
    print(garis)
    print(f"  Harga  : {rupiah(norm.P_MIN)} – {rupiah(norm.P_MAKS)} (pakai log)")
    print(f"  Ulasan : {norm.V_MIN} – {norm.V_MAKS} (pakai log)   Rating: 0,1 – 5,0   Bintang: 1 – 5")
    contoh = hotel_list[0]
    t = norm.titik(contoh)
    print(f"  Contoh : {contoh['name']}")
    print(f"           asli  = ({rupiah(contoh['price'])}, {koma(contoh['rating'], 1)}, {contoh['rev']} ulasan, {contoh['star']}★)")
    print(f"           0–1   = ({koma(t['price'])}, {koma(t['rating'])}, {koma(t['rev'])}, {koma(t['star'])})")

    # LANGKAH 3 + 4 — mode serupa
    acuan = next((h for h in hotel_list if h["name"].lower() == args.acuan.lower()), None)
    if acuan is None:
        print(f"\n  Hotel acuan '{args.acuan}' tidak ditemukan, memakai {hotel_list[0]['name']}")
        acuan = hotel_list[0]
    print("\n" + garis)
    print(" LANGKAH 3 & 4 — ★ Jarak Euclid, mode CARI HOTEL SERUPA")
    print(garis)
    print(f"  Acuan: {acuan['name']} ({acuan['kec']}, {acuan['kab']})")
    hasil_serupa = cari_serupa(hotel_list, acuan, norm)
    cetak_hasil(hasil_serupa)
    if hasil_serupa:
        teratas = next(h for h in hotel_list if h["id"] == hasil_serupa[0]["id"])
        cetak_langkah_euclid(f"{teratas['name']} vs acuan",
                             selisih_mode_serupa(teratas, acuan, norm), BOBOT_BAWAAN)

    # LANGKAH 5 — mode kebutuhan (contoh kriteria)
    c = kriteria_kosong()
    c["price"] = (300000, 1500000)
    c["rating"] = 4.5
    c["star"] = [4, 5]
    print("\n" + garis)
    print(" LANGKAH 5 — ★ Jarak Euclid, mode CARI SESUAI KEBUTUHAN")
    print(garis)
    print("  Kriteria contoh: harga Rp300.000 – Rp1.500.000, rating ≥ 4,5, bintang 4 atau 5")
    hasil_butuh = cari_kebutuhan(hotel_list, c, norm)
    print(f"  {len(hasil_butuh)} penginapan lolos filter. Lima teratas:")
    cetak_hasil(hasil_butuh)
    if hasil_butuh:
        teratas = next(h for h in hotel_list if h["id"] == hasil_butuh[0]["id"])
        cetak_langkah_euclid(f"{teratas['name']} vs titik ideal",
                             selisih_mode_kebutuhan(teratas, c, norm), BOBOT_BAWAAN)

    # LANGKAH 6 sudah dipakai di atas (kolom d & Skor)

if __name__ == "__main__":
    main()
