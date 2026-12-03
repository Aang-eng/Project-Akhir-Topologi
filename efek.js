/* ============================================================
   BaliStay — EFEK GERAK
   Layar pembuka, progres scroll, reveal saat scroll, hitung naik,
   menu mobile, dan animasi kartu hasil.
   Dimuat paling akhir. Tidak mengubah logika di perhitungan.js,
   hanya membungkus beberapa fungsi di website.js.
   ============================================================ */
(function () {
  'use strict';

  const q = s => document.querySelector(s);
  const qa = s => document.querySelectorAll(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;
  const hdr = q('header');

  /* ---------- 1. Layar pembuka ---------- */
  const loader = q('#loader');
  const t0 = performance.now();
  function openSite() {
    if (!loader) { body.classList.add('ready'); return; }
    loader.classList.add('done');
    setTimeout(() => body.classList.add('ready'), reduce ? 0 : 450);
    setTimeout(() => loader.remove(), reduce ? 0 : 1500);
  }
  function whenReady() {
    const minWait = reduce ? 0 : 1300;
    setTimeout(openSite, Math.max(0, minWait - (performance.now() - t0)));
  }
  document.readyState === 'complete' ? whenReady() : addEventListener('load', whenReady);

  /* ---------- 2. Menu mobile ---------- */
  const burger = q('#burger'), mm = q('#mmenu');
  function closeMenu() {
    burger.classList.remove('on');
    mm.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Buka menu');
  }
  burger.addEventListener('click', () => {
    const open = !mm.classList.contains('open');
    burger.classList.toggle('on', open);
    mm.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
  });
  mm.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { closeMenu(); go(b.dataset.go); }));
  document.addEventListener('click', e => { if (!e.target.closest('#mmenu,#burger')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  function syncMenu(v) {
    mm.querySelectorAll('button').forEach(b => {
      const d = b.dataset.go;
      b.classList.toggle('on', d === v || (d === 'need' && v === 'results'));
    });
  }

  /* ---------- 3. Progres scroll & header ---------- */
  const prog = q('#sprog');
  let lastY = scrollY, ticking = false;
  function onScroll() {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    prog.style.setProperty('--sp', max > 0 ? Math.min(1, y / max) : 0);
    hdr.classList.toggle('sh', y > 8);
    if (mm.classList.contains('open') && Math.abs(y - lastY) > 30) closeMenu();
    if (y > lastY + 6 && y > 160) hdr.classList.add('hide');
    else if (y < lastY - 6 || y < 160) hdr.classList.remove('hide');
    lastY = y; ticking = false;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---------- 4. Isi beranda dari data ---------- */
  function searchArea(name) {
    S.c = defC();
    S.c.area = { on: 1, set: [name] };
    homeBody();
    searchNeed();
  }
  const locOf = n => LOCS.find(l => l.n === n);

  // chip kawasan melayang di hero
  const hf = q('#hfloat');
  ['Ubud', 'Seminyak', 'Uluwatu', 'Nusa Dua'].map(locOf).filter(Boolean).forEach((l, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hchip c' + i;
    b.style.setProperty('--i', i);
    b.setAttribute('aria-label', `Cari penginapan di ${l.n}`);
    b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z"/></svg><span>${esc(l.n)}</span><small>${l.c}</small>`;
    b.addEventListener('click', () => searchArea(l.n));
    hf.appendChild(b);
  });

  // angka ringkas
  const set = (id, v) => { const e = q(id); e.dataset.count = v; };
  set('#st-h', H.length);
  set('#st-a', areas.length);
  set('#st-c', cats.length);
  set('#st-r', H.reduce((t, h) => t + h.rev, 0));

  // kartu kawasan populer
  const kg = q('#kgrid');
  ['Seminyak', 'Ubud', 'Kuta', 'Canggu', 'Uluwatu', 'Nusa Dua'].map(locOf).filter(Boolean).forEach((l, i) => {
    const hs = H.filter(h => h.kec === l.n);
    const min = Math.min(...hs.map(h => h.price));
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'kcard';
    b.style.setProperty('--h', [152, 160, 168, 146, 176, 156][i]);
    b.innerHTML = `<span class="karr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span><h3>${esc(l.n)}</h3><p>${hs.length} penginapan, mulai ${rp(min)}</p>`;
    b.addEventListener('click', () => searchArea(l.n));
    kg.appendChild(b);
  });

  /* ---------- 5. Reveal saat scroll & hitung naik ---------- */
  qa('[data-stagger]').forEach(p => [...p.children].forEach((c, i) => {
    c.setAttribute('data-rv', '');
    c.style.setProperty('--d', (i * 0.09).toFixed(2) + 's');
  }));

  function countUp(el) {
    const to = +el.dataset.count;
    if (reduce) { el.textContent = nf(to); return; }
    const dur = 1600, start = performance.now();
    (function frame(t) {
      const p = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = nf(Math.round(to * e));
      if (p < 1) requestAnimationFrame(frame);
    })(start);
  }

  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      el.classList.add('in');
      if (el.dataset.count) countUp(el);
      if (el.hasAttribute('data-rv')) {
        const d = parseFloat(el.style.getPropertyValue('--d')) || 0;
        // lepas atribut setelah selesai supaya efek hover kartu tidak tertimpa
        setTimeout(() => { el.removeAttribute('data-rv'); el.style.removeProperty('--d'); }, (d + 1) * 1000 + 150);
      }
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  qa('[data-rv],[data-draw],[data-count]').forEach(el => io.observe(el));

  /* ---------- 6. Animasi kartu hasil (hanya kartu yang baru muncul) ---------- */
  const SEEN = { list: new Set(), flist: new Set() };
  function watchList(id) {
    const el = q('#' + id);
    new MutationObserver(() => {
      const now = new Set();
      let n = 0;
      el.querySelectorAll('.card').forEach(c => {
        const k = c.dataset.id;
        now.add(k);
        if (!SEEN[id].has(k) && !reduce) {
          c.classList.add('enter');
          c.style.setProperty('--d', Math.min(n, 9) * 70 + 'ms');
          n++;
        }
      });
      SEEN[id] = now;
    }).observe(el, { childList: true });
  }
  watchList('list');
  watchList('flist');

  /* ---------- 7. Pembungkus fungsi website.js ---------- */
  const _go = window.go;
  window.go = function (v, keep) {
    if (!keep) {
      if (v === 'results') SEEN.list = new Set();
      if (v === 'favs') SEEN.flist = new Set();
    }
    hdr.classList.remove('hide');
    closeMenu();
    const r = _go.apply(this, arguments);
    syncMenu(v);
    return r;
  };

  const _tf = window.tf;
  window.tf = function (id) {
    const r = _tf.apply(this, arguments);
    if (FAV.has(id)) {
      qa('.heart').forEach(h => { if (h.getAttribute('onclick') === `tf(${id})`) h.classList.add('pop'); });
    }
    return r;
  };

  const _detail = window.detail;
  window.detail = function (id, keep) {
    const box = q('#dbody2');
    box.classList.remove('fresh');
    const r = _detail.apply(this, arguments);
    if (!keep && !reduce) { void box.offsetWidth; box.classList.add('fresh'); }
    return r;
  };

  /* ---------- 8. Lencana favorit ---------- */
  const fc = q('#fcount'), mfc = q('#mfc');
  let lastFav = fc.textContent;
  mfc.textContent = lastFav;
  new MutationObserver(() => {
    const v = fc.textContent;
    mfc.textContent = v;
    if (v !== lastFav && !reduce) {
      fc.classList.remove('bump'); void fc.offsetWidth; fc.classList.add('bump');
    }
    lastFav = v;
  }).observe(fc, { childList: true, characterData: true, subtree: true });

  syncMenu('home');
})();
