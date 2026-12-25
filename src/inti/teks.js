/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
/** Teks tanpa beda huruf besar, tanda petik, dan spasi ganda. */
export const rapikan = (s) => String(s ?? '').toLowerCase().replace(/[’‘`′]/g, "'").replace(/[”“]/g, '"').replace(/\s+/g, ' ').trim();
