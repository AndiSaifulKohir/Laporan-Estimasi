# © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only
"""Susun Lampiran V (Bina Marga) menjadi data analisis AHSP.

python -I tools/ahsp/susun_bm.py <lampiran.txt> <lampiran.pdf> data/ahsp-bina-marga.json
(<lampiran.txt> dari `pdftotext -layout`; PDF-nya dibaca lagi dengan pdfplumber sebagai pembacaan kedua)

Formulir harga satuannya satu baris per komponen. Setiap baris diperiksa: kuantitas x harga satuan = jumlah, jumlah per bagian, lalu D = A + B + C.
Analisis yang tidak lolos disimpan dengan alasan di `ragu`. Harga contohnya tidak disimpan.
"""
import collections
import json
import re
import sys
from functools import partial
from multiprocessing import Pool

import pdfplumber

JUDUL = re.compile(r'^\s*([A-K])\.\s?(\d+[a-z]?)\.?\s+(\S.*?)\s*$')
KEPALA = re.compile(r'^\s*(No\.?\s+U\s?R\s?A|NO\.?\s+KOMPONEN|PERKIRAAN\s+HARGA|Analisis E|ITEM PEMBAYARAN|JENIS PEKERJAAN)', re.I)
BAGIAN = re.compile(r'^\s*(?:([A-C])\.?\s+)?(TENAGA(?: KERJA)?|PEKERJA|BAHAN|MATERIAL|ALAT|PERALATAN)\s*(?:\d,\d+)?\s*$')
GOL = {'T': 'T', 'B': 'B', 'M': 'B', 'A': 'P', 'P': 'P'}
ANGKA = r'\d[\d.,]*(?: (?=[\d.]*,))?[\d.,]*'
BARIS = re.compile(r'^\s*(?:(\d+)\s*[.)]?\s+)?(?:(\S.*?)\s+)??(?:([A-Z]{1,3}\d+[a-z]*(?:[-.(]\w+\)?)*)\s+)?(\S{1,9})\s+(\d[\d.]*(?:,\d+)?)\s+(' + ANGKA + r'|-)\s+(' + ANGKA + r'|-)\s*$')
SATUAN = {'jam': 'jam', 'm3': 'm3', 'm2': 'm2', "m'": "m'", 'm1': "m'", 'm': 'm', 'kg': 'kg', 'ltr': 'liter', 'liter': 'liter', 'ls': 'ls', 'buah': 'buah', 'bh': 'buah', 'btg': 'batang', 'batang': 'batang', 'ton': 'ton', 'lbr': 'lembar', 'lembar': 'lembar', 'set': 'set', 'unit': 'unit', 'zak': 'zak', 'roll': 'roll', 'rol': 'roll', 'oh': 'OH', 'hari': 'hari', 'titik': 'titik', 'pohon': 'pohon', 'pcs': 'buah', 'liter/jam': 'liter/jam', 'gram': 'gram', 'cm': 'cm', 'tabung': 'tabung', 'klg': 'kaleng', 'kaleng': 'kaleng', 'bulan': 'bulan', 'pail': 'pail', 'dus': 'dus', 'box': 'dus', 'galon': 'galon', 'km': 'km', 'ikat': 'ikat', 'sak': 'zak', 'can': 'kaleng', 'botol': 'botol', 'pasang': 'pasang', 'psg': 'pasang', 'kva': 'kVA', 'mm': 'mm', 'ea': 'buah', 'mm2': 'mm2', 'rit': 'rit', 'bauh': 'buah', 'm³': 'm3', 'kilogram': 'kg', 'dos': 'dus', 'slip': 'slip'}
SATUAN_INDUK = {'meter panjang': "m'", 'meter kubik': 'm3', 'meter persegi': 'm2', 'kilogram': 'kg', 'liter': 'liter', 'ton': 'ton', 'buah': 'buah', 'lump sum': 'ls', 'lumsum': 'ls', 'lumpsum': 'ls', 'jam': 'jam', 'unit': 'unit', 'set': 'set', 'titik': 'titik', 'batang': 'batang', 'pohon': 'pohon', 'lembar': 'lembar', 'hari': 'hari', 'bulan': 'bulan', 'kilometer': 'km', 'orang hari': 'OH', 'orang/hari': 'OH', 'cm': 'cm', 'sentimeter kubik': 'cm3', 'meter': "m'", 'kg': 'kg'}

# Judul halaman ini tercetak bertumpuk; namanya dari daftar isi lampiran, hal. 1977.
NAMA = {
    'E.4': 'Lapis Fondasi Agregat Kelas B dengan Mesin Gilas Pemadatan Cerdas (IC) (5.1.(2b))',
    'E.5': 'Lapis Fondasi Agregat Kelas S (5.1.(3a))',
    'E.6': 'Lapis Fondasi Agregat Kelas S dengan Mesin Gilas Pemadatan Cerdas (IC) (5.1.(3b))',
    'E.7': 'Lapis Fondasi Agregat Kelas C (5.1.(4a))',
    'E.8': 'Lapis Fondasi Agregat Kelas C dengan Mesin Gilas Pemadatan Cerdas (IC) (5.1.(4b))',
    'E.9': 'Lapis Permukaan Agregat Tanpa Penutup Aspal (5.2.(1))',
}
# Urutan bab menurut uraian Spesifikasi Umum di lampiran hal. 1970.
BAB = {'A': 'Umum dan SMKK', 'B': 'Drainase', 'C': 'Pekerjaan tanah dan geosintetik', 'D': 'Pekerjaan preventif', 'E': 'Perkerasan berbutir dan perkerasan beton semen', 'F': 'Perkerasan aspal',
       'G': 'Struktur', 'H': 'Rehabilitasi jembatan', 'I': 'Pekerjaan harian dan pekerjaan lain-lain', 'J': 'Pekerjaan pemeliharaan'}


def bersih(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def uang(s):
    """Format Indonesia 1.234,5 dan, di beberapa halaman, format Inggris 1,234.5."""
    s = re.sub(r'\s+', '', s or '')
    if s == '-':
        return 0.0
    if re.match(r'^\d{1,3}(,\d{3})+\.\d+$', s):
        return float(s.replace(',', ''))
    if re.match(r'^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$', s):
        return float(s.replace('.', '').replace(',', '.'))
    return None


def koefisien(s):
    """Kuantitas selalu berdesimal koma; titik hanya untuk ribuan, kecuali di halaman berformat Inggris."""
    if re.match(r'^\d+(,\d+)?$', s):
        return float(s.replace(',', '.'))
    if re.match(r'^\d{1,3}(\.\d{3})+(,\d+)?$', s):
        return float(s.replace('.', '').replace(',', '.'))
    if re.match(r'^\d+\.\d+$', s):
        return float(s)
    return None


def baca_daftar(halaman):
    """Daftar isi: kode menjadi (satuan, tipe, satuan seperti tertulis)."""
    daftar, pilihan = {}, sorted(SATUAN_INDUK, key=len, reverse=True)
    for h in halaman:
        for l in h.splitlines():
            m = re.match(r'^\s*([A-K]\.\d+[a-z]?)\s+(.*?)\s*$', l)
            if not m:
                continue
            tipe = re.search(r'\s(Informatif|Normatif)$', m[2])
            isi = m[2][:tipe.start()].rstrip() if tipe else m[2]
            asli = next((isi[-len(p):] for p in pilihan if re.search(r'(^|\s{2,}|\)\s*)' + re.escape(p) + r'$', isi, re.I)), None)
            daftar.setdefault(m[1], (SATUAN_INDUK[asli.lower()] if asli else None, tipe[1] if tipe else 'Informatif', asli or isi[-40:]))
    return daftar


def bersih_nama(nama, kode):
    """Kode sumber daya yang menempel di nama ("Concrete Mixer 0.3-0.6 M3E06", "Semen (M12)") dipisah."""
    nama = re.sub(r'^\d+ (?=[A-Z][a-z]{3,})', '', nama)
    m = re.search(r'\s*\(([LME]\d+[a-z]?)\)$|\s*\bL\.(E\d+[a-z]?)$|\s*(E\d{2}[a-z]?)$|(?:(?<=\s)|(?<=mm)|(?<=x))(M\d{3}[a-zA-Z]?|M\d{2}[a-z]|EI-?\d+[a-z]?)(?=\s|$)', nama)
    if not m or (kode and not m[1]):
        return nama, kode
    return bersih(nama[:m.start()] + (' L' if m[2] else '') + ' ' + nama[m.end():]).replace(' )', ')'), next(x for x in m.groups() if x)


def baca_formulir(teks, a):
    """Isi a['urut']: baris berangka (dict) dan potongan nama (str) menurut urutannya di halaman."""
    mulai = re.search(r'^.*\(Rp\.?\).*$', teks[teks.index('KOMPONEN'):], re.M)
    inggris = bool(re.search(r'\d\.\d+ ?% x D', teks))  # halaman berformat 1,234.5
    bagian, akhir = 'T', False
    for l in teks[teks.index('KOMPONEN') + (mulai.end() if mulai else 8):].splitlines():
        if inggris:
            l = re.sub(r'\d[\d.,]*', lambda m: m[0].translate(str.maketrans('.,', ',.')) if re.search(r'[.,]\d', m[0]) else m[0], l)
        s = bersih(l)
        if not s or re.match(r'^(\d+\.? ?)?-( 0,00)?$|^0,00$', s):
            continue
        m = BAGIAN.match(l)
        if m:
            bagian = GOL[m[2][0]] if m[2] != 'PEKERJA' else 'T'
            a['urut'].append(None)
            continue
        if re.match(r'^D\.? ?(JUMLAH|TOTAL|$)|^JUMLAH HARGA TENAGA,', s, re.I):
            angka = re.search(r'(' + ANGKA + r')\s*$', l)
            if angka and a['dasar'] is None:
                a['dasar'] = uang(angka[1])
            akhir = True
            continue
        if akhir:
            if re.match(r'^F\b', s):
                break
            continue
        if re.search(r'(jumlah|sub ?total)', s, re.I):
            angka = re.search(r'\s(' + ANGKA + r')\s*$', l)
            if angka:
                a['jumlah'][bagian] = uang(angka[1])
            bagian = {'T': 'B', 'B': 'P'}.get(bagian, bagian)
            a['urut'].append(None)
            continue
        m = re.match(r'^\s*(\d+)?\s*[.)]?\s*(Alat Bantu)\s+(?:\S*\s+)?(Ls|LS|ls)\s+(1,0+|1|-|0,0+)(\s+[\d,.-]+)?(\s+[\d,.-]+)?\s*$', l, re.I)
        if m and all(uang(x.strip()) in (0, None) for x in (m[5] or '-', m[6] or '-')):
            a['urut'].append(dict(bagian=bagian, no=m[1], nama=m[2], kode='', satuan='ls', koef=m[4], harga=0.0, jumlah=0.0))
            continue
        m = BARIS.match(l)
        if m:
            a['urut'].append(dict(bagian=bagian, no=m[1], nama=m[2] or '', kode=m[3] or '', satuan=m[4], koef=m[5], harga=uang(m[6]), jumlah=uang(m[7])))
        else:
            a['urut'].append(s)


MENYAMBUNG = re.compile(r'([,(/x–-]|\b(diameter|dia\.?|dan|dengan|atau|ukuran|uk\.?|tebal|panjang|lebar|tinggi|untuk|mutu|jenis|tipe))$', re.I)
LANJUTAN = re.compile(r'^([a-z\d(/]|M\d+$|PE \d)')


def letak_potongan(potong, atas, bawah):
    """Potongan nama milik baris di atas (-1) atau di bawahnya (1), dari tulisannya; 0 bila tidak ada petunjuk, None bila bertentangan."""
    ke_atas = bool(LANJUTAN.match(potong) or MENYAMBUNG.search(atas) or atas.count('(') > atas.count(')'))
    ke_bawah = bool(not bawah or LANJUTAN.match(bawah) or MENYAMBUNG.search(potong) or bawah.count(')') > bawah.count('('))
    return None if ke_atas and ke_bawah else ke_bawah - ke_atas


def susun_nama(a):
    """Nama yang terbungkus: potongannya ditempelkan ke baris berangka pemiliknya."""
    urut, ragu = a['urut'], []
    for u in urut:
        if isinstance(u, dict):
            u['potong'] = [(0, u['nama'])]
    arah, tengah = {}, {}
    for i, u in enumerate(urut):  # nomor dan kodenya di tengah, namanya di atas dan di bawah
        if isinstance(u, dict) and not u['nama'] and 0 < i < len(urut) - 1 and isinstance(urut[i - 1], str) and isinstance(urut[i + 1], str) and i - 1 not in tengah:
            tengah[i - 1] = tengah[i + 1] = i
    for i, u in enumerate(urut):
        if not isinstance(u, str):
            continue
        if i in tengah:
            urut[tengah[i]]['potong'].append((i - tengah[i], u))
            continue
        atas = next(j for j in range(i - 1, -2, -1) if j < 0 or not isinstance(urut[j], str))
        bawah = next(j for j in range(i + 1, len(urut) + 1) if j == len(urut) or not isinstance(urut[j], str))
        atas, bawah = (atas if atas >= 0 and urut[atas] else None), (bawah if bawah < len(urut) and urut[bawah] else None)
        nomor = re.match(r'^(\d+)[.)]?\s+(?=\D)', u)
        nomor = bool(nomor and int(nomor[1]) == int(atas is not None and urut[atas]['no'] or 0) + 1)
        isi = re.sub(r'^\d+[.)]?\s+', '', u) if nomor else u
        if atas is None and bawah is None or nomor and bawah is None:
            a['ragu'].append('tulisan tanpa kuantitas: ' + u[:60])
        elif atas is None or bawah is None or nomor:
            arah[i] = (1 if atas is None or nomor else -1, atas, bawah, isi)
        else:
            arah[i] = (letak_potongan(isi, urut[atas]['nama'], urut[bawah]['nama']), atas, bawah, isi)
    gaya = {x[0] for x in arah.values()}
    for i, (ke, atas, bawah, isi) in arah.items():
        if ke == 0 and 1 not in gaya and re.match(r'[A-Z][A-Za-z]{2,}', urut[bawah]['nama']):
            ke = -1  # baris berikutnya bernama lengkap dan halaman ini selalu membungkus ke bawah
        if not ke:
            ragu.append('letak nama tidak pasti: ' + isi[:60])
        else:
            pilih = bawah if ke > 0 else atas
            urut[pilih]['potong'].append((i - pilih, isi))
    a['ragu'] += ragu
    for u in urut:
        if isinstance(u, dict):
            u['uraian'], u['kode'] = bersih_nama(bersih(' '.join(p for _, p in sorted(u['potong'], key=lambda p: p[0]))), u['kode'])
    a['baris'] = [u for u in urut if isinstance(u, dict)]


def periksa(a):
    ragu, jumlah = a['ragu'], collections.defaultdict(float)
    simpan = []
    for b in a['baris']:
        nilai, nama = koefisien(b['koef']), b['uraian']
        if nama.lower() == 'alat bantu' and not b['harga'] and not b['jumlah']:
            continue  # Rp0 di lampiran: alat tangan, tidak dihitung tersendiri
        if nilai is None:
            ragu.append('kuantitas tidak terbaca: ' + nama[:40])
            continue
        if not nilai:
            jumlah[b['bagian']] += b['jumlah'] or 0
            (a['nol'] if (b['jumlah'] or 0) < 0.001 * (a['dasar'] or 0) else ragu).append(nama if (b['jumlah'] or 0) < 0.001 * (a['dasar'] or 0) else 'kuantitas tertulis nol: ' + nama[:40])
            continue
        if b['harga'] is None or b['jumlah'] is None:
            ragu.append('harga contoh tidak terbaca: ' + nama[:40])
        else:
            desimal = len(re.split('[,.]', b['koef'])[-1]) if re.search('[,.]', b['koef']) else 0
            if abs(nilai * b['harga'] - b['jumlah']) > max(1, 0.51 * 10 ** -desimal * b['harga'] + 0.51 * nilai + 0.02):
                ragu.append('kuantitas x harga tidak sama dengan jumlah di lampiran: ' + nama[:40])
            jumlah[b['bagian']] += b['jumlah']
        bagian_satuan = [SATUAN.get(x) for x in b['satuan'].lower().replace('’', "'").rstrip('.').split('/')]
        satuan = '/'.join(bagian_satuan) if all(bagian_satuan) else None
        if not satuan:
            ragu.append('satuan tidak dikenal: ' + b['satuan'])
        if re.search(r'\[|hapus|BIAYA|\d,\d{3}', nama):
            ragu.append('catatan penyusun atau baris lain tercampur di tabel lampiran: ' + nama[:40])
        if not re.search(r'[A-Za-z]{2}', nama):
            ragu.append('nama komponen kosong')
        x = [b['bagian'] or '', nama, b['kode'], satuan or b['satuan'], nilai, b['koef']]
        if re.match(r'^(EI|FORM)', b['kode']):
            x += [0, 'Harga satuannya dari analisis lain (%s).' % b['kode']]
        simpan.append(x)
    berat = {k: sum(x[4] for x in simpan if x[0] == 'B' and x[3] == s and re.match(pola, x[1], re.I) and isinstance(x[4], float)) for k, s, pola in (('semen', 'kg', r'(semen|pc)\b'), ('pasir', 'm3', r'pasir'))}
    if berat['semen'] and berat['pasir'] and berat['semen'] < 10 * berat['pasir']:  # adukan paling miskin pun jauh di atas 100 kg per m3 pasir
        ragu.append('semen hanya %s kg untuk %s m3 pasir: hitungan di lampirannya tampak menghasilkan m3, bukan kg' % tuple(('%.4g' % berat[k]).replace('.', ',') for k in ('semen', 'pasir')))
    for g, j in a['jumlah'].items():
        if j is None or abs(jumlah[g] - j) > max(1, 1e-6 * j):
            ragu.append('jumlah %s tidak sama dengan isi barisnya' % {'T': 'tenaga', 'B': 'bahan', 'P': 'alat'}[g])
    if a['dasar'] is None or abs(sum(jumlah.values()) - a['dasar']) > max(1, 1e-6 * a['dasar']):
        ragu.append('jumlah A + B + C tidak sama dengan isi barisnya')
    if not simpan:
        ragu.append('tidak ada komponen')
    a['simpan'] = simpan


def kata_halaman(jalur, nomor):
    """Pembacaan kedua: teks per baris yang disusun dari letak hurufnya."""
    hasil = {}
    with pdfplumber.open(jalur) as pdf:
        for n in nomor:
            h, baris = pdf.pages[n], []
            for c in sorted((c for c in h.chars if c['text'].strip()), key=lambda c: (c['top'] + c['bottom'], c['x0'])):
                y = (c['top'] + c['bottom']) / 2
                if baris and abs(baris[-1][0] - y) < 2:
                    baris[-1][1].append(c)
                else:
                    baris.append((y, [c]))
            teks = []
            for _, isi in baris:
                isi.sort(key=lambda c: c['x0'])
                s = ''
                for i, c in enumerate(isi):
                    s += (' ' if i and c['x0'] - isi[i - 1]['x1'] > 3 else '') + c['text']
                teks.append(s)
            hasil[n] = teks
            h.close()
    return hasil


def main():
    with open(sys.argv[1], encoding='utf-8') as f:
        halaman = f.read().split('\f')
    daftar = baca_daftar(halaman[:31])
    analisis, judul, hal = [], None, ''
    for n, h in enumerate(halaman):
        m = re.search(r'^\s*-\s?(\d+)\s?-\s*$', h, re.M)
        if m:
            hal = m[1]
        if n < 30:
            continue
        baris = h.splitlines()
        for i, l in enumerate(baris):
            m = JUDUL.match(l)
            kode = m and '%s.%s' % (m[1], m[2])
            if not m or kode not in daftar or (judul and judul['kode'] == kode) or re.search(r'\d,\d{2,}\s*$', l) or re.search(r'JUMLAH|OVERHEAD|HARGA SATUAN PEK', l):
                continue
            nama = [m[3]]
            for k in baris[i + 1:i + 6]:
                if KEPALA.match(k) or (not k.strip() and re.search(r'\(\d[\w.()]*\)?\)\s*$', nama[-1])):
                    break
                if k.strip():
                    nama.append(k.strip())
            judul = dict(kode=kode, nama=NAMA.get(kode) or bersih(' '.join(nama)).rstrip(' `').replace('( ', '('), dipakai=False)
        if not ('KOMPONEN' in h and 'OVERHEAD' in h):
            continue
        if judul['dipakai']:
            print('formulir tanpa judul sendiri dilewati: PDF hal.', n + 1)  # hal. 877: salinan formulir F.36
            continue
        a = dict(kode=judul['kode'], nama=judul['nama'], hal=hal, pdf=n + 1, urut=[], baris=[], jumlah={}, dasar=None, total=None, ragu=[], nol=[])
        judul['dipakai'] = True
        baca_formulir(h, a)
        analisis.append(a)

    nomor = [a['pdf'] - 1 for a in analisis]
    kedua = {}
    with Pool() as pool:
        for x in pool.imap_unordered(partial(kata_halaman, sys.argv[2]), [nomor[i:i + 40] for i in range(0, len(nomor), 40)]):
            kedua.update(x)
    for a in analisis:
        susun_nama(a)
        periksa(a)
        teks, letak = kedua[a['pdf'] - 1], 0
        for b in a['simpan']:
            pola = re.compile(r'(?<![\d.,])' + r' ?'.join('[.,]' if c in '.,' else c for c in b[5]) + r'(?![\d,])')
            ada = next((i for i in range(letak, len(teks)) if pola.search(teks[i])), None)
            if ada is None:
                a['ragu'].append('pembacaan kedua berbeda: %s %s' % (b[1][:40], b[5]))
            else:
                letak = ada + 1

    keluar = []
    for a in analisis:
        satuan, tipe, asli = daftar.get(a['kode'], (None, None, None))
        if not satuan:
            a['ragu'].append('satuan pekerjaannya tidak terbaca di daftar isi lampiran')
        o = dict(kode='BM.' + a['kode'], nama=a['nama'], satuan=satuan or '–', hal=a['hal'], pdf=a['pdf'], baris=a['simpan'])
        if tipe:
            o['tipe'] = tipe
        if a['nol']:
            o['catatan'] = 'Kuantitasnya tertulis 0,0000 di lampiran, jadi tidak ikut dihitung: %s.' % ', '.join(dict.fromkeys(a['nol']))
        if a['ragu']:
            o['ragu'] = list(dict.fromkeys(a['ragu']))
        keluar.append(o)
    ada = {a['kode'] for a in analisis}
    with open(sys.argv[3], 'w', encoding='utf-8') as f:
        json.dump(dict(analisis=keluar, tanpaTabel=[k for k in daftar if k not in ada], judul={'BM.' + k: v for k, v in BAB.items() if any(a['kode'][0] == k for a in analisis)}), f, ensure_ascii=False, separators=(',', ':'))
    print(len(keluar), 'analisis;', sum('ragu' in o for o in keluar), 'ragu;', len(daftar), 'di daftar;', len(daftar) - len(ada), 'tanpa formulir;', sum(len(o['baris']) for o in keluar), 'baris')
    print(collections.Counter(re.sub(r':.*', '', q) for o in keluar for q in o.get('ragu', [])).most_common())


if __name__ == '__main__':
    main()
