/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
export const $ = (id) => document.getElementById(id);

/** Elemen baru; teks selalu lewat textContent. */
export function el(nama, sifat = {}, ...anak) {
  const e = document.createElement(nama);
  for (const [k, v] of Object.entries(sifat)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...anak.flat(Infinity).filter((a) => a !== null && a !== undefined && a !== false));
  return e;
}

/** Samakan isi `lama` dengan `baru` tanpa mengganti elemennya, supaya fokus tidak hilang. Pendengar kejadian harus dipasang di induk. */
export function samakan(lama, baru) {
  const a = [...lama.childNodes], b = [...baru.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) lama.append(n);
    else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) o.replaceWith(n);
    else if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; } else {
      for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
      samakan(o, n);
      if (o.type === 'checkbox') o.checked = n.checked;
      if ('value' in o && o.nodeName !== 'BUTTON' && o.nodeName !== 'OPTION' && o.value !== n.value) o.value = n.value;
    }
  });
  a.slice(b.length).forEach((o) => o.remove());
}

export function unduh(isi, nama, tipe) {
  const url = URL.createObjectURL(new Blob([isi], { type: tipe }));
  el('a', { href: url, download: nama }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
