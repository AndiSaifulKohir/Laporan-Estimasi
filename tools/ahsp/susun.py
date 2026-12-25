# © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only
"""Susun hasil baca_pdf.py menjadi data analisis AHSP.

python -I tools/ahsp/susun.py <mentah.json> data/ahsp-cipta-karya.json

Analisis yang tidak terbaca pasti tetap disimpan, tetapi diberi alasan di `ragu`.
Aplikasi tidak menghitung harga dari analisis yang ragu.
"""
import collections
import difflib
import json
import re
import sys

KODE = re.compile(r'^(\d+(?:\.\s?\w{1,3})+)\.?\)?\s+(.*)$')
KODE_DAFTAR = re.compile(r'^\d+(\.\w+)+\.?$')
ANGKA = re.compile(r'^\d+(,\d+)?$')
RIBUAN = re.compile(r'^\d{1,3}\.\d{3}$')
BAGIAN = re.compile(r'^(?:i{1,3}|[abc])?\.?(tenaga(?:kerja)?|bahan|peralatan|alat|material|unitpekerjaan|analisapekerjaan|lain-lain)(?:\*?\)|\(.*\))*$')
HAL_ISI = 158  # sebelum halaman ini: ketentuan umum dan daftar resmi
KUNCI = {'no': 'no', 'no.': 'no', 'uraian': 'uraian', 'kode': 'kode', 'satuan': 'satuan', 'koefisien': 'koef', 'keterangan': 'ket'}


def bersih(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def rapat(s):
    return re.sub(r'\s+', '', s or '').lower()


def rapikan_kode(k):
    return re.sub(r'\.([a-z])$', r'\1', rapat(k).rstrip('.'))


def kepala(baris):
    """Peta nama kolom ke indeks, atau None bila baris ini bukan judul tabel analisis."""
    peta = {}
    for i, sel in enumerate(baris):
        k = rapat(sel)
        n = KUNCI.get(k) or ('harga' if k.startswith('harga') else 'jumlah' if k.startswith('jumlah') else None)
        if n and n not in peta:
            peta[n] = i
    return peta if all(k in peta for k in ('uraian', 'satuan', 'koef')) else None


def petak(baris, peta):
    urut = sorted(peta.items(), key=lambda t: t[1])
    hasil = {}
    for j, (nama, i) in enumerate(urut):
        akhir = urut[j + 1][1] if j + 1 < len(urut) else len(baris)
        hasil[nama] = bersih(' '.join(x for x in baris[(0 if j == 0 else i):akhir] if x))
    return hasil


def baca_daftar(tabel, kolom, daftar, hal):
    """Daftar resmi: kode, nama, satuan, tipe, status."""
    judul = [rapat(x) for x in tabel[0]]
    if 'uraianpekerjaan' in judul and 'kode' in judul:
        kolom = [i for i, x in enumerate(judul) if x]
    elif not (kolom and len(judul) >= 5 and KODE_DAFTAR.match(judul[0] or '')):
        return None
    for b in tabel:
        v = [bersih(' '.join(x for x in b[i:(kolom[j + 1] if j + 1 < len(kolom) else len(b))] if x)) for j, i in enumerate(kolom)]
        if v and KODE_DAFTAR.match(rapat(v[0])):
            v += [''] * (5 - len(v))
            daftar.setdefault(rapikan_kode(v[0]), dict(nama=v[1], satuan=v[2], tipe=v[3], status=v[4], hal=hal))
    return kolom


def baca(mentah, bagian_besar):
    """`bagian_besar` diisi judul bab dan subbab (kode satu atau dua tingkat)."""
    analisis, daftar = [], {}
    sambung = subbab_kini = None
    kini = judul = peta = kolom = bagian = None
    lebar = 0
    dalam_catatan = False
    for hal_pdf, isi in mentah:
        hal = ''
        for jenis, nilai in isi:
            if jenis == 'l':
                x, teks = nilai
                m = re.match(r'^-\s?(\d+)\s?-$', teks.strip())
                if m:
                    hal = m[1]
                    continue
                # Nomor subbab 6 di lampiran keliru (6.1 muncul dua kali), jadi judul diikat ke kode analisis pertama di bawahnya.
                m = re.match(r'^(\d{1,2}(?:\.\d{1,2})?)\.?\s+([A-Z][^a-z]{3,}|Pekerjaan .+)$', teks)
                if m and x < 140 and hal_pdf >= HAL_ISI:
                    subbab = dict(tingkat=1 + ('.' in m[1]), nama=m[2].strip())
                    if subbab['tingkat'] == 1:
                        bagian_besar.setdefault(m[1], subbab['nama'])
                    else:
                        subbab_kini = subbab
                    sambung = subbab
                elif sambung and re.match(r'^[A-Z][^a-z]{3,}$', teks) or sambung and teks == 'Aksesories RISHA':
                    sambung['nama'] += ' ' + teks
                else:
                    sambung = None
                m = KODE.match(teks)
                if m and x < 140 and not re.match(r'^\d\.\d{3}$', rapat(m[1])):
                    judul = dict(kode=rapikan_kode(m[1]), nama=m[2], baris=1, dipakai=False)
                    dalam_catatan = False
                elif judul and not judul['dipakai'] and judul['baris'] < 5:
                    judul['nama'] += ' ' + teks
                    judul['baris'] += 1
                elif kini and judul and judul['dipakai']:
                    if re.match(r'^(\*+\)|catatan|keterangan)', teks.lower()):
                        dalam_catatan = True
                    if dalam_catatan and len(kini['catatan']) < 14:
                        kini['catatan'].append(teks)
                continue

            k = baca_daftar(nilai, kolom, daftar, hal_pdf)
            if k:
                kolom = k
                continue
            p, dipakai = kepala(nilai[0]), 1
            if not p and len(nilai) > 1:
                p, dipakai = kepala([(a or '') + (b or '') for a, b in zip(nilai[0], nilai[1])]), 2
            baris = nilai
            if p:
                peta, lebar = p, len(nilai[0])
                if judul and not judul['dipakai']:
                    if kini and not kini['tutup']:
                        kini['ragu'].append('baris penutup tabel tidak ada')
                    kini = dict(kode=judul['kode'], nama=bersih(judul['nama']), hal=hal, halPdf=hal_pdf, baris=[], catatan=[], ragu=[], tutup=False)
                    judul['dipakai'] = True
                    analisis.append(kini)
                    if subbab_kini:
                        bagian_besar.setdefault('.'.join(kini['kode'].split('.')[:2]), subbab_kini['nama'])
                    bagian = None
                elif kini['tutup']:
                    kini['ragu'].append('ada tabel kedua di bawah judul yang sama')
                baris = nilai[dipakai:]
            elif not kini or kini['tutup']:
                continue
            elif len(nilai[0]) != lebar:
                kini['ragu'].append('sambungan tabel berbeda jumlah kolom')
            for b in baris:
                s = rapat(''.join(x for x in b if x))
                if not s or re.match(r'^(1234567|jumlah|total|\(rp\)|[cd]\.?jumlah|[de]\.?(biaya|over))', s):
                    if re.match(r'^[de]\.?(biaya|over)', s):
                        kini['tutup'] = True
                    continue
                if re.match(r'^[ef]\.?harga', s) or s.startswith('hargasatuanpekerjaan'):
                    kini['tutup'] = True
                    continue
                d = petak(b, peta)
                m = BAGIAN.match(s)
                if m and not d['koef']:
                    bagian = {'t': 'T', 'b': 'B', 'm': 'B', 'p': 'P', 'a': 'P', 'u': 'U', 'l': 'L'}[m[1][0]]
                    if m[1] == 'analisapekerjaan':
                        bagian = 'U'
                    continue
                if not d['koef'] and not d['satuan'] and not d.get('kode') and not d.get('no') and kini['baris']:
                    kini['baris'][-1]['uraian'] += ' ' + d['uraian']
                    continue
                kini['baris'].append(dict(bagian=bagian, no=d.get('no', ''), uraian=d['uraian'], kode=d.get('kode', '') if d.get('kode', '') != '-' else '', satuan=d['satuan'], koef=d['koef']))
    return analisis, daftar


def periksa(a, daftar):
    """Rapikan satu analisis; semua yang tidak pasti dicatat di `ragu`."""
    ragu = a['ragu']
    d = daftar.get(a['kode'])
    if not a['tutup']:
        ragu.append('baris penutup tabel tidak ada')
    baris, induk = [], ''
    for b in a['baris']:
        m = re.match(r'^(\S+) (\d+,\d+)$', b['satuan'])
        if m and not b['koef']:
            b['satuan'], b['koef'] = m.groups()
        if not b['koef']:
            induk = b['uraian']
            if b['satuan']:
                ragu.append('koefisien kosong: ' + b['uraian'])
            b['sub'] = None
            baris.append(b)
            continue
        b['sub'] = bool(induk) and (bool(re.match(r'^[a-z]$', b['no'])) or not b['no'])
        if not b['sub']:
            induk = ''
        k = b['koef']
        if ANGKA.match(k):
            b['nilai'] = float(k.replace(',', '.'))
        elif re.match(r'^0\.\d+$', k):
            b['nilai'] = float(k)
            b['ket'] = 'Tertulis ' + k + ' di lampiran, dengan titik desimal.'
        elif RIBUAN.match(k) and b['satuan'].lower() == 'kg':
            b['nilai'] = float(k.replace('.', ''))
            b['ket'] = 'Tertulis ' + k + ' di lampiran; dibaca ' + k.replace('.', '') + ' kg (titik ribuan).'
        else:
            ragu.append('koefisien tidak terbaca: ' + k[:30])
        if not b['uraian'] or not b['satuan']:
            ragu.append('nama atau satuan kosong')
        if b['bagian'] is None:
            ragu.append('bagian tidak diketahui: ' + b['uraian'][:30])
        baris.append(b)
    if not any('nilai' in b for b in baris):
        ragu[:] = ['lembar perhitungan, bukan tabel analisis']
        baris = []
    if any(b['bagian'] == 'U' for b in baris):
        ragu.append('memakai harga satuan analisis lain')
    a['baris'] = baris
    a['ragu'] = list(dict.fromkeys(ragu))
    return a


def kalimat(s):
    tetap = {'PVC', 'HDPE/PE', 'DCI', 'RISHA', 'U-DITCH'}
    hasil = ' '.join(k if k in tetap else k.lower() for k in s.split())
    return hasil[0].upper() + hasil[1:]


def huruf(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def mirip(a, b):
    return difflib.SequenceMatcher(None, huruf(a), huruf(b), autojunk=False).ratio()


def kode_di_daftar(a, daftar):
    """Kode yang dipakai daftar resmi untuk pekerjaan ini bila berbeda dari kode di tabel; '' bila tidak ada; None bila sama."""
    d = daftar.get(a['kode'])
    sendiri = mirip(a['nama'], d['nama']) if d else 0
    if sendiri > 0.98:
        return None
    awal, angka = a['kode'].split('.')[0] + '.', sorted(re.findall(r'\d+', a['nama']))
    calon = [(mirip(a['nama'], v['nama']), k) for k, v in daftar.items() if k.startswith(awal) and sorted(re.findall(r'\d+', v['nama'])) == angka]
    nilai, kode = max(calon, default=(0, ''))
    if nilai > 0.95 and nilai > sendiri + 0.02 and kode != a['kode']:
        return kode
    return None if d else ''


def main():
    with open(sys.argv[1], encoding='utf-8') as f:
        bagian_besar = {}
        analisis, daftar = baca(json.load(f), bagian_besar)
    hitung = collections.Counter(a['kode'] for a in analisis)
    keluar = []
    for a in analisis:
        if hitung[a['kode']] > 1:
            a['ragu'].append('kode muncul lebih dari sekali')
        periksa(a, daftar)
        d = daftar.get(a['kode'], {})
        satuan = d.get('satuan') or (re.search(r"\b1 (m['’]|m[123]|\w+)", a['nama']) or ['', ''])[1]
        r = []
        for b in a['baris']:
            x = [b['bagian'] or '', b['uraian'], b['kode'], b['satuan'], b.get('nilai'), b['koef']]
            if b['sub'] or b.get('ket'):
                x += [1 if b['sub'] else 0]
            if b.get('ket'):
                x += [b['ket']]
            r.append(x)
        o = dict(kode=a['kode'], nama=a['nama'], satuan=satuan, hal=a['hal'], pdf=a['halPdf'], baris=r)
        if d.get('tipe'):
            o['tipe'] = d['tipe']
        if a['catatan']:
            o['catatan'] = bersih(' '.join(a['catatan']))
        lain = kode_di_daftar(a, daftar)
        if lain is not None:
            o['kodeDaftar'] = lain
        if a['ragu']:
            o['ragu'] = a['ragu']
        keluar.append(o)
    ada = {a['kode'] for a in keluar}
    tanpa = [dict(kode=k, nama=v['nama'], satuan=v['satuan'], pdf=v['hal']) for k, v in daftar.items() if v['satuan'] and k not in ada]
    judul = {k: kalimat(v['nama']) if v['nama'].upper() == v['nama'] else v['nama'] for k, v in daftar.items() if not v['satuan'] and k not in ada} | {k: kalimat(v) for k, v in bagian_besar.items()}
    with open(sys.argv[2], 'w', encoding='utf-8') as f:
        json.dump(dict(analisis=keluar, tanpaTabel=tanpa, judul=judul), f, ensure_ascii=False, separators=(',', ':'))
    print(len(keluar), 'analisis;', sum('ragu' in a for a in keluar), 'ragu;', len(tanpa), 'di daftar tanpa tabel')
    print(collections.Counter(re.sub(r':.*', '', q) for a in keluar for q in a.get('ragu', [])).most_common())


if __name__ == '__main__':
    main()
