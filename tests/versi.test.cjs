/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Uji skrip versi (scripts/versi.cjs): node --test tests/versi.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const V = require("../scripts/versi.cjs");

const ROOT = path.join(__dirname, "..");
const quiet = () => {};
const PKG = `${JSON.stringify({ name: "contoh", version: "0.3.0", scripts: { test: "node -e 0" } }, null, 2)}\n`;
const LOCK = `${JSON.stringify({
    name: "contoh", version: "0.3.0", lockfileVersion: 3, requires: true,
    packages: { "": { name: "contoh", version: "0.3.0" }, "node_modules/x": { version: "1.2.3" } },
}, null, 2)}\n`;
const CHL = "# Changelog\r\n\r\n## Belum dirilis\r\n- fitur baru\r\n\r\n## 0.3.0 (2026-11-15)\r\n- lama\r\n";
// Halaman contoh: rentangnya mencakup semua versi, kecuali di tes riwayat.
const RIWAYAT = "public/changelog/index.html";
const HAL = (versi) => `<li><h3>${versi}</h3></li>\n`;

function git(cwd, args, env) {
    const r = spawnSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...(env || {}) } });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}${r.stdout}`);
    return r.stdout.trim();
}
function write(dir, rel, text) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
}
function read(dir, rel) { return fs.readFileSync(path.join(dir, rel), "utf8"); }
function verAt(dir, rev, file = "package.json") { return JSON.parse(git(dir, ["show", `${rev}:${file}`])); }
function ver(dir, rev) {
    const pkg = verAt(dir, rev).version;
    const lock = verAt(dir, rev, "package-lock.json");
    assert.equal(lock.version, pkg, "package-lock.json version");
    assert.equal(lock.packages[""].version, pkg, "package-lock.json packages[\"\"]");
    return pkg;
}
function tmp(t, prefix) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return dir;
}

/** Repo sementara: main v0.3.0 (tag), branch development, hook aktif. */
function fixture(t) {
    const dir = tmp(t, "estimasi-versi-");
    git(dir, ["init", "-q", "-b", "main"]);
    git(dir, ["config", "user.name", "Version test"]);
    git(dir, ["config", "user.email", "version-test@example.invalid"]);
    git(dir, ["config", "commit.gpgsign", "false"]);
    git(dir, ["config", "tag.gpgsign", "false"]);
    git(dir, ["config", "core.autocrlf", "true"]);
    write(dir, "package.json", PKG);
    write(dir, "package-lock.json", LOCK);
    write(dir, "docs/CHANGELOG.md", CHL);
    write(dir, RIWAYAT, HAL("0.0.0–99.0.0"));
    write(dir, "scripts/versi.cjs", read(ROOT, "scripts/versi.cjs"));
    write(dir, ".githooks/pre-commit", read(ROOT, ".githooks/pre-commit"));
    write(dir, ".githooks/post-merge", read(ROOT, ".githooks/post-merge"));
    write(dir, ".githooks/pre-merge-commit", read(ROOT, ".githooks/pre-merge-commit"));
    for (const hook of ["pre-commit", "pre-merge-commit", "post-merge"]) fs.chmodSync(path.join(dir, ".githooks", hook), 0o755); // Linux dan macOS mengabaikan hook tanpa izin jalan.
    write(dir, ".gitattributes", read(ROOT, ".gitattributes"));
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-q", "-m", "awal"]);
    git(dir, ["tag", "-a", "v0.3.0", "-m", "v0.3.0"]);
    git(dir, ["checkout", "-q", "-b", "development"]);
    V.pasang(dir);
    return dir;
}
function commitFile(dir, rel, text) {
    write(dir, rel, text);
    git(dir, ["add", rel]);
    git(dir, ["commit", "-q", "-m", rel]);
}
/** Remote bare sebagai origin, berisi main + development. */
function withRemote(t, dir) {
    const remote = tmp(t, "estimasi-remote-");
    git(remote, ["init", "-q", "--bare"]);
    git(dir, ["remote", "add", "origin", remote]);
    git(dir, ["push", "-q", "origin", "main", "development"]);
    return remote;
}

test("repo: package.json punya versi dan perintah, hook LF, CHANGELOG punya bagian Belum dirilis", () => {
    const pkg = JSON.parse(read(ROOT, "package.json"));
    V.parseStable(pkg.version);
    assert.equal(pkg.scripts.versi, "node scripts/versi.cjs");
    for (const hook of ["pre-commit", "pre-merge-commit", "post-merge"]) assert.ok(!read(ROOT, `.githooks/${hook}`).includes("\r"), `${hook} harus LF`);
    assert.match(read(ROOT, "docs/CHANGELOG.md"), /^## Belum dirilis/m);
});

test("fungsi murni: patch/minor, ganti versi package.json & lockfile, judul CHANGELOG", () => {
    assert.deepEqual(V.bumpPatch([0, 3, 9]), [0, 3, 10]);
    assert.deepEqual(V.nextMinor([0, 3, 16]), [0, 4, 0]);
    assert.ok(V.cmpVersion([0, 4, 0], [0, 3, 99]) > 0);
    assert.throws(() => V.parseStable("0.4"), /tidak valid/);
    assert.throws(() => V.parseStable("0.4.0-dev.1"), /tidak valid/);
    assert.equal(V.setVersion(PKG, "package.json", [0, 3, 1]), PKG.replace("0.3.0", "0.3.1"));
    const lock = JSON.parse(V.setVersion(LOCK, "package-lock.json", [0, 3, 1]));
    assert.equal(lock.version, "0.3.1");
    assert.equal(lock.packages[""].version, "0.3.1");
    assert.equal(lock.packages["node_modules/x"].version, "1.2.3");
    assert.equal(V.setVersion(PKG.replace(/\n/g, "\r\n"), "package.json", [1, 0, 0]), PKG.replace("0.3.0", "1.0.0").replace(/\n/g, "\r\n"));
    const c = V.releaseChangelog(CHL, "0.4.0", "2026-11-20");
    assert.ok(c.startsWith("# Changelog\r\n\r\n## Belum dirilis\r\n\r\n## 0.4.0 (2026-11-20)\r\n- fitur baru\r\n"), JSON.stringify(c));
    assert.throws(() => V.releaseChangelog("# x\n", "0.4.0", "d"), /Belum dirilis/);
});

test("riwayat versi repo memuat versi sekarang", () => {
    assert.ok(V.adaRiwayat(read(ROOT, RIWAYAT), V.parseStable(JSON.parse(read(ROOT, "package.json")).version)));
    const html = HAL("1.2.10–1.2.12") + HAL("1.2.9");
    for (const p of [9, 10, 11, 12]) assert.ok(V.adaRiwayat(html, [1, 2, p]), String(p));
    for (const p of [1, 8, 13]) assert.ok(!V.adaRiwayat(html, [1, 2, p]), String(p));
});

test("riwayat: commit, merge, dan rilis berhenti sampai versinya punya entri; tidak ada yang berubah", (t) => {
    const dir = fixture(t);
    commitFile(dir, RIWAYAT, HAL("0.3.1"));
    const tolak = (args) => {
        const head = git(dir, ["rev-parse", "HEAD"]);
        assert.throws(() => git(dir, args), /Riwayat versi belum memuat 0\.3\.\d/);
        assert.equal(git(dir, ["rev-parse", "HEAD"]), head);
    };
    write(dir, "a.txt", "a");
    git(dir, ["add", "a.txt"]);
    write(dir, RIWAYAT, HAL("0.3.2")); // belum di-stage: tetap ditolak
    tolak(["commit", "-q", "-m", "a"]);
    assert.equal(git(dir, ["diff", "--cached", "--name-only"]), "a.txt", "versi tidak ikut di-stage");
    commitFile(dir, RIWAYAT, HAL("0.3.2"));
    assert.equal(ver(dir, "HEAD"), "0.3.2");

    git(dir, ["checkout", "-q", "-b", "fitur"]);
    commitFile(dir, "f.txt", "f");
    git(dir, ["checkout", "-q", "development"]);
    commitFile(dir, RIWAYAT, HAL("0.3.3"));
    tolak(["merge", "-q", "--no-ff", "fitur", "-m", "gabung"]);
    commitFile(dir, RIWAYAT, HAL("0.3.4")); // menyelesaikan merge yang berhenti
    assert.equal(ver(dir, "HEAD"), "0.3.4");
    assert.equal(git(dir, ["rev-list", "--parents", "-n", "1", "HEAD"]).split(" ").length, 3);
    git(dir, ["checkout", "-q", "-b", "siap"]);
    commitFile(dir, RIWAYAT, HAL("0.3.5"));
    git(dir, ["checkout", "-q", "development"]);
    git(dir, ["merge", "-q", "--no-ff", "siap", "-m", "entri dari cabang"]);
    assert.equal(ver(dir, "HEAD"), "0.3.5");

    const head = git(dir, ["rev-parse", "HEAD"]);
    const log = [];
    V.rilis(dir, { log: (x) => log.push(x), coba: true });
    assert.match(log.join("\n"), /belum memuat 0\.4\.0/);
    assert.throws(() => V.rilis(dir, { log: quiet, runTests: () => true }), /belum memuat 0\.4\.0/);
    assert.equal(git(dir, ["rev-parse", "HEAD"]), head);
    assert.equal(git(dir, ["status", "--porcelain"]), "");
    commitFile(dir, RIWAYAT, HAL("0.4.0") + HAL("0.3.6"));
    assert.equal(V.rilis(dir, { log: quiet, runTests: () => true }).versi, "0.4.0");
});

test("hook: tiap commit di development naik patch (package.json + lockfile), tree bersih", (t) => {
    const dir = fixture(t);
    commitFile(dir, "a.txt", "a");
    assert.equal(ver(dir, "HEAD"), "0.3.1");
    commitFile(dir, "b.txt", "b");
    assert.equal(ver(dir, "HEAD"), "0.3.2");
    assert.equal(JSON.parse(read(dir, "package.json")).version, "0.3.2");
    assert.equal(git(dir, ["status", "--porcelain"]), "");
});

test("hook: perubahan package.json yang belum di-stage tidak ikut; commit kosong ditolak tanpa bump", (t) => {
    const dir = fixture(t);
    write(dir, "package.json", PKG.replace("node -e 0", "node -e 1"));
    commitFile(dir, "a.txt", "a");
    assert.equal(ver(dir, "HEAD"), "0.3.1");
    assert.ok(git(dir, ["show", "HEAD:package.json"]).includes("node -e 0"));
    assert.ok(read(dir, "package.json").includes("node -e 1") && read(dir, "package.json").includes("0.3.1"));
    const r = spawnSync("git", ["commit", "-q", "-m", "kosong"], { cwd: dir, encoding: "utf8" });
    assert.notEqual(r.status, 0, "commit tanpa perubahan staged harus gagal");
    assert.equal(ver(dir, "HEAD"), "0.3.1");
});

test("hook: tidak aktif di branch lain atau dengan LP_TANPA_VERSI=1", (t) => {
    const dir = fixture(t);
    write(dir, "c.txt", "c");
    git(dir, ["add", "c.txt"]);
    git(dir, ["commit", "-q", "-m", "c"], { LP_TANPA_VERSI: "1" });
    assert.equal(ver(dir, "HEAD"), "0.3.0");
    git(dir, ["checkout", "-q", "-b", "fitur"]);
    commitFile(dir, "d.txt", "d");
    assert.equal(ver(dir, "HEAD"), "0.3.0");
});

test("tag diabaikan: versi hanya dari package.json; versi lebih tinggi yang di-stage manual dipertahankan", (t) => {
    const dir = fixture(t);
    git(dir, ["tag", "v0.9.0"]); // tag manual pemilik tidak ikut menentukan versi
    assert.match(V.status(dir), /main: +v0\.3\.0/);
    commitFile(dir, "a.txt", "a");
    assert.equal(ver(dir, "HEAD"), "0.3.1");
    write(dir, "package.json", V.setVersion(read(dir, "package.json"), "package.json", [0, 3, 16]));
    write(dir, "package-lock.json", V.setVersion(read(dir, "package-lock.json"), "package-lock.json", [0, 3, 16]));
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-q", "-m", "set 0.3.16"]);
    assert.equal(ver(dir, "HEAD"), "0.3.16");
    commitFile(dir, "b.txt", "b");
    assert.equal(ver(dir, "HEAD"), "0.3.17");
    assert.equal(V.rilis(dir, { log: quiet, runTests: () => true, tanggal: "2026-11-20" }).versi, "0.4.0");
    assert.equal(ver(dir, "main"), "0.4.0");
});

test("hook: merge cabang fitur ke development ikut menaikkan patch, juga bila konfliknya diselesaikan dulu", (t) => {
    const dir = fixture(t);
    git(dir, ["checkout", "-q", "-b", "fitur"]);
    commitFile(dir, "fitur.txt", "f");
    git(dir, ["checkout", "-q", "development"]);
    git(dir, ["merge", "-q", "--no-ff", "fitur", "-m", "gabung"]);
    assert.equal(ver(dir, "HEAD"), "0.3.1");
    assert.equal(git(dir, ["status", "--porcelain"]), "");
    assert.equal(git(dir, ["rev-list", "--parents", "-n", "1", "HEAD"]).split(" ").length, 3, "tetap commit merge");
    git(dir, ["checkout", "-q", "-b", "lanjut"]);
    commitFile(dir, "lanjut.txt", "l");
    git(dir, ["checkout", "-q", "development"]);
    git(dir, ["merge", "-q", "--ff-only", "lanjut"]);
    assert.equal(git(dir, ["rev-parse", "HEAD"]), git(dir, ["rev-parse", "lanjut"]), "fast-forward tidak diubah");
    git(dir, ["checkout", "-q", "fitur"]);
    commitFile(dir, "sama.txt", "dari fitur");
    git(dir, ["checkout", "-q", "development"]);
    commitFile(dir, "sama.txt", "dari development");
    assert.throws(() => git(dir, ["merge", "-q", "--no-ff", "fitur", "-m", "gabung"]), /CONFLICT/);
    commitFile(dir, "sama.txt", "beres");
    assert.equal(ver(dir, "HEAD"), "0.3.3");
    assert.equal(git(dir, ["rev-list", "--parents", "-n", "1", "HEAD"]).split(" ").length, 3);
});

test("rilis tanpa remote: tes -> commit rilis -> merge --no-ff -> development = main; patch lanjut", (t) => {
    const dir = fixture(t);
    commitFile(dir, "a.txt", "a");
    commitFile(dir, "b.txt", "b");
    let tes = 0;
    const r = V.rilis(dir, { log: quiet, runTests: () => { tes++; return true; }, tanggal: "2026-11-20" });
    assert.deepEqual(r, { versi: "0.4.0", push: false });
    assert.equal(tes, 1);
    assert.equal(ver(dir, "main"), "0.4.0");
    assert.equal(git(dir, ["rev-parse", "main"]), git(dir, ["rev-parse", "development"]));
    assert.equal(git(dir, ["tag", "--list"]), "v0.3.0", "tag tidak dibuat");
    assert.equal(git(dir, ["rev-list", "--parents", "-n", "1", "main"]).split(" ").length, 3, "merge commit (--no-ff)");
    assert.equal(git(dir, ["rev-parse", "--abbrev-ref", "HEAD"]), "development");
    assert.match(read(dir, "docs/CHANGELOG.md"), /## Belum dirilis\r?\n\r?\n## 0\.4\.0 \(2026-11-20\)\r?\n- fitur baru/);
    assert.equal(git(dir, ["status", "--porcelain"]), "");
    commitFile(dir, "c.txt", "c");
    assert.equal(ver(dir, "HEAD"), "0.4.1");
});

test("merge pertama: angka lama di main tidak dipakai, 0.0.x menjadi 0.1.0", (t) => {
    const dir = fixture(t);
    write(dir, "package.json", V.setVersion(read(dir, "package.json"), "package.json", [0, 0, 1]));
    write(dir, "package-lock.json", V.setVersion(read(dir, "package-lock.json"), "package-lock.json", [0, 0, 1]));
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-q", "-m", "mulai 0.0.1"], { LP_TANPA_VERSI: "1" });
    commitFile(dir, "a.txt", "a");
    assert.equal(ver(dir, "HEAD"), "0.0.2");
    assert.match(V.status(dir), /Merge ke main berikutnya: v0\.1\.0/);
    assert.equal(V.rilis(dir, { log: quiet, runTests: () => true, tanggal: "2026-12-25" }).versi, "0.1.0");
    assert.equal(ver(dir, "main"), "0.1.0");
    commitFile(dir, "b.txt", "b");
    assert.equal(ver(dir, "HEAD"), "0.1.1");
    assert.equal(V.rilis(dir, { log: quiet, runTests: () => true, tanggal: "2026-12-26" }).versi, "0.2.0");
});

test("rilis dengan remote: main dan development ter-push tanpa tag; ditolak bila origin/main berbeda", (t) => {
    const dir = fixture(t);
    const remote = withRemote(t, dir);
    commitFile(dir, "a.txt", "a");
    const r = V.rilis(dir, { log: quiet, runTests: () => true, tanggal: "2026-11-20" });
    assert.deepEqual(r, { versi: "0.4.0", push: true });
    assert.equal(git(remote, ["rev-parse", "main"]), git(dir, ["rev-parse", "main"]));
    assert.equal(git(remote, ["rev-parse", "development"]), git(dir, ["rev-parse", "main"]));
    assert.equal(git(remote, ["tag", "--list"]), "", "tag tidak dikirim");

    // Ada commit di origin/main yang tidak ada lokal -> rilis berhenti sebelum mengubah apa pun.
    const other = tmp(t, "estimasi-clone-");
    git(other, ["clone", "-q", "-b", "main", remote, "."]);
    git(other, ["config", "user.name", "Lain"]);
    git(other, ["config", "user.email", "lain@example.invalid"]);
    write(other, "hotfix.txt", "x");
    git(other, ["add", "hotfix.txt"]);
    git(other, ["commit", "-q", "-m", "hotfix"]);
    git(other, ["push", "-q", "origin", "main"]);
    commitFile(dir, "b.txt", "b");
    const head = git(dir, ["rev-parse", "HEAD"]);
    assert.throws(() => V.rilis(dir, { log: quiet, runTests: () => true }), /tidak sama dengan origin\/main/);
    assert.equal(git(dir, ["rev-parse", "HEAD"]), head);
    assert.equal(ver(dir, "main"), "0.4.0");
});

test("clone baru tanpa main lokal: status dan rilis memakai origin/main", (t) => {
    const asal = fixture(t), remote = withRemote(t, asal), dir = tmp(t, "estimasi-clone-");
    git(dir, ["clone", "-q", "-b", "development", remote, "."]);
    git(dir, ["config", "user.name", "Version test"]);
    git(dir, ["config", "user.email", "version-test@example.invalid"]);
    V.pasang(dir);
    assert.match(V.status(dir), /main: +v0\.3\.0/);
    commitFile(dir, "a.txt", "a");
    assert.equal(V.rilis(dir, { log: quiet, runTests: () => true, tanggal: "2026-12-25" }).versi, "0.4.0");
    assert.equal(git(remote, ["rev-parse", "main"]), git(dir, ["rev-parse", "main"]));
});

test("rilis ditolak: tes gagal (tidak ada yang berubah), tree kotor, bukan development, tanpa commit baru, --coba", (t) => {
    const dir = fixture(t);
    assert.throws(() => V.rilis(dir, { log: quiet, runTests: () => true }), /Tidak ada commit baru/);
    commitFile(dir, "a.txt", "a");
    const head = git(dir, ["rev-parse", "HEAD"]);
    assert.throws(() => V.rilis(dir, { log: quiet, runTests: () => false }), /Tes gagal/);
    assert.equal(git(dir, ["rev-parse", "HEAD"]), head);
    assert.equal(git(dir, ["status", "--porcelain"]), "");
    const coba = V.rilis(dir, { log: quiet, coba: true, runTests: () => { throw new Error("tidak boleh"); } });
    assert.equal(coba.versi, "0.4.0");
    assert.equal(ver(dir, "main"), "0.3.0");
    write(dir, "a.txt", "ubah");
    assert.throws(() => V.rilis(dir, { log: quiet, runTests: () => true }), /belum di-commit/);
    git(dir, ["checkout", "-q", "--", "a.txt"]);
    git(dir, ["checkout", "-q", "main"]);
    assert.throws(() => V.rilis(dir, { log: quiet, runTests: () => true }), /dari branch development/);
});
