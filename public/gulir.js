/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
/* Petunjuk geser: isi yang lebih lebar dari wadahnya memudar di tepi yang masih ada lanjutannya, dan diberi tulisan "Geser".
   Pakai: <script src="gulir.js" data-pilih=".tabel, .tab" data-sunyi=".tab" defer>. Yang "sunyi" hanya memudar, tanpa tulisan.
   Gayanya ([data-geser] dan .tanda-geser) ada di stylesheet halaman. Berkas ini sama di semua situs asaiko. */
(function () {
  'use strict';
  var s = document.currentScript, PILIH = s.getAttribute('data-pilih'), SUNYI = s.getAttribute('data-sunyi');
  var daftar = new Map(), menunggu = false;
  var PANAH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

  function nilai(el) {
    var tanda = daftar.get(el), sisa = el.scrollWidth - el.clientWidth, x = Math.abs(el.scrollLeft);
    var arah = sisa < 4 ? '' : [x > 3 ? 'kiri' : '', x < sisa - 3 ? 'kanan' : ''].join(' ').trim();
    // Bilah gulir tegak yang memakan tempat (komputer) ikut memudar bila tepinya dipudarkan; di sana cukup tulisannya.
    if (el.offsetWidth - el.clientWidth > 6) arah = '';
    if (el.getAttribute('data-geser') !== arah) el.setAttribute('data-geser', arah);
    if (!tanda) return;
    var teks = document.documentElement.lang === 'en' ? 'Scroll sideways' : 'Geser ke samping';
    if (tanda.firstChild.data !== teks) tanda.firstChild.data = teks;
    tanda.hidden = sisa < 4;
    tanda.classList.toggle('selesai', x >= sisa - 3);
  }
  function semua() {
    menunggu = false;
    daftar.forEach(function (tanda, el) { if (!el.isConnected) { ukuran.unobserve(el); daftar.delete(el); } });
    document.querySelectorAll(PILIH).forEach(function (el) {
      if (!daftar.has(el)) {
        var tanda = null;
        if (!SUNYI || !el.matches(SUNYI)) {
          tanda = document.createElement('div');
          tanda.className = 'tanda-geser'; tanda.hidden = true; tanda.setAttribute('aria-hidden', 'true');
          tanda.innerHTML = ' ' + PANAH;
          el.before(tanda);
        }
        daftar.set(el, tanda);
        el.addEventListener('scroll', function () { nilai(el); }, { passive: true });
        ukuran.observe(el);
      }
      nilai(el);
    });
  }
  function jadwalkan() { if (!menunggu) { menunggu = true; requestAnimationFrame(semua); } }
  var ukuran = new ResizeObserver(jadwalkan);
  function mulai() {
    new MutationObserver(jadwalkan).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(jadwalkan).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    addEventListener('load', jadwalkan);
    semua();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
