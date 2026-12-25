# © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only
"""Baca Lampiran VI (PDF) menjadi baris teks dan sel tabel per halaman.

python -I tools/ahsp/baca_pdf.py <Lampiran_VI.pdf> <mentah.json>
Perlu: pip install pdfplumber
"""
import json
import sys
from functools import partial
from multiprocessing import Pool

import pdfplumber


def baca(jalur, halaman):
    keluar = []
    with pdfplumber.open(jalur) as pdf:
        for n in halaman:
            hal = pdf.pages[n]
            tabel = hal.find_tables()
            isi = [(t.bbox[1], 't', t.extract()) for t in tabel]
            baris = {}
            for w in hal.extract_words(x_tolerance=1.5, y_tolerance=3):
                x, y = (w['x0'] + w['x1']) / 2, (w['top'] + w['bottom']) / 2
                if any(t.bbox[0] - 2 <= x <= t.bbox[2] + 2 and t.bbox[1] - 1 <= y <= t.bbox[3] + 1 for t in tabel):
                    continue
                atas = next((k for k in baris if abs(k - w['top']) < 3.5), w['top'])
                baris.setdefault(atas, []).append(w)
            for atas, kata in baris.items():
                kata.sort(key=lambda w: w['x0'])
                isi.append((atas, 'l', (round(kata[0]['x0']), ' '.join(w['text'] for w in kata))))
            isi.sort(key=lambda e: e[0])
            keluar.append((n + 1, [(jenis, nilai) for _, jenis, nilai in isi]))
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
