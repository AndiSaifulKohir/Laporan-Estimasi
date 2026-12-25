/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Penulis .xlsx kecil: teks, angka, rumus dengan nilai tersimpan, dan gaya dari daftar GAYA. Tanpa pustaka luar.
const FORMAT = { rupiah: 164, volume: 165, persenD: 166, koef: 170 }, DESIMAL = 7; // koef0 sampai koef6: desimal seperti yang tertulis di lampiran
const FON = ['<sz val="11"/><name val="Calibri"/>', '<b/><sz val="14"/><name val="Calibri"/>', '<b/><sz val="11"/><name val="Calibri"/>', '<b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/>', '<i/><sz val="10"/><color rgb="FF5B6A7F"/><name val="Calibri"/>', '<sz val="11"/><color rgb="FFB3261E"/><name val="Calibri"/>'];
const ISI = ['<patternFill patternType="none"/>', '<patternFill patternType="gray125"/>', ...['FF1769AA', 'FFE2F0FC', 'FFFFF8DB'].map((w) => `<patternFill patternType="solid"><fgColor rgb="${w}"/></patternFill>`)];
// nama: [fon, isi, garis, format angka, perataan]
const GAYA = {
  biasa: [0, 0, 0, 0, ''], judul: [1, 0, 0, 0, ''], ket: [4, 0, 0, 0, 'vertical="top"'],
  kepala: [3, 2, 1, 0, 'horizontal="center" vertical="center" wrapText="1"'],
  teks: [0, 0, 1, 0, 'vertical="top" wrapText="1"'], tengah: [0, 0, 1, 0, 'horizontal="center" vertical="top"'], perlu: [5, 0, 1, 0, 'vertical="top" wrapText="1"'],
  umum: [0, 0, 1, 0, 'vertical="top"'], volume: [0, 0, 1, FORMAT.volume, 'vertical="top"'], rupiah: [0, 0, 1, FORMAT.rupiah, 'vertical="top"'],
  grup: [2, 3, 1, 0, 'vertical="top" wrapText="1"'], grupVolume: [2, 3, 1, FORMAT.volume, 'vertical="top"'], grupRupiah: [2, 3, 1, FORMAT.rupiah, 'vertical="top"'],
  kananTeks: [0, 0, 1, 0, 'horizontal="right" vertical="top"'], anak: [0, 0, 1, 0, 'vertical="top" wrapText="1" indent="1"'], namaAnalisis: [2, 0, 0, 0, 'vertical="top" wrapText="1"'], persenD: [0, 0, 1, FORMAT.persenD, 'horizontal="center" vertical="top"'], grupTengah: [2, 3, 1, 0, 'horizontal="center" vertical="top"'],
  ...Object.fromEntries(Array.from({ length: DESIMAL }, (_, i) => [`koef${i}`, [0, 0, 1, FORMAT.koef + i, 'horizontal="center" vertical="top"']])),
  isian: [0, 4, 1, FORMAT.rupiah, 'vertical="top"'], isianUmum: [0, 4, 1, 0, 'vertical="top"'],
};
const NAMA_GAYA = Object.keys(GAYA);

const aman = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function namaKolom(i) { let s = ''; for (let n = i + 1; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; }

/** Sel: null, teks, angka, atau { v: nilai, f: rumus tanpa "=", g: nama gaya }. Teks tidak pernah menjadi rumus. */
function sel(isi, alamat) {
  if (isi === null || isi === undefined) return '';
  const { v = null, f, g = 'biasa' } = typeof isi === 'object' ? isi : { v: isi }, awal = `<c r="${alamat}" s="${NAMA_GAYA.indexOf(g)}"`;
  if (f) return typeof v === 'number' ? `${awal}><f>${aman(f)}</f><v>${v}</v></c>` : `${awal} t="str"><f>${aman(f)}</f><v>${aman(v ?? '')}</v></c>`;
  if (typeof v === 'number') return `${awal}><v>${v}</v></c>`;
  return v === null || v === '' ? `${awal}/>` : `${awal} t="inlineStr"><is><t xml:space="preserve">${aman(v)}</t></is></c>`;
}
const KEPALA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PAKET = 'http://schemas.openxmlformats.org/package/2006';

function isiLembar({ kolom = [], baris, beku = 0, datar = false, gabung = [], tinggi = {} }) {
  const layar = beku ? `<pane ySplit="${beku}" topLeftCell="A${beku + 1}" activePane="bottomLeft" state="frozen"/>` : '';
  return `${KEPALA}<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0">${layar}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
    + (kolom.length ? `<cols>${kolom.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '')
    + `<sheetData>${baris.map((b, r) => `<row r="${r + 1}"${tinggi[r + 1] ? ` ht="${tinggi[r + 1]}" customHeight="1"` : ''}>${b.map((s, c) => sel(s, `${namaKolom(c)}${r + 1}`)).join('')}</row>`).join('')}</sheetData>`
    + (gabung.length ? `<mergeCells count="${gabung.length}">${gabung.map((x) => `<mergeCell ref="${x}"/>`).join('')}</mergeCells>` : '')
    + `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${datar ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L&amp;A&amp;RHal. &amp;P / &amp;N</oddFooter></headerFooter></worksheet>`;
}
function gaya() {
  const semua = Object.values(GAYA), garis = ['left', 'right', 'top', 'bottom'].map((s) => `<${s} style="thin"><color rgb="FFB9C8D8"/></${s}>`).join('');
  return `${KEPALA}<styleSheet xmlns="${NS}"><numFmts count="${3 + DESIMAL}"><numFmt numFmtId="${FORMAT.rupiah}" formatCode="#,##0.00"/><numFmt numFmtId="${FORMAT.volume}" formatCode="#,##0.000"/><numFmt numFmtId="${FORMAT.persenD}" formatCode="0.0&quot;% x D&quot;"/>${Array.from({ length: DESIMAL }, (_, i) => `<numFmt numFmtId="${FORMAT.koef + i}" formatCode="#,##0${i ? `.${'0'.repeat(i)}` : ''}"/>`).join('')}</numFmts>`
    + `<fonts count="${FON.length}">${FON.map((f) => `<font>${f}</font>`).join('')}</fonts><fills count="${ISI.length}">${ISI.map((f) => `<fill>${f}</fill>`).join('')}</fills>`
    + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${garis}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
    + `<cellXfs count="${semua.length}">${semua.map(([f, i, b, n, r]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${i}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${r ? `<alignment ${r}/>` : ''}</xf>`).join('')}</cellXfs></styleSheet>`;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (d) => { let c = 0xffffffff; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const kempis = async (d) => new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());

async function zip(berkas) {
  const potong = [], daftar = [];
  let letak = 0;
  for (const [nama, isi] of berkas) {
    const n = new TextEncoder().encode(nama), d = new TextEncoder().encode(isi), k = await kempis(d);
    // versi, tanda UTF-8, deflate, waktu, tanggal (1 Januari 1980), crc, ukuran, panjang nama
    const umum = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [4, 8], [6, 0], [8, 33], [22, n.length], [24, 0]].forEach(([o, v]) => umum.setUint16(o, v, true));
    [[10, crc(d)], [14, k.length], [18, d.length]].forEach(([o, v]) => umum.setUint32(o, v, true));
    const u = new Uint8Array(umum.buffer), ekor = new DataView(new ArrayBuffer(14));
    ekor.setUint32(10, letak, true);
    daftar.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), u, new Uint8Array(ekor.buffer), n);
    potong.push(Uint8Array.of(0x50, 0x4b, 3, 4), u, n, k);
    letak += 30 + n.length + k.length;
  }
  const tutup = new DataView(new ArrayBuffer(22));
  tutup.setUint32(0, 0x06054b50, true);
  tutup.setUint16(8, berkas.length, true);
  tutup.setUint16(10, berkas.length, true);
  tutup.setUint32(12, daftar.reduce((a, b) => a + b.length, 0), true);
  tutup.setUint32(16, letak, true);
  return new Uint8Array(await new Blob([...potong, ...daftar, tutup]).arrayBuffer());
}

/** @param lembar [{ nama, kolom: [lebar], baris: [[sel]], beku: jumlah baris atas yang diam, datar: kertas mendatar }] */
export function buatXlsx(lembar) {
  const judulCetak = lembar.map((l, i) => (l.beku ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${l.nama}'!$1:$${l.beku}</definedName>` : '')).join(''); // baris kepala berulang di setiap halaman cetak
  const tipe = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${KEPALA}<Types xmlns="${PAKET}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipe}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipe}.styles+xml"/>${lembar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipe}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${KEPALA}<Relationships xmlns="${PAKET}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${KEPALA}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${lembar.map((l, i) => `<sheet name="${aman(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${judulCetak ? `<definedNames>${judulCetak}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${KEPALA}<Relationships xmlns="${PAKET}/relationships">${lembar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${lembar.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', gaya()],
    ...lembar.map((l, i) => [`xl/worksheets/sheet${i + 1}.xml`, isiLembar(l)]),
  ]);
}
