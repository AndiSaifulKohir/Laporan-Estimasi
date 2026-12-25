/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Sumber resmi sebuah analisis: surat edarannya sendiri, dan rujukan silang ke Permen yang tercetak di belakang nama analisis.
import { BIDANG_AWAL, bidangAnalisis, EDARAN, lampiranAnalisis } from './bidang.js';

/** "Pagar ... (Lihat Permen PUPR Nomor 8 ...)" menjadi nama pekerjaan dan rujukannya. */
export function pisahRujukan(nama) {
  const m = /^(.*\S)\s*\((lihat (?:permen|peraturan) .*)\)\s*$/is.exec(nama ?? '');
  return m ? { nama: m[1], rujukan: m[2] } : { nama: nama ?? '', rujukan: '' };
}
/** "Lihat Permen PUPR Nomor 8 Tahun 2023 Lampiran B U.1.1.1 (c)" menjadi "Permen PUPR 08/2023/B/U.1.1.1(c)"; pola lain dibiarkan utuh. */
export function rujukanSingkat(rujukan) {
  const m = /^lihat (?:permen pupr|peraturan menteri pekerjaan umum dan perumahan rakyat) nomor (\d+) tahun (\d{4}) lampiran (\w+) (.+)$/i.exec(rujukan);
  return m ? `Permen PUPR ${m[1].padStart(2, '0')}/${m[2]}/${m[3]}/${m[4].replace(/^U\s+/, 'U.').replace(/\s+/g, '')}` : rujukan.replace(/^lihat /i, '');
}
/** @returns { edaran, permen: '' bila tidak ada, lengkap: kalimat utuhnya } */
export function sumberResmi(a) {
  const { nama, hal, pdf } = a;
  const { rujukan } = pisahRujukan(nama);
  return { edaran: `SE 47/2026 ${bidangAnalisis(a) === BIDANG_AWAL ? '' : `Lamp. ${lampiranAnalisis(a)} `}${hal ? `hal. ${hal}` : `PDF hal. ${pdf}`}`, permen: rujukan && rujukanSingkat(rujukan),
    lengkap: [`Lampiran ${lampiranAnalisis(a)} ${EDARAN}, ${hal ? `hal. ${hal} (PDF hal. ${pdf})` : `PDF hal. ${pdf}`}`, rujukan].filter(Boolean).join('. ') };
}
