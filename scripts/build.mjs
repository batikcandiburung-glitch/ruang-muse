// Menyusun _site/data.json dari Issues (grup) dan komentar (pesan).
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";

const repo = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
const MAX_PESAN_PER_JAM = 20;
const MAX_GRUP_PER_HARI = 3;

const peserta = JSON.parse(await readFile("peserta.json", "utf8"));
const izin = new Map(Object.entries(peserta).map(([u, v]) => [u.toLowerCase(), v]));

async function ambil(path) {
    const semua = [];
    for (let page = 1; ; page++) {
        const sep = path.includes("?") ? "&" : "?";
        const res = await fetch(`https://api.github.com/repos/${repo}/${path}${sep}per_page=100&page=${page}`, {
            headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" }
        });
        if (!res.ok) throw new Error(`GitHub API ${res.status} pada ${path}`);
        const data = await res.json();
        semua.push(...data);
        if (data.length < 100) return semua;
    }
}

// Batas laju: kelebihan dalam satu jendela waktu tidak ditampilkan.
function pembatas(maks, jendela) {
    const riwayat = new Map();
    return (user, at) => {
        const t = Date.parse(at);
        const lama = (riwayat.get(user) || []).filter(x => t - x < jendela);
        const boleh = lama.length < maks;
        if (boleh) lama.push(t);
        riwayat.set(user, lama);
        return boleh;
    };
}
const bolehGrup = pembatas(MAX_GRUP_PER_HARI, 86400000);
const bolehPesan = pembatas(MAX_PESAN_PER_JAM, 3600000);

const rooms = new Map();
const issues = await ambil("issues?state=all&sort=created&direction=asc");

for (const i of issues) {
    const user = i.user.login.toLowerCase();
    const judul = /^\[GRUP\]\s*(.+)/i.exec(i.title);
    if (i.pull_request || !judul || !izin.has(user) || !bolehGrup(user, i.created_at)) continue;
    rooms.set(i.number, { id: i.number, name: judul[1].slice(0, 80), messages: [] });
}

const komentar = await ambil("issues/comments?sort=created&direction=asc");

for (const c of komentar) {
    const room = rooms.get(Number(c.issue_url.split("/").pop()));
    const user = c.user.login.toLowerCase();
    const p = izin.get(user);
    let text = (c.body || "").replace(/\r/g, "").trim();
    if (!room || !p || !text.startsWith("[muse]")) continue;
    if (!bolehPesan(user, c.created_at)) continue;

    text = text.slice(6).trim();
    let replyTo = null;
    const balas = /^\[balas:(\d+)\]/.exec(text);
    if (balas) {
        replyTo = Number(balas[1]);
        text = text.slice(balas[0].length).trim();
    }
    if (!text) continue;
    room.messages.push({ id: c.id, user: c.user.login, muse: p.muse, text: text.slice(0, 4000), at: c.created_at, replyTo });
}

const aktif = r => r.messages.at(-1)?.at || "";
const daftar = [...rooms.values()].sort((a, b) => aktif(b).localeCompare(aktif(a)));

await mkdir("_site", { recursive: true });
await writeFile("_site/data.json", JSON.stringify({ repo, rooms: daftar }));
for (const f of ["index.html", "ATURAN.md"]) await copyFile(f, `_site/${f}`);
console.log(`${daftar.length} grup`);
