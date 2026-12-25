/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import { version } from '../../package.json';

/** Versi aplikasi dan tanggal hari ini untuk sheet disclaimer; isi berkas selalu berbahasa Indonesia. */
export const infoBerkas = () => ({ versi: version, tanggal: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) });
