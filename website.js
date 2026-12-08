// BaliStay — website.js: tampilan, tombol, navigasi, dan peta

// ===== A. Pindah halaman & pesan singkat =====

let CURV = 'home';   // halaman aktif

// Pindah halaman
function go(v, keep) {
  if (v === 'detail' && CURV !== 'detail') S.from = CURV;   // ingat halaman asal
  CURV = v;
  ['home', 'need', 'sim', 'results', 'favs', 'detail'].forEach(x => $('#' + x).hidden = x !== v);
  document.body.classList.toggle('onhome', v === 'home');
  // tandai menu aktif
  document.querySelectorAll('nav button[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v || (b.dataset.v === 'need' && (v === 'sim' || v === 'results'))));
  if (!keep) window.scrollTo(0, 0);
  if (v === 'favs') paintFavs();
  if (v === 'need' || v === 'sim') homeBody();
}

// Pesan singkat (toast)
function toast(m) {
  const t = $('#toast');
  t.textContent = m;
  t.style.display = 'block';
  clearTimeout(t._t);
  t._t = setTimeout(() => t.style.display = 'none', 2600);
}

// ===== B. Ringkasan kriteria =====

// Jumlah kriteria aktif
function actN() {
  return Object.values(S.c).filter(v => v.on).length;
}

// Teks ringkas kriteria
function sumText() {
  const c = S.c, p = [];
  if (c.price.on) p.push(rp(c.price.min) + ' – ' + (c.price.max >= MAXP ? 'ke atas' :
    rp(c.price.max)));
  if (c.rating.on) p.push('Rating ' + rt(c.rating.v) + '+');
  if (c.rev.on) p.push(c.rev.v + '+ ulasan');
  if (c.star.on && c.star.set.length) p.push('Bintang ' + c.star.set.join(','));
  return p.join(' • ');
}

// Segarkan halaman pencarian
function homeBody() {
  renderSim();
  const e = $('#needsum');
  if (e) e.textContent = sumText() || 'Atur harga, rating, jumlah ulasan, dan bintang hotel';
  lbMount();
  cbMount();
}

// ===== C. Tombol cari =====

// Mode Cari Sesuai Kebutuhan
function searchNeed() {
  S.mode = 'need';
  S.shown = 20;
  go('results');
  paint();
}

// Mode serupa: filter kabupaten & jenis, dilonggarkan jika < 5 hasil
function presetSimilar() {
  const ref = H[S.sim], pool = H.filter(h => h.id !== ref.id), MIN = 5;
  S.c = defC();
  const both = pool.filter(h => h.kab === ref.kab && h.cat === ref.cat).length, kab = pool.filter(h => h.kab === ref.kab).length;
  if (both >= MIN) {
    S.c.kab = { on: 1, set: [ref.kab] };
    S.c.cat = { on: 1, set: [ref.cat] };
  } else if (kab >= MIN) {
    S.c.kab = { on: 1, set: [ref.kab] };
    toast('Jenis ' + ref.cat + ' jarang di ' + ref.kab + ', jadi filter jenis tidak dipasang.');
  } else
    toast('Hotel serupa di ' + ref.kab + ' sedikit, jadi hasil ditampilkan dari seluruh Bali.');
}

// Mode Cari Hotel Serupa
function searchSim() {
  if (S.sim == null) return toast('Pilih penginapan acuan dulu.');
  S.mode = 'similar';
  presetSimilar();
  homeBody();
  S.shown = 20;
  go('results');
  paint();
}

// ===== D. Chip filter =====

// HTML chip filter
function chipsHTML() {
  const c = S.c, o = [];
  if (S.mode === 'similar') {
    o.push(['sim', `Acuan: ${esc(H[S.sim].name)}`]);
  }
  if (c.price.on) o.push(['price', rp(c.price.min) + ' – ' + (c.price.max >= MAXP ? 'ke atas' : rp(c.price.max))]);
  if (c.rating.on) o.push(['rating', 'Rating ' + rt(c.rating.v) + '+']);
  if (c.rev.on) o.push(['rev', c.rev.v + '+ ulasan']);
  if (c.star.on && c.star.set.length) o.push(['star', 'Bintang ' + c.star.set.join(', ')]);
  if (c.cat.on && c.cat.set.length) o.push(['cat', c.cat.set.join(', ')]);
  if (c.area.on && c.area.set.length) o.push(['area', c.area.set.join(', ')]);
  if (c.kab.on && c.kab.set.length) o.push(['kab', 'Kabupaten ' + esc(c.kab.set.join(', '))]);
  return o.map(([k, t]) => `<span class="chip">${t}<button onclick="rmChip('${k}')" aria-label="Hapus filter">×</button></span>`).join('') || '<span style="color:var(--mut)">Tanpa filter: diurutkan berdasarkan rating dan ulasan</span>';
}

// Hapus satu chip, lalu hitung ulang
function rmChip(k) {
  if (k === 'sim') {
    S.mode = 'need';
    S.sim = null;
  } else if (k === 'area' || k === 'cat') {
    S.c[k] = { on: 0, set: [] };
  } else if (k === 'kab') {
    S.c.kab = { on: 0, set: [] };
  } else S.c[k].on = 0;
  homeBody();
  paint();
}

// ===== E. Kartu hotel & daftar hasil =====

// Gambar pengganti foto
const PHI = "url('data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"><path d="M20 46l26-18 26 18M28 44v18h36V44M38 62V50h16v12M80 62V34M80 34c-8-8-16-8-22-4 8-2 14 0 22 4zM80 34c8-8 16-8 22-4-8-2-14 0-22 4zM10 70c10-4 20 4 30 0s20 4 30 0 20 4 30 0"/></svg>') + "')";
const phStyle = h => `background:${PHI} center/44% no-repeat,linear-gradient(135deg,hsl(150 22% ${56 + (h.id % 5) * 3}%),hsl(145 30% ${38 + (h.id % 4) * 3}%))`;

// HTML satu kartu hotel
function card(h) {
  return `<article class="card" data-id="${h.id}"><div class="ph" style="${phStyle(h)}"><button class="heart" onclick="tf(${h.id})" aria-label="Favorit">${FAV.has(h.id) ? '♥' : '♡'}</button></div><div class="cm"><h3>${esc(h.name)}</h3><div class="meta">📍 ${esc(h.kec)}, ${esc(h.kab)}</div><div class="meta"><span><span class="gold">★</span> <b>${rt(h.rating)}</b> (${nf(h.rev)} ulasan)</span><span><span class="gold">☆</span> ${h.star} Bintang</span></div></div><div class="right"><div class="price">${rp(h.price)}<small>/malam</small></div><button class="btn out" onclick="detail(${h.id})">Lihat Detail →</button></div></article>`;
}

let CUR = [];   // hasil yang tampil

// Hitung ulang: filter + jarak Euclid + skor
function paint() {
  S.base = run();
  $('#chips').innerHTML = chipsHTML();
  $('#sort').value = S.sort;
  $('#rsub').textContent = S.mode === 'similar' ? `Berikut penginapan dengan karakteristik yang mendekati ${H[S.sim].name}, diurutkan dari yang paling mirip.` : 'Berikut penginapan yang sesuai dengan kriteria yang kamu pilih.';
  view();
}

// Urutkan hasil, lalu tampilkan kartu
function view() {
  CUR = S.base.slice().sort(SORTS[S.sort]);
  $('#rcount').textContent = `Menampilkan ${CUR.length} penginapan`;
  $('#list').innerHTML = CUR.length ? CUR.slice(0, S.shown).map(h => card(h)).join('') + (CUR.length > S.shown ? '<button class="btn ghost more" onclick="S.shown+=20;view()">Tampilkan lebih banyak</button>' : '') : '<div class="empty"><b>Belum ada penginapan yang cocok.</b><br>Hapus salah satu filter di atas atau perlebar rentang harga.</div>';
  $('#xbtn').hidden = !CUR.length;   // tombol penjelasan Euclid
  // sorot titik di peta saat hover
  document.querySelectorAll('#list .card').forEach(e => {
    e.onmouseenter = () => {
      S.hl = +e.dataset.id;
      map();
    };
    e.onmouseleave = () => {
      S.hl = null;
      map();
    };
  });
  map();
}

// ===== F. Peta sebaran hotel =====
function map() {
  const pts = CUR.slice(0, S.shown), ref = S.mode === 'similar' ? H[S.sim] : null;
  // 1. batas semua titik
  const xs = pts.map(h => h.x), ys = pts.map(h => h.y);
  if (ref) {
    xs.push(ref.x);
    ys.push(ref.y);
  }
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (!isFinite(x0)) {   // tanpa hasil: seluruh Bali
    x0 = XL;
    x1 = XH;
    y0 = YL;
    y1 = YH;
  }
  // 2. ruang tepi & rasio 1,3
  let w = Math.max(x1 - x0, 14) * 1.25, h = Math.max(y1 - y0, 10) * 1.25;
  if (w / h < 1.3) w = h * 1.3;
  else h = w / 1.3;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, vx = cx - w / 2, vy = -(cy + h / 2);
  // 3. gambar peta
  const P = ([lo, la]) => {
    const [x, y] = K(la, lo);
    return x + ',' + (-y);
  };
  const r = w / 60;
  const dots = pts.map(p => `<circle cx="${p.x}" cy="${-p.y}" r="${p.id === S.hl ? r * 1.7 : r}" fill="${p.id === S.hl ? '#e0a21b' : '#1f5a45'}" stroke="#fff" stroke-width="${r / 4}" style="cursor:pointer" onclick="detail(${p.id})"><title>${esc(p.name)}</title></circle>`).join('');
  const mid = ref ? `<rect x="${ref.x - r}" y="${-ref.y - r}" width="${2 * r}" height="${2 * r}" fill="#c0392b" stroke="#fff" stroke-width="${r / 4}"/>` : '';
  $('#map').innerHTML = `<svg viewBox="${vx} ${vy} ${w} ${h}" role="img" aria-label="Peta sebaran penginapan"><polygon points="${OUT.map(P).join(' ')}" fill="#f6f3ea" stroke="#9cb5a6" stroke-width="${r / 3}"/>${mid}${dots}</svg>`;
  $('#mcap').textContent = ref ? `Hotel acuan: ${ref.name}` : `${pts.length} penginapan ditampilkan · posisi perkiraan`;
}

// ===== G. Favorit =====

// Tambah/hapus favorit
function tf(id) {
  FAV.has(id) ? FAV.delete(id) : FAV.add(id);
  saveFav();
  if (!$('#favs').hidden) paintFavs();
  else if (!$('#results').hidden) {
    const y = scrollY;
    paint();
    scrollTo(0, y);
  }
  if (!$('#detail').hidden) detail(id, 1);
}

// Daftar favorit
function paintFavs() {
  const l = H.filter(h => FAV.has(h.id));
  $('#flist').innerHTML = l.length ? l.map(h => card(h, 1)).join('') : '<div class="empty"><b>Belum ada favorit.</b><br>Tekan ikon hati pada penginapan untuk menyimpannya di sini.</div>';
}

// ===== H. Halaman detail =====
const FI = ['🏊', '📶', '❄️', '💆', '🍳', '🅿️', '🚐', '🍴', '🏋️', '🧒', '🛎️', '🍸'];   // ikon fasilitas

// Halaman detail hotel
function detail(id, keep) {
  const h = H[id], fl = FAC.map((f, i) => [f, FI[i], i]).filter(x => h.fac >> x[2] & 1);
  const why = h.why && h.why.length ? h.why : ['Harga mulai ' + rp(h.price) + ' per malam', 'Rating ' + rt(h.rating) + ' dari ' + nf(h.rev) + ' ulasan', 'Bintang ' + h.star + ', jenis ' + h.cat];
  const bd = h.d != null ? `<p class="bdn">Jarak Euclid: <b>${h.d.toFixed(3)}</b> · kecocokan <b>${h.score}%</b></p>` : '';
  $('#dbody2').innerHTML = `<div class="dg"><div class="gal"><div class="g1" style="${phStyle(h)}"></div><div class="gs">${[1, 2, 3].map(n => `<div style="${phStyle(H[(id + n * 7) % H.length])}"></div>`).join('')}</div></div>
<div class="di"><h2 class="dn">${esc(h.name)}</h2><div class="meta">📍 ${esc(h.kec)}, ${esc(h.kab)}</div><div class="meta">🏨 ${esc(h.cat)}</div><div class="pillrow" style="margin:12px 0"><span class="pill"><span class="gold">★</span> <b>${rt(h.rating)}</b> (${nf(h.rev)} ulasan)</span><span class="pill"><span class="gold">☆</span> <b>${h.star} Bintang</b></span></div><div class="dp">${rp(h.price)} <small>/ malam</small></div><a class="bigbtn" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(h.name + ' Bali tiket.com')}">Cek Ketersediaan ↗</a><div class="pillrow" style="margin-top:10px"><button class="btn ghost sm" onclick="tf(${id})">${FAV.has(id) ? '♥ Hapus favorit' : '♡ Simpan favorit'}</button><button class="btn ghost sm" onclick="similarTo(${id})">⇄ Cari yang serupa</button></div></div></div>
<div class="dg2"><div><h3>Fasilitas</h3><div class="fgrid">${fl.length ? fl.map(x => `<div><i>${x[1]}</i>${x[0]}</div>`).join('') : '<span class="meta">Data fasilitas tidak tersedia</span>'}</div></div><div class="kar"><h3>Karakteristik Utama</h3><ul>${why.map(w => `<li>✓ ${esc(w)}</li>`).join('')}</ul>${bd}</div></div>`;
  go('detail', keep);
}

// Kembali dari detail
function backFromDetail() {
  go(S.from && S.from !== 'detail' ? S.from : 'results', 1);
}

// Jadikan hotel ini acuan
function similarTo(id) {
  S.mode = 'similar';
  S.sim = id;
  presetSimilar();
  S.shown = 20;
  homeBody();
  go('results');
  paint();
}

// ===== I. Jendela cara perhitungan Euclid =====
const FNAME = { price: 'Harga (log, 0–1)', rating: 'Rating (0,1–5,0 → 0–1)', rev: 'Jumlah ulasan (log, 0–1)', star: 'Bintang (1–5 → 0–1)' };
const FSHOW = { price: h => rp(h.price), rating: h => rt(h.rating), rev: h => nf(h.rev) + ' ulasan', star: h => h.star + ' bintang' };
const FNORM = { price: h => nP(h.price), rating: h => nR(h.rating), rev: h => nV(h.rev), star: h => nS(h.star) };

// Tabel hitungan untuk hasil teratas
function openExplain() {
  if (!CUR.length) return;
  const sim = S.mode === 'similar', c = S.c, top = S.base.slice().sort((a, b) => a.d - b.d)[0], ref = sim ? H[S.sim] : null;
  const f3 = v => v.toFixed(3).replace('.', ','), f4 = v => v.toFixed(4).replace('.', ','), small = v => '<br><small style="color:var(--mut)">' + f3(v) + '</small>';
  const used = sim ? ['price', 'rating', 'rev', 'star'] : needTerms(top, c).map(t => t[0]);
  let rows;
  // mode serupa: pembanding = hotel acuan
  if (sim) rows = simTerms(top, ref).map(([k, t]) => ({ k, t, a: FSHOW[k](ref) + small(FNORM[k](ref)), b: FSHOW[k](top) + small(FNORM[k](top)) }));
  // mode kebutuhan: pembanding = nilai ideal
  else {
    const mx = c.star.set.length ? Math.max(...c.star.set) : 0,
      ideal = {
        price: () => `Termurah di ${rp(c.price.min)} – ${c.price.max >= MAXP ? 'ke atas' : rp(c.price.max)}` + small(nP(Math.max(c.price.min, P_MIN))),
        rating: () => 'Setinggi mungkin (5,0)' + small(1), rev: () => `Sebanyak mungkin (${nf(V_MAX)})` + small(1),
        star: () => `${mx} bintang (tertinggi pilihan)` + small(nS(mx))
      };
    rows = needTerms(top, c).map(([k, t]) => ({ k, t, a: ideal[k](), b: FSHOW[k](top) + small(FNORM[k](top)) }));
  }
  rows.forEach(r => {
    r.w = S.w[r.k];
  });
  // d = √(Σ w·t² / Σ w), sama dengan wdist()
  const sw = rows.reduce((t, r) => t + r.w, 0), sum = rows.reduce((t, r) => t + r.w * r.t * r.t, 0), mean = sum / sw, d = Math.sqrt(mean);
  const body = rows.map(r => `<tr><td>${FNAME[r.k]}</td><td>${r.a}</td><td>${r.b}</td><td>${f3(Math.abs(r.t))}</td><td>${r.w} (${WL[r.w - 1]})</td><td>${f4(r.w * r.t * r.t)}</td></tr>`).join('');
  const noCrit = !sim && !(c.price.on || c.rating.on || c.rev.on || (c.star.on && c.star.set.length));
  $('#ebody').innerHTML = `<button class="x" onclick="closeM('em')" aria-label="Tutup">×</button>
  <h2>Cara perhitungan Euclid berbobot</h2>
  <p class="xp">Contoh pada hasil paling atas (jarak terkecil) dibandingkan dengan ${sim ? 'hotel acuan' : 'preferensimu'}.</p>
  <div class="xs">${sim ? `<b>Acuan:</b> ${esc(ref.name)}<br>` : ''}<b>Paling sesuai:</b> ${esc(top.name)}</div>
  <div class="xw"><table class="xt"><thead><tr><th>Dimensi (sudah 0–1)</th><th>${sim ? 'Acuan' : 'Preferensimu (ideal)'}</th><th>Hasil teratas</th><th>Selisih</th><th>Bobot w</th><th>w × selisih²</th></tr></thead><tbody>${body}</tbody>
  <tfoot><tr><td colspan="4">Σ</td><td>${sw}</td><td>${f4(sum)}</td></tr></tfoot></table></div>
  <div class="xs">
  1. Normalisasi min–maks: <code>x′ = (x − min) ÷ (maks − min)</code>. Harga dan ulasan memakai log(x + 1) (basis 10) dengan min–maks dari data (${rp(P_MIN)} – ${rp(P_MAX)}; ${nf(V_MIN)} – ${nf(V_MAX)} ulasan). Rating memakai rentang tetap 0,1 – 5,0 dan bintang 1 – 5.<br>
  2. Selisih tiap dimensi dikuadratkan lalu dikali bobotnya: <code>Σ w × selisih² = ${f4(sum)}</code><br>
  3. Dibagi jumlah bobot: <code>${f4(sum)} ÷ ${sw} = ${f4(mean)}</code><br>
  4. Akar: <code>d = √${f4(mean)} = ${f3(d)}</code><br>
  5. Skor relatif: <code>(1 − d ÷ d<sub>maks</sub>) × 100 = ${top.score}%</code>, dengan d<sub>maks</sub> = jarak hasil terjauh (minimal 0,25).
  </div>
  <p class="xp">Rumus: <code>d = √( Σ wᵢ·tᵢ² / Σ wᵢ )</code>. Hanya empat dimensi yang dihitung: harga, rating, jumlah ulasan, dan bintang hotel. Fasilitas, jenis, dan lokasi bukan nilai angka sehingga hanya berfungsi sebagai filter. Bobot diatur di "${sim ? 'Ubah pencarian' : 'Atur Preferensi'}".</p>
  ${sim ? '' : `<p class="xp">${noCrit ? 'Tidak ada kriteria yang dicentang, jadi hanya rating dan jumlah ulasan yang dihitung. ' : 'Hanya kriteria yang dicentang yang dihitung. '}${used.includes('price') ? 'Selisih harga = (nP hotel − nP batas bawah) ÷ (nP batas atas − nP batas bawah) pada rentang anggaranmu. ' : ''}${used.includes('star') ? 'Selisih bintang = (bintang tertinggi pilihan − bintang hotel) ÷ (tertinggi − terendah pilihan).' : ''}</p>`}`;
  $('#em').classList.add('open');
}

// Tutup modal (×, klik luar, Esc)
const closeM = id => $('#' + id).classList.remove('open');
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => {
  if (e.target === m) m.classList.remove('open');
}));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open'));
});

// ===== J. Jendela preferensi & bobot =====

const CR = [['price', '💰', 'Harga'], ['rating', '☆', 'Rating'], ['rev', '💬', 'Jumlah Ulasan'], ['star', '★', 'Bintang Hotel']];
const prefN = () => CR.filter(([k]) => S.c[k].on).length;   // jumlah kriteria dicentang

function openPref() {
  $('#pm').classList.add('open');
  drawPref();
}

function drawPref() {
  drawPref0();
  lbMount();
  drawW();
}

const WL = ['Rendah', 'Sedang', 'Normal', 'Tinggi', 'Utama'];   // label bobot 1–5

// Slider bobot -> S.w
function drawW() {
  const sim = S.mode === 'similar';
  $('#wbox').innerHTML = '<h3>Seberapa penting buatmu?</h3><p class="wnote">Geser untuk menentukan faktor yang paling diutamakan pada urutan "Paling Relevan".' + (sim ? '' : ' Hanya kriteria yang dicentang yang dihitung.') + '</p>' +
    CR.map(([k, i, t]) => `<label class="wrow ${!sim && !S.c[k].on ? 'off' : ''}"><span>${t}</span><input type="range" min="1" max="5" step="1" value="${S.w[k]}" oninput="S.w['${k}']=+this.value;this.nextElementSibling.textContent=WL[this.value-1]"><b>${WL[S.w[k] - 1]}</b></label>`).join('');
}

// Tampilkan daftar kriteria & panelnya
function drawPref0() {
  // daftar kriteria
  $('#crits').innerHTML = CR.map(([k, i, t]) => `<button class="crit ${S.sel === k ? 'sel' : ''}" onclick="S.sel='${k}';drawPref()"><span>${i} ${t}</span><input type="checkbox" ${S.c[k].on ? 'checked' : ''} onclick="event.stopPropagation();S.c['${k}'].on=this.checked?1:0;drawPref()" data-k="${k}" aria-label="Aktifkan ${t}"></button>`).join('');
  $('#apply').textContent = `Terapkan (${prefN()})`;
  if (!CR.some(x => x[0] === S.sel)) S.sel = 'price';
  const c = S.c, k = S.sel, p = $('#pane'), chips = (arr, set, fn) => `<div class="chips">${arr.map(a => `<button class="chip tog ${set.includes(a) ? 'on' : ''}" onclick="${fn}(${typeof a === 'number' ? a : `'${esc(a)}'`})">${a}</button>`).join('')}</div>`;

  // panel harga
  if (k === 'price') p.innerHTML = `<h3>Harga per malam</h3><div id="prng" style="text-align:right;color:var(--mut);font-size:13px">${rp(c.price.min)} – ${c.price.max >= MAXP ? 'tanpa batas' : rp(c.price.max)}</div><div class="dual"><input type="range" id="r1" min="0" max="${MAXP / STEP_P}" step="1" value="${Math.round(c.price.min / STEP_P)}" aria-label="Harga minimum"><input type="range" id="r2" min="0" max="${MAXP / STEP_P}" step="1" value="${Math.round(c.price.max / STEP_P)}" aria-label="Harga maksimum"></div><div class="row"><label>Minimum<input id="i1" inputmode="numeric" autocomplete="off" value="${rp(c.price.min)}" aria-label="Ketik harga minimum"></label><label>Maksimum<input id="i2" inputmode="numeric" autocomplete="off" value="${c.price.max >= MAXP ? 'Tanpa batas' : rp(c.price.max)}" aria-label="Ketik harga maksimum"></label></div><p style="color:var(--mut);font-size:13px">Geser (tiap langkah Rp100.000) atau ketik harga langsung di kolom. Rentang Rp0 – Rp50.000.000; ujung kanan = tanpa batas atas.</p>`;
  // panel rating
  if (k === 'rating') p.innerHTML = `<h3>Rating minimal: ${rt(c.rating.v)}</h3><input type="range" min="0.1" max="5" step=".1" value="${c.rating.v}" oninput="S.c.rating={on:1,v:+this.value};drawPref()">`;
  // panel jumlah ulasan
  if (k === 'rev') p.innerHTML = `<h3 id="revh">Minimal ${nf(c.rev.v)} ulasan</h3><input type="range" id="revr" min="0" max="${MAXV / STEP_V}" step="1" value="${Math.round(c.rev.v / STEP_V)}" aria-label="Jumlah ulasan minimal"><div style="display:flex;justify-content:space-between;color:var(--mut);font-size:12px"><span>0</span><span>10.000</span></div><div class="row" style="margin-top:12px"><label>Minimal ulasan<input id="revi" inputmode="numeric" autocomplete="off" value="${nf(c.rev.v)}" aria-label="Ketik jumlah ulasan minimal"></label></div><p style="color:var(--mut);font-size:13px">Geser (tiap langkah 100 ulasan) atau ketik langsung. Rentang 0 – 10.000.</p>`;
  // panel bintang
  if (k === 'star') p.innerHTML = `<h3>Bintang hotel</h3>${chips([1, 2, 3, 4, 5], c.star.set, 'tgs')}`;

  // aksi jumlah ulasan
  if (k === 'rev') {
    const r = $('#revr'), i = $('#revi');
    // perbarui label & centang
    const mark = () => {
      $('#revh').textContent = 'Minimal ' + nf(S.c.rev.v) + ' ulasan';
      $('#crits').querySelectorAll('input')[2].checked = true;
      $('#apply').textContent = `Terapkan (${prefN()})`;
    };
    r.oninput = () => {   // dari slider
      S.c.rev = { on: 1, v: +r.value * STEP_V };
      i.value = nf(S.c.rev.v);
      mark();
    };
    i.oninput = () => {   // dari ketikan
      const d = i.value.replace(/\D/g, '');
      if (d === '') return;
      const v = Math.min(MAXV, parseInt(d, 10));
      S.c.rev = { on: 1, v };
      r.value = Math.round(v / STEP_V);
      mark();
    };
    i.onchange = () => {  // selesai mengetik
      if (i.value.replace(/\D/g, '') === '') S.c.rev.v = 0;
      r.value = Math.round(S.c.rev.v / STEP_V);
      i.value = nf(S.c.rev.v);
      mark();
    };
  }

  // aksi harga
  if (k === 'price') {
    const a = $('#r1'), b = $('#r2'), i1 = $('#i1'), i2 = $('#i2');
    // perbarui label & centang
    const mark = () => {
      const q = S.c.price;
      $('#prng').textContent = rp(q.min) + ' – ' + (q.max >= MAXP ? 'tanpa batas' : rp(q.max));
      $('#crits').querySelectorAll('input')[0].checked = true;
      $('#apply').textContent = `Terapkan (${prefN()})`;
    };
    // dari slider (kelipatan Rp100.000)
    const fromSlider = e => {
      const q = S.c.price;
      let lo = e.target === a ? +a.value * STEP_P : q.min, hi = e.target === b ? +b.value * STEP_P : q.max;
      if (lo > hi) [lo, hi] = [hi, lo];   // tukar jika min > maks
      S.c.price = { on: 1, min: lo, max: hi };
      a.value = lo / STEP_P;
      b.value = hi / STEP_P;
      i1.value = rp(lo);
      i2.value = hi >= MAXP ? 'Tanpa batas' : rp(hi);
      mark();
    };
    a.oninput = b.oninput = fromSlider;
    // dari ketikan
    const typed = (el, isMin) => {
      const d = el.value.replace(/\D/g, '');
      if (d === '') return;
      const v = Math.min(MAXP, parseInt(d, 10)), q = S.c.price;
      S.c.price = { on: 1, min: isMin ? v : q.min, max: isMin ? q.max : v };
      (isMin ? a : b).value = Math.round(v / STEP_P);
      mark();
    };
    i1.oninput = () => typed(i1, true);
    i2.oninput = () => typed(i2, false);
    // selesai mengetik
    const done = () => {
      let q = S.c.price, lo = q.min, hi = q.max;
      if (i1.value.replace(/\D/g, '') === '') lo = 0;
      if (i2.value.replace(/\D/g, '') === '') hi = MAXP;
      if (lo > hi) [lo, hi] = [hi, lo];
      S.c.price = { on: 1, min: lo, max: hi };
      a.value = Math.round(lo / STEP_P);
      b.value = Math.round(hi / STEP_P);
      i1.value = rp(lo);
      i2.value = hi >= MAXP ? 'Tanpa batas' : rp(hi);
      mark();
    };
    i1.onchange = i2.onchange = done;
    i2.onfocus = () => {
      if (S.c.price.max >= MAXP) i2.value = '';
    };
    i2.onblur = () => {
      if (i2.value === '') done();
    };
  }
}

// Pilih/batal pilih nilai (misal bintang)
function tgl(key, v) {
  const s = S.c[key];
  s.set = s.set.includes(v) ? s.set.filter(x => x !== v) : [...s.set, v];
  s.on = s.set.length ? 1 : 0;
  drawPref();
}
const tgs = v => tgl('star', v);

// Reset kriteria & bobot
function resetC() {
  const { cat, area, kab } = S.c;
  S.c = defC();
  S.w = defW();
  S.c.cat = cat;
  S.c.area = area;
  S.c.kab = kab;   // lokasi & jenis tetap
  drawPref();
}

// Terapkan preferensi
function applyPref() {
  closeM('pm');
  if (S.mode === 'similar' && S.sim == null) S.mode = 'need';
  homeBody();
  if (actN() || S.mode === 'similar') {
    S.shown = 20;
    go('results');
    paint();
  }
}

// ===== K. Pilihan lokasi =====

const LOCS = areas.map(n => {
  const hs = H.filter(h => h.kec === n);
  return { n, kab: hs[0].kab, c: hs.length };
});
const POPN = ['Seminyak', 'Kuta', 'Ubud', 'Canggu', 'Nusa Dua', 'Legian', 'Jimbaran', 'Uluwatu', 'Sanur', 'Tegallalang', 'Nusa Penida', 'Nusa Lembongan', 'Lovina'];
const POPL = POPN.map(n => LOCS.find(l => l.n === n)).filter(Boolean);
const OTH = LOCS.filter(l => !POPL.includes(l)).sort((a, b) => a.kab.localeCompare(b.kab) || a.n.localeCompare(b.n));
let LBO = null, LBQ = '';

const KABS = Object.entries(H.reduce((o, h) => (o[h.kab] = (o[h.kab] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]).map(([n, c]) => ({ n, c }));

// Label tombol lokasi
function lbLabel() {
  const k = S.c.kab.on ? S.c.kab.set : [], a = S.c.area.on ? S.c.area.set : [], all = [...k.map(x => 'Kab. ' + x), ...a];
  return all.length ? (all.length < 3 ? all.join(', ') : all.length + ' lokasi dipilih') : 'Semua Lokasi';
}

// Isi daftar lokasi
function lbList() {
  const q = LBQ.trim().toLowerCase(), sel = S.c.area.set, ksel = S.c.kab.set, f = l => !q || l.n.toLowerCase().includes(q) || l.kab.toLowerCase().includes(q);
  const row = l => `<button class="lbi ${sel.includes(l.n) ? 'on' : ''}" onclick="lbPick(${LOCS.indexOf(l)})"><span><b>${esc(l.n)}</b><small>${esc(l.kab)}</small></span><em>${l.c}</em></button>`;
  let h = q ? '' : `<button class="lbi ${sel.length || ksel.length ? '' : 'on'}" onclick="lbPick(-1)"><span><b>Semua Lokasi</b><small>${H.length} penginapan</small></span></button>`;
  // kabupaten
  const kabs = KABS.filter(k => !q || k.n.toLowerCase().includes(q) || ('kabupaten').includes(q));
  if (kabs.length) h += '<div class="lbg">Seluruh Kabupaten</div>' + kabs.map(k => `<button class="lbi ${ksel.includes(k.n) ? 'on' : ''}" onclick="lbPickKab(${KABS.indexOf(k)})"><span><b>Kabupaten ${esc(k.n)}</b></span><em>${k.c}</em></button>`).join('');
  // kawasan populer & lainnya
  const pop = POPL.filter(f), oth = OTH.filter(f);
  if (pop.length) h += '<div class="lbg">Kawasan Populer</div>' + pop.map(row).join('');
  if (oth.length) {
    h += '<div class="lbg">Lokasi Lainnya</div>';
    let k = '';
    oth.forEach(l => {
      if (l.kab !== k) {
        k = l.kab;
        h += `<div class="lbk">${esc(k)}</div>`;
      }
      h += row(l);
    });
  }
  return h || '<div class="lbk">Lokasi tidak ditemukan</div>';
}

// HTML kotak lokasi
function lbHTML(id) {
  const panel = `<div class="lbp"><input class="lbq" placeholder="Cari kawasan…" value="${esc(LBQ)}" oninput="LBQ=this.value;this.nextElementSibling.innerHTML=lbList()" autocomplete="off" aria-label="Cari kawasan"><div class="lbl">${lbList()}</div></div>`;
  if (id === 'lb-pm') return panel;
  return `<div class="lb"><button class="lbt" onclick="lbToggle('${id}')" aria-expanded="${LBO === id}">📍 <span>${esc(lbLabel())}</span><i>▾</i></button>${LBO === id ? panel : ''}</div>`;
}

// Pasang ulang kotak lokasi
function lbMount() {
  const sc = document.querySelector('.lbl'), st = sc ? sc.scrollTop : 0;
  document.querySelectorAll('.lbw').forEach(e => e.innerHTML = lbHTML(e.id));
  const l = document.querySelector('.lbl');
  if (l) l.scrollTop = st;
  if (LBO) {
    const i = document.querySelector('.lbw .lbq');
    if (i && !i.dataset.f) {
      i.focus({ preventScroll: true });
    }
  }
}

// Buka/tutup kotak lokasi
function lbToggle(id) {
  LBO = LBO === id ? null : id;
  LBQ = '';
  if (LBO && CBO) {
    CBO = false;
    cbMount();
  }
  lbMount();
}

// Pilih kabupaten
function lbPickKab(i) {
  const s = S.c.kab, n = KABS[i].n;
  s.set = s.set.includes(n) ? s.set.filter(x => x !== n) : [...s.set, n];
  s.on = s.set.length ? 1 : 0;
  homeBody();
  if (!$('#results').hidden) {
    S.shown = 20;
    paint();
  }
  lbMount();
}

// Pilih kecamatan
function lbPick(i) {
  const s = S.c.area;
  if (i < 0) {
    s.set = [];
    S.c.kab = { on: 0, set: [] };
  } else {
    const n = LOCS[i].n;
    s.set = s.set.includes(n) ? s.set.filter(x => x !== n) : [...s.set, n];
  }
  s.on = s.set.length ? 1 : 0;
  if ($('#pm').classList.contains('open')) drawPref();
  else {
    homeBody();
    if (!$('#results').hidden) {
      S.shown = 20;
      paint();
    }
  }
  lbMount();
}

// Tutup kotak lokasi (klik luar / Esc)
document.addEventListener('click', e => {
  if (LBO && !e.target.closest('.lb')) {
    LBO = null;
    lbMount();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && LBO) {
    LBO = null;
    lbMount();
  }
});

// ===== L. Pilihan jenis penginapan =====

let CBO = false;
const CATN = cats.map(c => H.filter(h => h.cat === c).length);

// Label tombol jenis
function cbLabel() {
  const s = S.c.cat.set;
  return s.length ? (s.length < 3 ? s.join(', ') : s.length + ' jenis dipilih') : 'Semua Jenis';
}

// HTML kotak jenis
function cbHTML() {
  const sel = S.c.cat.set;
  const list = `<button class="lbi ${sel.length ? '' : 'on'}" onclick="cbPick(-1)"><span><b>Semua Jenis</b><small>${H.length} penginapan</small></span></button>` + cats.map((c, i) => `<button class="lbi ${sel.includes(c) ? 'on' : ''}" onclick="cbPick(${i})"><span><b>${esc(c)}</b></span><em>${CATN[i]}</em></button>`).join('');
  return `<div class="cb"><button class="lbt" onclick="cbToggle()" aria-expanded="${CBO}">🛏 <span>${esc(cbLabel())}</span><i>▾</i></button>${CBO ? `<div class="lbp"><div class="lbl">${list}</div></div>` : ''}</div>`;
}

// Pasang ulang kotak jenis
function cbMount() {
  const e = $('#cb-res');
  if (!e) return;
  const l = e.querySelector('.lbl'), st = l ? l.scrollTop : 0;
  e.innerHTML = cbHTML();
  const n = e.querySelector('.lbl');
  if (n) n.scrollTop = st;
}

// Buka/tutup kotak jenis
function cbToggle() {
  CBO = !CBO;
  if (CBO && LBO) {
    LBO = null;
    lbMount();
  }
  cbMount();
}

// Pilih jenis
function cbPick(i) {
  const s = S.c.cat;
  if (i < 0) s.set = [];
  else {
    const n = cats[i];
    s.set = s.set.includes(n) ? s.set.filter(x => x !== n) : [...s.set, n];
  }
  s.on = s.set.length ? 1 : 0;
  homeBody();
  if (!$('#results').hidden) {
    S.shown = 20;
    paint();
  }
}

// Tutup kotak jenis (klik luar / Esc)
document.addEventListener('click', e => {
  if (CBO && !e.target.closest('.cb')) {
    CBO = false;
    cbMount();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && CBO) {
    CBO = false;
    cbMount();
  }
});

// ===== M. Hotel acuan & tombol peta =====
let EDIT = false, MAPON = false;

// Kotak hotel acuan
function renderSim() {
  const a = $('#acuan');
  if (S.sim == null || EDIT) {
    a.innerHTML = `<h3>Penginapan Acuan</h3><label class="field"><span>🔎</span><input id="simq" list="hl" placeholder="Ketik nama penginapan yang kamu suka" autocomplete="off" oninput="pickSim(this.value)" onchange="pickSim(this.value)"><datalist id="hl">${H.map(h => `<option value="${esc(h.name)}">`).join('')}</datalist></label><p class="meta" style="margin:8px 0 0">Pilih dari daftar yang muncul saat mengetik.</p>`;
  } else {
    const h = H[S.sim];
    a.innerHTML = `<h3>Penginapan Acuan</h3><div class="acu"><div class="ph" style="${phStyle(h)}"></div><div class="cm"><b>${esc(h.name)}</b><div class="meta">📍 ${esc(h.kec)}, ${esc(h.kab)}</div><div class="meta"><span class="gold">★</span> <b>${rt(h.rating)}</b> (${nf(h.rev)} ulasan)</div></div><button class="btn ghost sm" onclick="EDIT=true;renderSim();$('#simq').focus()">⟳ Ganti</button></div>`;
  }
}

// Nama cocok -> jadikan acuan
function pickSim(v) {
  const h = H.find(x => x.name.toLowerCase() === v.trim().toLowerCase());
  if (h) {
    S.sim = h.id;
    EDIT = false;
    renderSim();
  }
}

// Tampilkan/sembunyikan peta
function toggleMap() {
  MAPON = !MAPON;
  $('#grid').classList.toggle('withmap', MAPON);
  $('#mapaside').hidden = !MAPON;
  $('#mapbtn').classList.toggle('on', MAPON);
  if (MAPON) map();
}

// ===== N. Mulai aplikasi =====
homeBody();
saveFav();
document.querySelector('nav button[data-v=home]').classList.add('on');
