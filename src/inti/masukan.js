/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Tautan masukan. Saluran yang tujuannya kosong tidak ikut, supaya tidak ada tombol yang buntu.

/** `saluran`: { github: 'https://github.com/pemilik/repo', email, whatsapp: nomor dengan kode negara }. */
export function tautanMasukan(saluran, judul, isi) {
  const j = encodeURIComponent(judul), b = encodeURIComponent(isi), nomor = String(saluran.whatsapp || '').replace(/\D/g, '').replace(/^0/, '62');
  return [
    saluran.email && { jenis: 'email', href: `mailto:${saluran.email}?subject=${j}&body=${b}` },
    nomor && { jenis: 'whatsapp', href: `https://wa.me/${nomor}?text=${encodeURIComponent(`${judul}\n${isi}`)}` },
    saluran.github && { jenis: 'github', href: `${saluran.github}/issues/new?title=${j}&body=${b}` },
  ].filter(Boolean);
}
