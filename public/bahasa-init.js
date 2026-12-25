/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Bahasa ID | EN, dipilih sebelum halaman tampil. Aturannya sama dengan /assets/js/bahasa.js di
// asaiko.work (sengaja disalin supaya portal tidak bergantung pada situs lain):
// cookie `bahasa` menang; tanpa cookie -> EN bila bahasa perangkat bukan Indonesia DAN zona waktu
// bukan WIB/WITA/WIT; selain itu ID. Cookie hanya ditulis saat tombol ID | EN ditekan.
(function () {
  var html = document.documentElement;

  function bacaCookie() {
    try {
      var m = /(?:^|;\s*)bahasa=(id|en)(?:;|$)/.exec(document.cookie);
      return m ? m[1] : null;
    } catch (e) {
      return null;
    }
  }

  function deteksi() {
    var ls = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; i < ls.length; i++) if (/^(id|in)(-|$)/i.test(String(ls[i] || ''))) return 'id';
    var tz;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
    return ['Asia/Jakarta', 'Asia/Pontianak', 'Asia/Makassar', 'Asia/Jayapura'].indexOf(tz) >= 0 ? 'id' : 'en';
  }

  var aktif = bacaCookie() || deteksi();
  html.lang = aktif;

  window.PortalBahasa = {
    aktif: function () { return aktif; },
    // Simpan pilihan (cookie untuk seluruh asaiko.work, 1 tahun) lalu beri tahu halaman.
    ganti: function (b) {
      if (b !== 'id' && b !== 'en') return;
      var atr = '; Path=/; Max-Age=31536000; SameSite=Lax';
      if (/(^|\.)asaiko\.work$/.test(location.hostname)) atr += '; Domain=asaiko.work';
      if (location.protocol === 'https:') atr += '; Secure';
      try { document.cookie = 'bahasa=' + b + atr; } catch (e) {}
      if (b === aktif) return;
      aktif = b;
      html.lang = b;
      document.dispatchEvent(new CustomEvent('bahasa:ganti', { detail: { bahasa: b } }));
    },
  };
})();
