#!/usr/bin/env node
/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
/**
 * versi.cjs — penomoran versi otomatis (field "version" di package.json + package-lock.json).
 *
 * Aturan:
 *   - Setiap commit di branch development  -> patch naik  (0.3.16 -> 0.3.17 -> ...), termasuk commit
 *     merge, lewat hook .githooks/pre-commit dan post-merge. Versi dihitung dari HEAD, jadi commit
 *     yang dibatalkan lalu diulang tidak menaikkan dua kali. Commit tanpa perubahan staged tidak disentuh.
 *     Catatan: `git commit --amend` ikut menaikkan patch sekali lagi.
 *   - Setiap merge development ke main      -> minor naik, patch kembali ke 0 (0.3.17 -> 0.4.0).
 *     `npm run versi -- rilis`: npm test, commit "Rilis vX.Y.0" (versi + judul CHANGELOG),
 *     merge --no-ff ke main, development di-fast-forward ke main, lalu push main dan development.
 *     Aplikasi TIDAK ikut di-deploy; deploy tetap manual.
 *   - Dasarnya selalu versi development; commit pertama main masih memuat 0.1.0 dari sebelum aturan ini.
 *   - Tag git tidak dibuat dan tidak dibaca. Bila perlu, pemilik membuatnya sendiri di GitHub.
 *   - Setiap versi baru wajib punya entri di public/changelog/index.html. Commit, merge, dan rilis berhenti
 *     bila entrinya belum ada (hook pre-commit dan pre-merge-commit, serta perintah rilis).
 *
 * Pemakaian (dari akar repo):
 *   npm run versi -- pasang       aktifkan hook (git config core.hooksPath .githooks), sekali per clone
 *   npm run versi -- status       versi main & development, merge ke main berikutnya
 *   npm run versi -- rilis        rilis development ke main
 *                                 opsi: --coba (tampilkan rencana saja), --tanpa-push
 *   node scripts/versi.cjs pre-commit | pre-merge-commit | post-merge   dipanggil hook; tidak perlu dijalankan manual
 *
 * Lewati kenaikan patch untuk satu commit:  LP_TANPA_VERSI=1 git commit ...
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const DEV = "development";
const MAIN = "main";
const REMOTE = "origin";
const PACKAGE = "package.json";
const LOCK = "package-lock.json";
const CHANGELOG = "docs/CHANGELOG.md";
const RIWAYAT = "public/changelog/index.html";
const STABLE_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/* ---------- fungsi murni ---------- */

function parseStable(version) {
    if (typeof version !== "string" || !STABLE_RE.test(version)) {
        throw new Error(`Versi tidak valid (harus X.Y.Z): ${version}`);
    }
    return version.split(".").map(Number);
}
function fmt(v) { return v.join("."); }
function bumpPatch(v) { return [v[0], v[1], v[2] + 1]; }
function nextMinor(v) { return [v[0], v[1] + 1, 0]; }
function cmpVersion(a, b) {
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
}

/** Versi dari isi package.json. */
function readVersion(packageText) {
    return parseStable(JSON.parse(packageText).version);
}

/** Ganti versi di isi package.json / package-lock.json (format npm: 2 spasi + newline; EOL dipertahankan). */
function setVersion(text, name, v) {
    const manifest = JSON.parse(text);
    manifest.version = fmt(v);
    if (name === LOCK) {
        if (!manifest.packages || !manifest.packages[""]) throw new Error("Paket akar di package-lock.json tidak ditemukan.");
        manifest.packages[""].version = fmt(v);
    }
    const out = `${JSON.stringify(manifest, null, 2)}\n`;
    return text.includes("\r\n") ? out.replace(/\n/g, "\r\n") : out;
}

/** Riwayat versi (HTML) memuat v, sebagai entri sendiri atau di dalam rentang "1.2.3–1.2.5"? */
function adaRiwayat(html, v) {
    return [...html.matchAll(/<h3>(\d+)\.(\d+)\.(\d+)(?:–(\d+)\.(\d+)\.(\d+))?<\/h3>/g)].some((m) => {
        const awal = m.slice(1, 4).map(Number);
        const akhir = m[4] === undefined ? awal : m.slice(4, 7).map(Number);
        return cmpVersion(awal, v) <= 0 && cmpVersion(v, akhir) <= 0;
    });
}

/** Judul "## Belum dirilis ..." -> "## X.Y.Z (tanggal)" dan bagian "## Belum dirilis" baru yang kosong di atasnya. */
function releaseChangelog(text, versi, tanggal) {
    const eol = text.includes("\r\n") ? "\r\n" : "\n";
    const re = /^## Belum dirilis[^\r\n]*$/m;
    if (!re.test(text)) throw new Error(`Judul "## Belum dirilis" tidak ditemukan di ${CHANGELOG}`);
    return text.replace(re, `## Belum dirilis${eol}${eol}## ${versi} (${tanggal})`);
}

function today() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* ---------- git ---------- */

function git(cwd, args, opts = {}) {
    const r = spawnSync("git", args, { cwd, encoding: "utf8", input: opts.input, env: opts.env || process.env });
    if (r.error) throw r.error;
    if (r.status !== 0 && !opts.allowFail) {
        throw new Error(`git ${args.join(" ")} gagal:\n${(r.stderr || r.stdout).trim()}`);
    }
    return { code: r.status, out: opts.raw ? (r.stdout || "") : (r.stdout || "").trim(), err: (r.stderr || "").trim() };
}
function repoRoot(cwd) { return git(cwd || process.cwd(), ["rev-parse", "--show-toplevel"]).out; }
function currentBranch(root) { return git(root, ["rev-parse", "--abbrev-ref", "HEAD"]).out; }
function versionAt(root, rev) { return readVersion(git(root, ["show", `${rev}:${PACKAGE}`]).out); }
/** Clone baru hanya punya development lokal; main masih di origin/main. */
function mainRef(root) { return refExists(root, `refs/heads/${MAIN}`) ? MAIN : `${REMOTE}/${MAIN}`; }
function refExists(root, ref) { return git(root, ["rev-parse", "--verify", "-q", ref], { allowFail: true }).code === 0; }
function hasRemote(root) { return git(root, ["remote", "get-url", REMOTE], { allowFail: true }).code === 0; }

/* ---------- riwayat versi: setiap versi baru wajib punya entri ---------- */

/** Pesan bila riwayat versi di rev ("" = index) belum memuat v; "" bila sudah. */
function kurangRiwayat(root, v, rev) {
    const r = git(root, ["show", `${rev}:${RIWAYAT}`], { raw: true, allowFail: true });
    if (r.code === 0 && adaRiwayat(r.out, v)) return "";
    return [
        `Riwayat versi belum memuat ${fmt(v)}. Tambah entri ID + EN di ${RIWAYAT}, misalnya:`,
        `  <li><h3>${fmt(v)}</h3><div><p lang="id">...</p><p lang="en">...</p></div></li>`,
        "Perubahan kecil cukup satu baris \"di balik layar\" (class=\"versi-dalam\").",
    ].join("\n");
}
function wajibRiwayat(root, v) {
    const kurang = kurangRiwayat(root, v, "");
    if (kurang) throw new Error(`${kurang}\nLalu git add ${RIWAYAT} dan ulangi git commit.`);
}

/** Merge tanpa konflik tidak melewati pre-commit: periksa sebelum commit merge dibuat. */
function preMergeCommit(root, env = process.env) {
    if (env.LP_TANPA_VERSI === "1" || env.LP_RILIS === "1") return { skip: "dilewati (variabel lingkungan)" };
    if (currentBranch(root) !== DEV) return { skip: `bukan branch ${DEV}` };
    // MERGE_HEAD belum ditulis pada tahap ini; git memberi induk lain lewat GITHEAD_<hash>.
    const induk = ["HEAD"].concat(Object.keys(env).filter((k) => /^GITHEAD_[0-9a-f]+$/i.test(k)).map((k) => k.slice(8).toLowerCase()));
    wajibRiwayat(root, bumpPatch(induk.map((rev) => versionAt(root, rev)).sort(cmpVersion).pop()));
    return {};
}

/* ---------- pre-commit: patch naik di development ---------- */

/** Tulis versi ke index dan working tree. */
function pasangVersi(root, baru) {
    for (const name of [PACKAGE, LOCK]) {
        const entry = git(root, ["ls-files", "-s", "--", name]).out;
        if (!entry) continue;
        // Index: hanya versi yang diganti (perubahan lain di berkas ini yang belum di-stage tidak ikut).
        const staged = git(root, ["show", `:${name}`], { raw: true }).out;
        const blob = git(root, ["hash-object", "-w", "--stdin", "--path", name], { input: setVersion(staged, name, baru) }).out;
        git(root, ["update-index", "--cacheinfo", `${entry.split(/\s+/)[0]},${blob},${name}`]);
        // Working tree ikut diperbarui supaya tidak tampak "diubah" setelah commit.
        const file = path.join(root, name);
        if (fs.existsSync(file)) fs.writeFileSync(file, setVersion(fs.readFileSync(file, "utf8"), name, baru));
    }
}

function preCommit(root, env = process.env) {
    if (env.LP_TANPA_VERSI === "1" || env.LP_RILIS === "1") return { skip: "dilewati (variabel lingkungan)" };
    if (currentBranch(root) !== DEV) return { skip: `bukan branch ${DEV}` };
    if (!refExists(root, "HEAD")) return { skip: "commit pertama" };
    if (git(root, ["diff", "--cached", "--quiet"], { allowFail: true }).code === 0) return { skip: "tidak ada perubahan staged" };

    // Commit merge: dasarnya versi tertinggi dari kedua induk.
    const induk = refExists(root, "MERGE_HEAD") ? ["HEAD", "MERGE_HEAD"] : ["HEAD"];
    let baru = bumpPatch(induk.map((rev) => versionAt(root, rev)).sort(cmpVersion).pop());
    // Versi yang sengaja di-stage lebih tinggi (mis. penyesuaian manual) dipakai apa adanya.
    const stagedVersion = readVersion(git(root, ["show", `:${PACKAGE}`]).out);
    if (cmpVersion(stagedVersion, baru) > 0) baru = stagedVersion;
    wajibRiwayat(root, baru);
    pasangVersi(root, baru);
    return { versi: fmt(baru) };
}

/* ---------- post-merge: merge tanpa konflik di development tidak melewati pre-commit ---------- */

function postMerge(root, env = process.env) {
    if (env.LP_TANPA_VERSI === "1" || env.LP_RILIS === "1") return { skip: "dilewati (variabel lingkungan)" };
    if (currentBranch(root) !== DEV) return { skip: `bukan branch ${DEV}` };
    // Fast-forward dan --squash tidak membuat commit merge.
    if (!/: Merge made by/.test(git(root, ["reflog", "-1", "--format=%gs", "HEAD"]).out)) return { skip: "bukan commit merge baru" };
    const induk = git(root, ["rev-list", "--parents", "-n", "1", "HEAD"]).out.split(" ").slice(1);
    const baru = bumpPatch(induk.map((rev) => versionAt(root, rev)).sort(cmpVersion).pop());
    pasangVersi(root, baru);
    // Susun ulang commit merge dengan induk dan pesan yang sama; "commit --amend" ditolak selama hook ini berjalan.
    const ttd = git(root, ["config", "--type=bool", "commit.gpgsign"], { allowFail: true }).out === "true" ? ["-S"] : [];
    const pesan = git(root, ["log", "-1", "--format=%B"], { raw: true }).out;
    const commit = git(root, ["commit-tree", git(root, ["write-tree"]).out, ...induk.flatMap((p) => ["-p", p]), ...ttd, "-F", "-"], { input: pesan.trimEnd() + "\n" }).out;
    git(root, ["update-ref", "-m", `versi: v${fmt(baru)}`, "HEAD", commit]);
    return { versi: fmt(baru) };
}

/* ---------- rilis: development -> main ---------- */

function defaultRunTests(root) {
    const r = spawnSync("npm", ["test"], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
    return r.status === 0;
}

function checkRemote(root) {
    git(root, ["fetch", "-q", REMOTE]);
    const remoteMain = `refs/remotes/${REMOTE}/${MAIN}`;
    const remoteDev = `refs/remotes/${REMOTE}/${DEV}`;
    if (refExists(root, remoteMain) && git(root, ["rev-parse", mainRef(root)]).out !== git(root, ["rev-parse", remoteMain]).out) {
        throw new Error(`${MAIN} lokal tidak sama dengan ${REMOTE}/${MAIN}. Samakan dulu (git checkout ${MAIN} && git pull), lalu ulangi.`);
    }
    if (refExists(root, remoteDev) && git(root, ["merge-base", "--is-ancestor", remoteDev, DEV], { allowFail: true }).code !== 0) {
        throw new Error(`${REMOTE}/${DEV} punya commit yang belum ada di ${DEV} lokal. Jalankan git pull dulu.`);
    }
}

function rilis(root, opts = {}) {
    const log = opts.log || console.log;
    const runTests = opts.runTests || defaultRunTests;
    const push = !opts.tanpaPush && hasRemote(root);
    if (currentBranch(root) !== DEV) throw new Error(`Jalankan rilis dari branch ${DEV} (sekarang: ${currentBranch(root)}).`);
    const kotor = git(root, ["status", "--porcelain", "--untracked-files=no"]).out;
    if (kotor) throw new Error(`Masih ada perubahan yang belum di-commit:\n${kotor}`);
    const main = mainRef(root);
    if (git(root, ["merge-base", "--is-ancestor", main, DEV], { allowFail: true }).code !== 0) {
        throw new Error(`${MAIN} punya commit yang tidak ada di ${DEV}. Gabungkan dulu: git merge ${MAIN}`);
    }
    if (!git(root, ["rev-list", `${main}..${DEV}`]).out) throw new Error(`Tidak ada commit baru di ${DEV} untuk dirilis.`);
    if (push) checkRemote(root);

    const vMain = versionAt(root, mainRef(root));
    const vDev = versionAt(root, DEV);
    const baru = nextMinor(vDev);
    const versi = fmt(baru);
    const label = `v${versi}`;

    const langkah = push ? 5 : 4;
    log(`Rilis: ${MAIN} v${fmt(vMain)} -> ${label}  (${DEV} sekarang v${fmt(vDev)})${push ? "" : "  [tanpa push]"}`);
    const kurang = kurangRiwayat(root, baru, "HEAD");
    if (opts.coba && kurang) log(kurang);
    if (opts.coba) { log("--coba: tidak ada yang diubah."); return { versi, coba: true }; }
    if (kurang) throw new Error(`${kurang}\nCommit entri itu di ${DEV}, lalu ulangi rilis (tidak ada yang diubah).`);

    log(`1/${langkah} Menjalankan tes…`);
    if (!runTests(root)) throw new Error("Tes gagal; rilis dibatalkan (tidak ada yang diubah).");

    log(`2/${langkah} Commit "Rilis ${label}" di ${DEV}…`);
    for (const name of [PACKAGE, LOCK]) {
        const file = path.join(root, name);
        if (fs.existsSync(file)) fs.writeFileSync(file, setVersion(fs.readFileSync(file, "utf8"), name, baru));
    }
    const chl = path.join(root, CHANGELOG);
    fs.writeFileSync(chl, releaseChangelog(fs.readFileSync(chl, "utf8"), versi, opts.tanggal || today()));
    git(root, ["add", "--", PACKAGE, CHANGELOG].concat(fs.existsSync(path.join(root, LOCK)) ? [LOCK] : []));
    const env = Object.assign({}, process.env, { LP_RILIS: "1" });
    git(root, ["commit", "-q", "-m", `Rilis ${label}`], { env });

    log(`3/${langkah} Merge ke ${MAIN}…`);
    git(root, main === MAIN ? ["checkout", "-q", MAIN] : ["checkout", "-q", "--track", main]);
    const m = git(root, ["merge", "--no-ff", "-q", DEV, "-m", `Merge branch '${DEV}': ${label}`], { env, allowFail: true });
    if (m.code !== 0) {
        git(root, ["merge", "--abort"], { allowFail: true });
        git(root, ["checkout", "-q", DEV]);
        throw new Error(`Merge gagal (commit rilis tetap ada di ${DEV}; batalkan dengan: git reset --hard HEAD~1):\n${m.err || m.out}`);
    }

    log(`4/${langkah} Menyamakan ${DEV} dengan ${MAIN}…`);
    git(root, ["checkout", "-q", DEV]);
    git(root, ["merge", "--ff-only", "-q", MAIN]);

    if (push) {
        log(`5/${langkah} Push ke ${REMOTE} (${MAIN}, ${DEV})…`);
        const p = git(root, ["push", "--atomic", "-q", REMOTE, MAIN, DEV], { allowFail: true });
        if (p.code !== 0) {
            throw new Error(`Rilis lokal selesai, tetapi push gagal. Ulangi manual:\n  git push --atomic ${REMOTE} ${MAIN} ${DEV}\n${p.err || p.out}`);
        }
    }

    log(`Selesai: ${MAIN} = ${DEV} = ${label}${push ? ` (sudah di ${REMOTE})` : ""}. Commit berikutnya di ${DEV} menjadi v${fmt(bumpPatch(baru))}.`);
    return { versi, push };
}

/* ---------- perintah ---------- */

function pasang(root) {
    git(root, ["config", "core.hooksPath", ".githooks"]);
    return `Hook aktif (core.hooksPath = .githooks). Setiap commit di ${DEV} menaikkan patch.`;
}

function status(root) {
    const vMain = versionAt(root, mainRef(root));
    const vDev = versionAt(root, DEV);
    const hooks = git(root, ["config", "--get", "core.hooksPath"], { allowFail: true }).out;
    return [
        `${MAIN}:        v${fmt(vMain)}`,
        `${DEV}: v${fmt(vDev)}`,
        `Merge ke main berikutnya: v${fmt(nextMinor(vDev))}`,
        `Hook: ${hooks === ".githooks" ? "aktif" : "BELUM aktif (npm run versi -- pasang)"}`,
    ].join("\n");
}

function main(argv) {
    const cmd = argv[0];
    try {
        const root = repoRoot();
        if (cmd === "pre-merge-commit") { preMergeCommit(root); return 0; }
        if (cmd === "pre-commit" || cmd === "post-merge") {
            const r = cmd === "pre-commit" ? preCommit(root) : postMerge(root);
            if (r.versi) console.log(`[versi] versi -> ${r.versi}`);
            return 0;
        }
        if (cmd === "pasang") { console.log(pasang(root)); return 0; }
        if (cmd === "status") { console.log(status(root)); return 0; }
        if (cmd === "rilis") {
            rilis(root, { coba: argv.includes("--coba"), tanpaPush: argv.includes("--tanpa-push") });
            return 0;
        }
        console.log("Pemakaian: npm run versi -- pasang | status | rilis [--coba] [--tanpa-push]");
        return cmd ? 1 : 0;
    } catch (error) {
        console.error(`[versi] ${(error && error.message) || error}`);
        return 1;
    }
}

module.exports = {
    parseStable, fmt, bumpPatch, nextMinor, cmpVersion, readVersion, setVersion, releaseChangelog, adaRiwayat,
    preCommit, preMergeCommit, postMerge, rilis, pasang, status,
};

if (require.main === module) process.exit(main(process.argv.slice(2)));
