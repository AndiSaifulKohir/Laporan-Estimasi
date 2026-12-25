# © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only
"""Susun hasil baca_berharga.py menjadi data analisis AHSP.

python -I tools/ahsp/susun_berharga.py <mentah.json> <lampiran.txt> data/ahsp-sda.json
(<lampiran.txt> dari `pdftotext -layout`, dipakai sebagai pembacaan kedua)

Tabelnya memuat harga contoh, jadi setiap koefisien diperiksa: koefisien x harga satuan = jumlah harga, lalu jumlah per bagian.
Analisis yang tidak lolos tetap disimpan dengan alasan di `ragu`; aplikasi tidak menghitung harga darinya. Harga contohnya tidak disimpan.
"""
import collections
import json
import re
import sys

JUDUL = re.compile(r'^([A-Z]{1,2}\.\s?\d+(?:\.\s?\w+)+)\.?\)?\s+(\S.*)$')
ANGKA = re.compile(r'^\d+(,\d+)?$')
RIBUAN = re.compile(r'^\d{1,3}(\.\d{3})+(,\d+)?$')
BAGIAN = re.compile(r'^(tenagakerja|tenaga|bahan|peralatan|alat)(/.*|\(.*\))?[*:)]*$')
KODE_AHSP = re.compile(r'^(A\.\d\.\d|B\.\d)')


SATUAN = set("oj oh jam hari m m' m1 m2 m3 kg ton liter l buah bh cm mm nos roll rol lembar galon batang unit ls titik pohon paket tube set zak".split())


def bersih(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def nama_bersih(s):
    """Huruf pertama kadang terlepas ("C erucuk dolken")."""
    return re.sub(r'^([A-Z]) (?=[a-z]{3})', r'\1', bersih(s))


SAMA = {'m’': "m'", 'M3': 'm3', 'M2': 'm2'}


def rapat(s):
    return re.sub(r'\s+', '', s or '')


def rupiah(s):
    s = rapat(s)
    if not re.match(r'^-?[\d.]*\d(,\d+)?$', s) or re.match(r'^0+(,0+)?$', s):
        return None
    return float(s.replace('.', '').replace(',', '.'))


def uang(s):
    """Harga contoh; angka yang terpotong lebar kolom (tanpa dua desimal) dianggap tidak terbaca."""
    return rupiah(s) if re.search(r',\d\d$', rapat(s)) else None


def bagi(garis, jangkar):
    """Bagi baris nama ke tiap jangkar (letak koefisien). Isi sel rata tengah, jadi titik tengah nama harus dekat dengan jangkarnya."""
    n, m = len(garis), len(jangkar)
    tak = float('inf')
    biaya = [[tak] * (n + 1) for _ in range(m + 1)]
    asal = [[0] * (n + 1) for _ in range(m + 1)]
    biaya[0][0] = 0
    for i in range(1, m + 1):
        for k in range(i, n + 1):
            for j in range(i - 1, k):
                if biaya[i - 1][j] == tak:
                    continue
                tengah = (garis[j][0] + garis[k - 1][0]) / 2
                b = biaya[i - 1][j] + abs(tengah - jangkar[i - 1]) ** 2
                if b < biaya[i][k]:
                    biaya[i][k], asal[i][k] = b, j
    if m == 0 or biaya[m][n] == tak:
        return None
    potong, k = [], n
    for i in range(m, 0, -1):
        potong.append((asal[i][k], k))
        k = asal[i][k]
    return list(reversed(potong))


def bagi_pasti(garis, jangkar, nomor, satuan):
    """Batas nama yang terlihat jelas di halaman: dari jarak antarbaris, atau dari nomor yang sejajar baris pertama nama."""
    ys = [g[0] for g in garis]
    if len(ys) < 2 or not jangkar:
        return None
    rapat_ = min(b - a for a, b in zip(ys, ys[1:]))
    awal = [0] + [i + 1 for i, (a, b) in enumerate(zip(ys, ys[1:])) if b - a > rapat_ * 1.1]
    potong = list(zip(awal, awal[1:] + [len(ys)]))
    if len(potong) == len(jangkar) and all(ys[a] - 4 <= j <= ys[b - 1] + 4 for (a, b), j in zip(potong, jangkar)):
        return potong
    awal = [next((i for i, y in enumerate(ys) if abs(y - n) < 2.6), None) for n in nomor]
    if len(awal) == len(jangkar) and None not in awal and awal[0] == 0 and len(set(awal)) == len(awal):
        potong = list(zip(awal, awal[1:] + [len(ys)]))
        for acuan in (jangkar, satuan):
            if len(acuan) == len(potong) and all(abs((ys[a] + ys[b - 1]) / 2 - j) <= 4 for (a, b), j in zip(potong, acuan)):
                return potong
    return None


def baca_daftar(kolom, daftar):
    kode = kolom.get('kode', [])
    garis = [g for g in kolom.get('uraian', [])]
    potong = bagi(garis, [k[0] for k in kode])
    if not kode or not potong:
        return
    ambil = lambda nama, y: bersih(' '.join(t for yy, _, t in kolom.get(nama, []) if abs(yy - y) < 8))
    for (y, _, k), (a, b) in zip(kode, potong):
        daftar.setdefault(rapat(k).rstrip('.'), dict(nama=bersih(' '.join(g[2] for g in garis[a:b])), satuan=ambil('satuan', y), tipe=ambil('tipe', y)))


def baris_tabel(kolom, kini, hal_pdf):
    """Baca satu potongan tabel ke dalam analisis `kini`."""
    dekat = lambda nama, y, batas=2.6: bersih(' '.join(t for yy, _, t in kolom.get(nama, []) if abs(yy - y) < batas))
    semua = collections.defaultdict(list)
    for nama, isi in kolom.items():
        for y, _, t in isi:
            k = next((k for k in semua if abs(k - y) < 2.6), y)
            semua[k].append((nama, t))
    urut = ['no', 'uraian', 'kode', 'satuan', 'koef', 'harga', 'jumlah']
    utuh = {y: rapat(''.join(t for _, t in sorted(v, key=lambda e: urut.index(e[0])))).lower() for y, v in semua.items()}
    # Garis pemisah: nomor kolom, judul bagian, dan baris jumlah.
    pemisah = []
    for y, s in sorted(utuh.items()):
        huruf = rapat(dekat('no', y)).rstrip('.')
        u = rapat(dekat('uraian', y)).lower()
        if re.sub(r'[().]', '', s).startswith('12345'):
            pemisah.append((y, 'x', None))
        elif re.match(r'^[a-c]?\.?jumlahharga(tenaga|bahan|peralatan|alat)', s) and not re.match(r'^d', s) and 'bahandan' not in s and 'tenagakerja,' not in s:
            pemisah.append((y, 'j', {'t': 'T', 'b': 'B', 'p': 'P', 'a': 'P'}[re.search(r'jumlahharga(.)', s)[1]]))
        elif re.match(r'^(d\.?)?jumlah', s):
            pemisah.append((y, 'd', None))
        elif huruf in ('E', 'F', 'D') or re.match(r'^(e\.?)?biayaumum|^(f\.?)?hargasatuanpekerjaan', s):
            pemisah.append((y, 'e' if huruf != 'F' else 'f', None))
        elif huruf in ('A', 'B', 'C', 'I', 'II', 'III', '') and not dekat('koef', y) and BAGIAN.match(u):
            pemisah.append((y, 'b', {'t': 'T', 'b': 'B', 'p': 'P', 'a': 'P'}[u[0]]))
    akhir = next((y for y, j, _ in pemisah if j in 'def'), 1e9)
    jangkar_semua = [(y, rapat(t)) for y, _, t in kolom.get('koef', []) if re.search(r'\d', t) and y < akhir - 3 and not any(abs(y - p) < 2.6 for p, *_ in pemisah)]
    batas = [(-1e9, 'x', None)] + [p for p in pemisah if p[0] <= akhir] + [(1e9, 'x', None)]
    for (y0, j0, b0), (y1, _, _) in zip(batas, batas[1:]):
        if j0 in 'def':
            break
        if j0 == 'b':
            kini['bagian'] = b0
        elif j0 == 'j':
            kini['jumlah'].setdefault(b0, []).append(next((r for r in [rupiah(t) for yy, _, t in kolom.get('jumlah', []) if abs(yy - y0) < 4.5] if r is not None), None))
        garis = [g for g in kolom.get('uraian', []) if y0 + 2.6 < g[0] < y1 - 2.6]
        jangkar = [k for k in jangkar_semua if y0 < k[0] < y1]
        nomor = [yy for yy, _, t in kolom.get('no', []) if y0 + 2.6 < yy < y1 - 2.6 and re.match(r'^\(?\*?\d+[.)*]*$', rapat(t))]
        if j0 == 'b' and jangkar and nomor and len(nomor) != len(jangkar):
            kini['ragu'].append('banyak nomor baris tidak sama dengan banyak koefisien')
        if not garis and not jangkar:
            continue
        if not jangkar:
            teks = bersih(' '.join(g[2] for g in garis))
            if re.search(r'\w', teks):
                kini['lepas'].append((kini['bagian'], teks))
            continue
        pasti = bagi_pasti(garis, [y for y, _ in jangkar], nomor, [g[0] for g in kolom.get('satuan', []) if y0 + 2.6 < g[0] < y1 - 2.6])
        potong = pasti or bagi(garis, [y for y, _ in jangkar])
        if not potong:
            kini['ragu'].append('nama baris tidak terbaca')
            continue
        rentang = [(min(garis[a][0], y), max(garis[b - 1][0], y)) for (y, _), (a, b) in zip(jangkar, potong)]
        isi = {}
        for nama in ('kode', 'satuan'):
            for yy, _, t in kolom.get(nama, []):
                if y0 + 2.6 < yy < y1 - 2.6:
                    isi.setdefault((nama, min(range(len(rentang)), key=lambda i: max(rentang[i][0] - yy, yy - rentang[i][1], 0))), []).append(t)
        for i, ((y, k), (a, b)) in enumerate(zip(jangkar, potong)):
            nama = nama_bersih(' '.join(g[2] for g in garis[a:b]))
            if not pasti and abs((garis[a][0] + garis[b - 1][0]) / 2 - y) > 4:
                kini['ragu'].append('batas nama baris tidak pasti: ' + nama[:40])
            kini['baris'].append(dict(halPdf=hal_pdf, bagian=kini['bagian'], uraian=nama, kode=bersih(' '.join(isi.get(('kode', i), []))), satuan=SAMA.get(rapat(''.join(isi.get(('satuan', i), []))), bersih(' '.join(isi.get(('satuan', i), [])))), koef=k, harga=uang(dekat('harga', y)), jumlah=uang(dekat('jumlah', y))))
    tutup = any(j in 'ef' for _, j, _ in pemisah)
    if akhir < 1e9:
        kini['total'] = next((r for r in [rupiah(t) for yy, _, t in kolom.get('jumlah', []) if abs(yy - akhir) < 8] if r is not None), None)
        for y, s in utuh.items():
            m = re.search(r'pekerjaan(?:per)?-?per-?([\w’\']+?)(?=\(|[\d]{2}|$)|per-([\w’\']+)', s) if 'hargasatuanpekerjaan' in s else None
            if m:
                kini['per'] = m[1] or m[2]
    return tutup


CATATAN = re.compile(r'^(catatan|keterangan|\*|\d\)|\(\*|ket\.)', re.I)
PENJELASAN = re.compile(r'\s+(Pada perhitungan|Pada lima tahun|Bangunan pengukur|Jembatan Sementara merupakan|Koefisien Tenaga|ANALISIS|Untuk kedalaman|Diasumsikan|Semua tipe|merupakan|Penghamparan \(|Untuk ini|Perataan \+|Permasalahan).*$')


def baca(mentah):
    analisis, daftar, induk = [], {}, {}
    kini = judul = None
    hal = ''
    for hal_pdf, isi in mentah:
        for jenis, v in isi:
            if jenis == 'l':
                teks = v[1]
                m = re.match(r'^-\s?(\d+)\s?-$', teks.strip())
                if m:
                    hal = m[1]
                    continue
                m = JUDUL.match(teks)
                if m:
                    if judul and not judul['dipakai']:
                        induk.setdefault(judul['kode'], bersih(judul['nama']))
                    judul = dict(kode=rapat(m[1]).rstrip('.'), nama=m[2], baris=1, dipakai=False)
                elif judul and not judul['dipakai'] and judul['baris'] < 5:
                    judul['nama'] += ' ' + teks
                    judul['baris'] += 1
                elif kini and kini['tutup'] and judul['dipakai'] and hal_pdf == kini['halAkhir'] and (CATATAN.match(teks) or kini['kaki']) and len(kini['kaki']) < 14 and not re.match(r'^(untuk kedalaman|koefisien tenaga)', teks, re.I) and not kini['kakiTutup']:
                    kini['kaki'].append(teks)
                elif kini:
                    kini['kakiTutup'] = True
                continue
            peta = v['peta'] or []
            if 'tipe' in peta:
                baca_daftar(v['kolom'], daftar)
                continue
            if 'jumlah' not in peta:
                continue
            baru = judul and not judul['dipakai']
            if baru or kini is None or kini['tutup']:
                if kini and not kini['tutup']:
                    kini['ragu'].append('baris penutup tabel tidak ada')
                sama = not baru
                kini = dict(kode=judul['kode'] if judul else '', nama=bersih(judul['nama']) if judul else '', hal=hal, halPdf=hal_pdf, baris=[], lepas=[], ragu=[], catatan=[], kaki=[], kakiTutup=False, halAkhir=hal_pdf, bagian=None, jumlah={}, total=None, per='', tutup=False)
                if sama:
                    kini['ragu'].append('tabel tanpa judul sendiri')
                if judul:
                    judul['dipakai'] = True
                analisis.append(kini)
            if baris_tabel(v['kolom'], kini, hal_pdf):
                kini['tutup'] = True
            kini['halAkhir'] = hal_pdf
    return analisis, daftar, induk


def periksa(a):
    ragu = a['ragu']
    if not a['tutup']:
        ragu.append('baris penutup tabel tidak ada')
    per_bagian = collections.defaultdict(float)
    a['diperiksa'] = 0
    for b in a['baris']:
        k = b['koef']
        if ANGKA.match(k):
            b['nilai'] = float(k.replace(',', '.'))
        elif re.match(r'^0\.\d+$', k):
            b['nilai'] = float(k)
            b['ket'] = 'Tertulis ' + k + ' di lampiran, dengan titik desimal.'
        elif RIBUAN.match(k):
            b['nilai'] = rupiah(k)
        else:
            ragu.append('koefisien tidak terbaca: ' + k[:30])
            continue
        if not b['nilai']:
            ragu.append('koefisien tertulis nol: ' + b['uraian'][:40])
        if not re.search(r'[A-Za-z]{2}', b['uraian']) or not b['satuan']:
            ragu.append('nama atau satuan kosong')
        elif b['satuan'].lower() not in SATUAN:
            ragu.append('satuan tidak dikenal: ' + b['satuan'])
        if b['bagian'] is None:
            ragu.append('bagian tidak diketahui: ' + b['uraian'][:30])
        if KODE_AHSP.match(b['kode']):
            b['ket'] = 'Harga satuannya dari analisis lain (' + b['kode'] + ').'
        if b['harga'] is not None and b['jumlah'] is not None:
            desimal = len(k.split(',')[1]) if ',' in k else 0
            beda = abs(b['nilai'] * b['harga'] - b['jumlah'])
            if beda > max(1, 0.51 * 10 ** -desimal * b['harga'] + 0.01 * b['nilai'] + 0.02):
                ragu.append('koefisien x harga tidak sama dengan jumlah di lampiran: ' + b['uraian'][:40])
            else:
                a['diperiksa'] += 1
                b['cocok'] = True
        if b['jumlah'] is not None:
            per_bagian[b['bagian']] += b['jumlah']
    for g, daftar in a['jumlah'].items():
        for j in daftar:
            if j is not None and per_bagian.get(g) and abs(per_bagian[g] - j) > max(2, 0.00002 * j):
                (a['catatan'] if all(b.get('cocok') for b in a['baris'] if b['bagian'] == g) else ragu).append('jumlah bagian %s tidak sama dengan isi barisnya' % {'T': 'tenaga kerja', 'B': 'bahan', 'P': 'peralatan'}[g])
    if not any('nilai' in b for b in a['baris']):
        ragu[:] = ['tabel tanpa koefisien yang terbaca']
    for g, teks in a['lepas']:
        ragu.append('tulisan tanpa koefisien: ' + teks[:60])
    a['ragu'] = list(dict.fromkeys(ragu))
    return a


def baca_kedua(analisis, halaman):
    """Bandingkan dengan teks pdftotext -layout: tiap koefisien harus muncul berurutan di halaman itu, sebaris dengan satuan atau kodenya bila tertulis."""
    letak = {}
    for a in analisis:
        for b in a['baris']:
            hal = b['halPdf']
            baris = halaman[hal - 1].splitlines()
            pola = re.compile(r'(?<![\d.,])' + re.escape(b['koef']) + r'(?![\d.,]*\d)')
            ada = [i for i in range(letak.get(hal, 0), len(baris)) if pola.search(re.sub(r'(?<=\d) (?=[,.]\d)', '', baris[i]))]
            if not ada:
                a['ragu'].append('pembacaan kedua berbeda: ' + b['uraian'][:40] + ' ' + b['koef'])
                continue
            sekitar = lambda i: rapat(' '.join(baris[max(0, i - 3):i + 4])).lower().replace('’', "'")
            # Angka yang sama bisa sudah muncul di hitungan produktivitas di atasnya, jadi dipilih yang satuannya juga sama.
            sama = next((i for i in ada if rapat(b['satuan']).lower() in sekitar(i)), None)
            letak[hal] = (ada[0] if sama is None else sama) + 1
            if sama is None:
                a['ragu'].append('satuan berbeda di pembacaan kedua: ' + b['uraian'][:40])


# Judul bab ditulis tangan: di halaman lampiran judulnya tersambung dengan penjelasan panjang.
BAB_SDA = {'A.1': 'Cara manual', 'A.2': 'Cara semi mekanis', 'A.3': 'Cara mekanis', 'A.5': 'Contoh bendungan dan waduk',
           'A.1.01': 'Pekerjaan tanah', 'A.1.02': 'Pekerjaan pasangan', 'A.1.03': 'Pekerjaan beton', 'A.1.04': 'Dewatering', 'A.1.05': 'Pemancangan dan tiang bor', 'A.1.06': 'Pintu air dan hidromekanik', 'A.1.07': 'Pekerjaan pantai', 'A.1.08': 'Pekerjaan lain-lain',
           'A.2.01': 'Pekerjaan tanah', 'A.2.02': 'Pekerjaan pasangan', 'A.2.03': 'Pekerjaan beton', 'A.2.05': 'Pemancangan dan tiang bor', 'A.2.08': 'Pekerjaan lain-lain',
           'A.3.01': 'Gali, muat, dan angkut tanah dan batu', 'A.3.02': 'Irigasi dan rawa', 'A.3.03': 'Pengerukan sedimen dan gulma air', 'A.3.04': 'Pekerjaan beton', 'A.3.05': 'Pemancangan', 'A.3.06': 'Pondasi tiang bor', 'A.3.07': 'Pekerjaan pantai', 'A.3.08': 'Air tanah dan pipa air baku', 'A.3.09': 'Pekerjaan lain-lain', 'A.3.10': 'Pintu air dan hidromekanik', 'A.3.11': 'Pekerjaan pasangan'}


def main():
    with open(sys.argv[1], encoding='utf-8') as f:
        analisis, daftar, induk = baca(json.load(f))
    with open(sys.argv[2], encoding='utf-8') as f:
        baca_kedua(analisis, f.read().split('\f'))
    analisis = [a for a in analisis if any(re.search(r'\d', b['koef']) for b in a['baris']) and not a['nama'].startswith('Contoh HPS') and not a['kode'].startswith('TM.')]
    tanpa_titik = {re.sub(r'\W', '', k): k for k in daftar}
    kali, keluar = collections.Counter(), []
    for a in analisis:
        periksa(a)
        kode = a['kode']
        kali[kode] += 1
        di = kode if kode in daftar else tanpa_titik.get(re.sub(r'\W', '', kode))
        d = daftar.get(di, {})
        if kali[kode] > 1:
            a['catatan'].append('Lampiran memakai kode %s dua kali; ini yang di halaman %s.' % (kode, a['hal']))
            if d.get('nama') and kali[kode] == 2 and 'tanpa judul' in ' '.join(a['ragu']):
                a['ragu'].append('kode muncul lebih dari sekali')
            kode += '_%d' % kali[kode]
        satuan = next((x for x in (SAMA.get(d.get('satuan'), d.get('satuan')), a['per'], (re.match(r'^(?:Contoh )?1 (m[23]?|titik|ton|buah)\b', a['nama']) or [0, ''])[1]) if x and x != '-'), '').replace('m3gulma', 'm3')
        if not satuan:
            a['ragu'].append('satuan pekerjaan tidak tertulis')
        r = []
        for b in a['baris']:
            x = [b['bagian'] or '', b['uraian'], b['kode'] if b['kode'] != '-' else '', b['satuan'], b.get('nilai'), b['koef']]
            if b.get('ket'):
                x += [0, b['ket']]
            r.append(x)
        o = dict(kode=kode, nama=PENJELASAN.sub('', a['nama']), satuan=satuan, hal=a['hal'], pdf=a['halPdf'], baris=r)
        if d.get('tipe'):
            o['tipe'] = d['tipe']
        if di != a['kode']:
            o['kodeDaftar'] = di or ''
        catatan = bersih(' '.join(a['kaki'] + [c[0].upper() + c[1:] + '.' * (not c.endswith('.')) for c in a['catatan']]))
        if catatan:
            o['catatan'] = catatan
        if a['ragu']:
            o['ragu'] = list(dict.fromkeys(a['ragu']))
        keluar.append(o)
    ada = {o.get('kodeDaftar') or o['kode'] for o in keluar}
    tanpa = [k for k in daftar if k not in ada]
    dipakai = {'.'.join(o['kode'].split('.')[:n]) for o in keluar for n in range(1, 9)}
    judul = BAB_SDA | {k: PENJELASAN.sub('', n)for k, n in induk.items() if k.count('.') > 2 and len(PENJELASAN.sub('', n)) < 110 and k in dipakai and k not in ada and re.match(r'[A-Z0-9]', n)}
    with open(sys.argv[3], 'w', encoding='utf-8') as f:
        json.dump(dict(analisis=keluar, tanpaTabel=tanpa, judul=judul), f, ensure_ascii=False, separators=(',', ':'))
    baris = [b for a in analisis for b in a['baris']]
    print(len(keluar), 'analisis;', sum('ragu' in a for a in keluar), 'ragu;', len(daftar), 'di daftar;', len(tanpa), 'tanpa tabel sendiri;', len(baris), 'baris;', sum(bool(b.get('cocok')) for b in baris), 'cocok hitungannya')
    print(collections.Counter(re.sub(r':.*', '', q) for a in keluar for q in a.get('ragu', [])).most_common())


if __name__ == '__main__':
    main()
