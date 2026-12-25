/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Bidang pekerjaan dalam SE Dirjen Bina Konstruksi 47/SE/Dk/2026: lampiran asalnya dan berkas datanya.
export const BIDANG = {
  ck: { lampiran: 'VI', nama: 'Cipta Karya', berkas: 'ahsp-cipta-karya.json', kode: /^\d/ },
  sda: { lampiran: 'IV', nama: 'Sumber Daya Air', berkas: 'ahsp-sda.json', kode: /^(A|TM)\./ },
  bm: { lampiran: 'V', nama: 'Bina Marga', berkas: 'ahsp-bina-marga.json', kode: /^BM\./ }, // di lampiran tanpa "BM."; "A." sudah dipakai Sumber Daya Air
};
export const BIDANG_AWAL = 'ck'; // analisis tanpa tanda bidang berasal dari sini
export const EDARAN = 'SE Dirjen Bina Konstruksi 47/SE/Dk/2026';

export const bidangAnalisis = (a) => (Object.hasOwn(BIDANG, a.bidang ?? '') ? a.bidang : BIDANG_AWAL);
export const lampiranAnalisis = (a) => BIDANG[bidangAnalisis(a)].lampiran;
/** Bidang menurut bentuk kodenya, supaya alamat #/ahsp/<kode> bisa dibuka langsung; null bila tidak dikenal. */
export const bidangKode = (kode) => Object.keys(BIDANG).find((k) => BIDANG[k].kode.test(kode)) ?? null;
/** Data satu bidang, dengan tanda bidang di setiap analisisnya. */
export const tandaiBidang = (data, bidang) => (bidang === BIDANG_AWAL ? data : { ...data, analisis: data.analisis.map((a) => ({ ...a, bidang })) });
