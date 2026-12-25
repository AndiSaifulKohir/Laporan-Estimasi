# © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only
"""Baca lampiran yang tabelnya memuat harga contoh (SDA, Bina Marga) menjadi baris teks dan baris tabel per halaman.

python -I tools/ahsp/baca_berharga.py <lampiran.pdf> <mentah.json>
Beberapa baris sering digabung dalam satu sel, jadi isinya dibaca menurut letak kata, bukan menurut sel.
Perlu: pip install pdfplumber
"""
import json
import re
import sys
from functools import partial
from multiprocessing import Pool

import pdfplumber

KUNCI = {'no': 'no', 'uraian': 'uraian', 'komponen': 'uraian', 'itempekerjaan': 'uraian', 'kode': 'kode', 'satuan': 'satuan', 'koefisien': 'koef', 'perkiraankuantitas': 'koef', 'kuantitas': 'koef', 'keterangan': 'ket', 'hargasatuan': 'harga', 'jumlahharga': 'jumlah', 'normatif/informatif': 'tipe'}


def rapat(s):
    return re.sub(r'\s+|\(rp\.?\)|\.$', '', (s or '').lower()).replace('no.', 'no')


def kata_ke_baris(kata, batas=3.0):
    """Gabungkan kata sebaris; tiap baris: (y tengah, x kiri, teks)."""
    baris = []
    for w in sorted(kata, key=lambda w: ((w['top'] + w['bottom']) / 2, w['x0'])):
        y = (w['top'] + w['bottom']) / 2
        cocok = next((b for b in reversed(baris[-6:]) if abs(b[0] - y) < batas), None)
        if cocok:
            cocok[1].append(w)
        else:
            baris.append([y, [w]])
    hasil = []
    for y, isi in baris:
        isi.sort(key=lambda w: w['x0'])
        hasil.append((round(y, 1), round(isi[0]['x0']), ' '.join(w['text'] for w in isi)))
    return sorted(hasil)


def kolom_tabel(t, isi):
    """Peta kolom {nama: (kiri, kanan)} dari baris judul, atau None."""
    for n in range(min(3, len(isi))):
        peta, kini = {}, None
        for sel, teks in zip(t.rows[n].cells, isi[n]):
            nama = KUNCI.get(rapat(teks))
            if nama and nama not in peta and sel:
                peta[nama], kini = [sel[0], sel[2]], nama
            elif sel and kini and not rapat(teks):
                peta[kini][1] = sel[2]
        if 'uraian' in peta and ('koef' in peta or 'tipe' in peta):
            return peta, t.rows[n].bbox[3]
    return None, None


def baca(jalur, halaman):
    keluar = []
    with pdfplumber.open(jalur) as pdf:
        for n in halaman:
            hal = pdf.pages[n]
            tabel, isi = [], []
            for t in hal.find_tables():
                x = t.extract()
                peta, bawah = kolom_tabel(t, x)
                tabel.append((t.bbox, peta, bawah, [len(x), len(x[0])]))
            kata = hal.extract_words(x_tolerance=1.5, y_tolerance=3)
            dalam = [[] for _ in tabel]
            luar = []
            for w in kata:
                x, y = (w['x0'] + w['x1']) / 2, (w['top'] + w['bottom']) / 2
                i = next((i for i, (b, *_) in enumerate(tabel) if b[0] - 2 <= x <= b[2] + 2 and b[1] - 1 <= y <= b[3] + 1), None)
                (luar if i is None else dalam[i]).append(w)
            isi += [(y, 'l', (x, teks)) for y, x, teks in kata_ke_baris(luar)]
            for (bbox, peta, bawah, ukuran), ws in zip(tabel, dalam):
                kolom = {}
                if peta:
                    for w in ws:
                        x, y = (w['x0'] + w['x1']) / 2, (w['top'] + w['bottom']) / 2
                        if y < bawah - 1:
                            continue
                        nama = next((k for k, (a, b) in peta.items() if a <= x <= b), None) or min(peta, key=lambda k: min(abs(x - peta[k][0]), abs(x - peta[k][1])))
                        kolom.setdefault(nama, []).append(w)
                    kolom = {k: kata_ke_baris(v) for k, v in kolom.items()}
                isi.append((bbox[1], 't', dict(peta=peta and sorted(peta), kolom=kolom, baris=None if peta else kata_ke_baris(ws), ukuran=ukuran)))
            isi.sort(key=lambda e: e[0])
            keluar.append((n + 1, [(j, v) for _, j, v in isi]))
            hal.close()
    return keluar


if __name__ == '__main__':
    pdf, tujuan = sys.argv[1:3]
    with pdfplumber.open(pdf) as p:
        jumlah = len(p.pages)
    potongan = [range(i, min(jumlah, i + 20)) for i in range(0, jumlah, 20)]
    with Pool() as pool:
        hasil = [h for bagian in pool.imap(partial(baca, pdf), potongan) for h in bagian]
    with open(tujuan, 'w', encoding='utf-8') as f:
        json.dump(hasil, f, ensure_ascii=False)
    print(len(hasil), 'halaman')
