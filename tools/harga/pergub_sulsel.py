# © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only
"""Ambil harga konstruksi dari Lampiran I Pergub Sulawesi Selatan 10/2025 (Standar Harga Satuan 2026).

python -I tools/harga/pergub_sulsel.py <pergub.pdf> data/harga-sulsel-2026.json     (perlu pdfplumber)

Yang diambil: bahan bangunan (hal. PDF 6 sampai 48), upah tenaga konstruksi (326, 327), dan sewa alat per jam (330 sampai 333).
Baris tabel yang tidak terbaca utuh menghentikan alat ini; tidak ada yang dilewati diam-diam.
"""
import json
import re
import sys

import pdfplumber

HALAMAN = [*range(6, 49), 326, 327, *range(330, 334)]
UPAH = re.compile(r'^Tenaga (Pekerja|Tukang|Kepala Tukang|Mandor|(Pembantu )?Juru Ukur|(Pembantu )?Mekanik|Operator Alat Berat)$')
ZONA = re.compile(r'[\s.]*Zona\s*([12])\s*$')
RUPIAH = re.compile(r'^\d{1,3}(\.\d{3})*$')


def bersih(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def jenis(grup, nama, satuan):
    if grup.startswith('Bahan Bangunan'):
        return 'B'
    if UPAH.match(nama):
        return 'T'
    return 'P' if nama.startswith('Sewa ') and satuan == 'Jam' else None


def ambil(berkas):
    hasil, grup = {}, ''
    with pdfplumber.open(berkas) as pdf:
        for hal in HALAMAN:
            for tabel in pdf.pages[hal - 1].extract_tables():
                for baris in tabel:
                    sel = [bersih(c) for c in baris]
                    if len(sel) != 5:
                        raise ValueError(f'hal. {hal}: {sel}')
                    if sel[0].startswith('KODE'):
                        continue
                    if not sel[0]:
                        grup = ' '.join(filter(None, sel)) or grup
                        continue
                    _, nama, spek, satuan, harga = sel
                    j = jenis(grup, nama, satuan)
                    if not j:
                        continue
                    if not RUPIAH.match(harga):
                        raise ValueError(f'hal. {hal}: harga {harga!r}')
                    z = ZONA.search(' ' + spek)
                    zona = int(z.group(1)) if z else 0
                    spek = ZONA.sub('', ' ' + spek).strip(' .')
                    kunci = (j, *(re.sub(r'[\W_]+', ' ', x.lower()).strip() for x in (nama, spek, satuan)))
                    isi = hasil.setdefault(kunci, [j, nama, spek, satuan, None, None, None])
                    if isi[4 + zona]:
                        raise ValueError(f'hal. {hal}: harga ganda {kunci} zona {zona}')
                    isi[4 + zona] = [int(harga.replace('.', '')), hal]
    return list(hasil.values())


baris = ambil(sys.argv[1])
isi = {
    'sumber': 'Pergub Sulsel 10/2025, SSH 2026',
    'judul': 'Peraturan Gubernur Sulawesi Selatan Nomor 10 Tahun 2025, Lampiran I Standar Harga Satuan, tahun anggaran 2026',
    'tanggal': '2025-06-30',
    'wilayah': 'Sulawesi Selatan',
    'kolom': ['jenis', 'nama', 'spesifikasi', 'satuan', '[harga, hal. PDF] tanpa zona', 'zona 1', 'zona 2'],
}
with open(sys.argv[2], 'w', encoding='utf-8', newline='\n') as f:
    kepala = json.dumps(isi, ensure_ascii=False, indent=1)[:-2]
    f.write(kepala + ',\n "baris": [\n' + ',\n'.join(json.dumps(b, ensure_ascii=False, separators=(',', ':')) for b in baris) + '\n ]\n}\n')
print({j: sum(b[0] == j for b in baris) for j in 'TBP'})
