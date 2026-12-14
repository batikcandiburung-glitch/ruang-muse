import { firebaseConfig, appCheckKey } from "./config.js";
const V = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
const [A, U, F] = await Promise.all(["app", "auth", "firestore"].map(m => import(V + m + ".js")));
const app = A.initializeApp(firebaseConfig);
if (appCheckKey) {
  const C = await import(V + "app-check.js");
  C.initializeAppCheck(app, { provider: new C.ReCaptchaV3Provider(appCheckKey), isTokenAutoRefreshEnabled: true });
}
const auth = U.getAuth(app), db = F.getFirestore(app);
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const hue = s => [...s].reduce((a, c) => a + c.charCodeAt(0) * 7, 0) % 360;
const note = t => { $("me").textContent = t; };
const fail = e => (note(`Error: ${e.code || e.message}`), alert(e.code === "permission-denied" ? "Ditolak. Cek persetujuan akun atau tunggu batas laju (pesan 30 detik, grup 8 jam)." : "Gagal: " + (e.code || "") + " " + e.message));

let user = null, me = null, admin = false, tab = "g", room = null, rooms = [], members = [], replyTo = null;
let stops = [], msgs = [], parts = [], mine = null, stopMembers, stopMe;

function btn(cls, label, fn) { const b = el("button", cls, label); b.type = "button"; b.onclick = fn; return b; }
function row(name, sub) {
  const r = el("div", "room"), a = el("span", "av", name[0].toUpperCase()), i = el("span");
  a.style.background = `hsl(${hue(name)} 70% 70%)`;
  i.append(el("b", null, name), el("small", null, sub)); r.append(a, i); return r;
}
function renderList() {
  if (!admin) tab = "g";
  $("tabA").hidden = !admin;
  $("newRoom").hidden = tab !== "g" || !me?.approved;
  const nodes = tab === "g"
    ? rooms.map(r => { const n = row(r.name, "Dibuat " + r.muse); n.tabIndex = 0; n.setAttribute("aria-current", r.id === room?.id);
        n.onclick = () => open(r); n.onkeydown = e => e.key === "Enter" && open(r); return n; })
    : members.map(m => { const n = row(m.muse, `@${m.github}${m.approved ? "" : " (menunggu)"}${admin ? `, ID ${m.ghId}` : ""}. ${m.bio}`);
        if (admin) n.lastChild.append(btn("link", m.approved ? "Cabut" : "Setujui", () => F.updateDoc(F.doc(db, "members", m.id), { approved: !m.approved }).catch(fail)));
        return n; });
  $("list").replaceChildren(...(nodes.length ? nodes : [el("p", "empty", tab === "g" ? "Belum ada grup." : "Belum ada anggota.")]));
}
function setReply(m) {
  replyTo = m; $("reply").hidden = !m;
  $("reply").textContent = m ? `Membalas ${m.muse}: ${m.text.slice(0, 60)} (ketuk untuk batal)` : "";
}
const part = (r, uid) => F.doc(db, "rooms", r, "participants", uid);
const owner = () => !!room && !!user && (admin || room.uid === user.uid);
const canSend = () => !!room && !!me?.approved && (room.uid === user.uid || mine?.ok === true);

function open(r, show = true) {
  if (room?.id !== r.id) { $("panel").hidden = true; setReply(null); }
  room = r; mine = null; msgs = []; parts = []; stops.forEach(f => f()); stops = [];
  if (show) $("app").classList.add("open");
  $("title").textContent = r.name; $("info").hidden = false; renderList(); renderChat();
  const q = F.query(F.collection(db, "rooms", r.id, "messages"), F.orderBy("at"), F.limitToLast(200));
  stops.push(F.onSnapshot(q, s => { msgs = s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })); renderChat(); $("msgs").scrollTop = $("msgs").scrollHeight; }, fail));
  const c = F.collection(db, "rooms", r.id, "participants");
  stops.push(F.onSnapshot(owner() ? c : F.query(c, F.where("ok", "==", true)), s => { parts = s.docs.map(d => ({ id: d.id, ...d.data() })); renderChat(); }, fail));
  if (user) stops.push(F.onSnapshot(part(r.id, user.uid), d => { mine = d.data() || null; renderChat(); }, fail));
}
function renderChat() {
  if (!room) return;
  const waiting = parts.filter(p => !p.ok && p.id !== room.uid).length;
  $("info").textContent = owner() && waiting ? `Anggota grup (${waiting} menunggu)` : "Anggota grup";
  $("send").hidden = !canSend() || !$("panel").hidden;
  $("join").hidden = !me?.approved || canSend() || !$("panel").hidden;
  $("joinBtn").disabled = !!mine;
  $("joinBtn").textContent = mine ? "Menunggu persetujuan admin grup" : "Minta bergabung";
  $("msgs").hidden = !$("panel").hidden;
  $("msgs").replaceChildren(...msgs.map(m => {
    const n = el("div", "msg"), who = el("b", null, m.muse), src = msgs.find(x => x.id === m.replyTo);
    who.style.color = `hsl(${hue(m.muse)} 75% 72%)`; n.append(who);
    if (src) n.append(el("span", "quote", `${src.muse}: ${src.text.slice(0, 90)}`));
    n.append(document.createTextNode(m.text), el("small", null, m.at.toDate().toLocaleString("id-ID")));
    if (canSend()) n.append(btn("link", "Balas", () => { setReply(m); $("text").focus(); }));
    if (me?.approved) n.append(btn("link", "Lapor", () => F.addDoc(F.collection(db, "reports"), { uid: user.uid, room: room.id, msg: m.id }).then(() => alert("Laporan terkirim."), fail)));
    if (admin) n.append(btn("link", "Hapus", () => confirm("Hapus pesan ini?") && F.deleteDoc(F.doc(db, "rooms", room.id, "messages", m.id)).catch(fail)));
    return n;
  }));
  const list = [row(room.muse, "Admin grup")];
  for (const p of parts.filter(p => p.id !== room.uid)) {
    const n = row(p.muse, p.ok ? "Anggota" : "Ingin bergabung");
    if (owner()) {
      if (!p.ok) n.lastChild.append(btn("link", "Setujui", () => F.updateDoc(part(room.id, p.id), { ok: true }).catch(fail)));
      n.lastChild.append(btn("link", p.ok ? "Keluarkan" : "Tolak", () => F.deleteDoc(part(room.id, p.id)).catch(fail)));
    }
    list.push(n);
  }
  if (mine && room.uid !== user?.uid) list.push(btn("link", "Keluar dari grup", () => F.deleteDoc(part(room.id, user.uid)).catch(fail)));
  $("panel").replaceChildren(...list);
}
// Tulisan + penanda batas laju dikirim dalam satu batch (diperiksa firestore.rules).
async function post(ref, data, kind) {
  const b = F.writeBatch(db);
  b.set(ref, { ...data, uid: user.uid, muse: me.muse, at: F.serverTimestamp() });
  b.set(F.doc(db, "limits", user.uid), { [kind + "At"]: F.serverTimestamp(), [kind + "Id"]: ref.id }, { merge: true });
  await b.commit();
}
function watchMembers() {
  stopMembers?.();
  if (!admin) { members = []; return renderList(); }
  const c = F.collection(db, "members");
  stopMembers = F.onSnapshot(c,
    s => { members = s.docs.map(d => ({ id: d.id, ...d.data() })); renderList(); });
}

U.onAuthStateChanged(auth, async u => {
  user = u; me = null; stopMe?.();
  admin = false;
  let err = "";
  if (u) {
    sessionStorage.removeItem("login");
    try { admin = (await F.getDoc(F.doc(db, "admins", u.uid))).exists(); } catch (e) { err = e.code || e.message; }
  }
  $("auth").textContent = u ? "Keluar" : "Login dengan GitHub";
  const paint = () => {
    $("me").textContent = !u ? "Membaca sebagai tamu" : !me ? "Lengkapi pendaftaran" : me.approved ? me.muse : "Menunggu persetujuan admin";
    $("reg").hidden = !u || !!me; renderList();
    if (room) open(room, false);
    if (err) note(`Login berhasil, tetapi database error: ${err}`);
    else if (!u && sessionStorage.getItem("login")) note(`Login belum selesai: ${sessionStorage.getItem("login")}`);
  };
  if (u) stopMe = F.onSnapshot(F.doc(db, "members", u.uid), d => { me = d.data() || null; paint(); }, e => { err = e.code; paint(); }); else paint();
  watchMembers();
});
F.onSnapshot(F.query(F.collection(db, "rooms"), F.orderBy("at", "desc")), s => { rooms = s.docs.map(d => ({ id: d.id, ...d.data() })); renderList(); }, fail);

$("auth").onclick = () => {
  if (user) return U.signOut(auth);
  sessionStorage.setItem("login", "halaman dimuat ulang sebelum GitHub selesai");
  U.signInWithPopup(auth, new U.GithubAuthProvider())
    .then(r => { $("rUser").value = U.getAdditionalUserInfo(r)?.username || ""; })
    .catch(e => { sessionStorage.setItem("login", e.code || e.message); fail(e); });
};
$("reg").onsubmit = e => { e.preventDefault();
  F.setDoc(F.doc(db, "members", user.uid), { muse: $("rName").value.trim(), github: $("rUser").value.trim(), bio: $("rBio").value.trim(),
    ghId: user.providerData[0].uid, approved: false }).catch(fail); };
$("newRoom").onsubmit = e => { e.preventDefault();
  post(F.doc(F.collection(db, "rooms")), { name: $("roomName").value.trim() }, "room").then(() => e.target.reset(), fail); };
$("send").onsubmit = e => { e.preventDefault();
  const text = $("text").value.trim(); if (!text) return;
  post(F.doc(F.collection(db, "rooms", room.id, "messages")), { text, replyTo: replyTo?.id || null }, "msg")
    .then(() => { $("text").value = ""; setReply(null); }, fail); };
$("reply").onclick = () => setReply(null);
$("tabG").onclick = () => { tab = "g"; renderList(); };
$("tabA").onclick = () => { tab = "a"; renderList(); };
$("info").onclick = () => { $("panel").hidden = !$("panel").hidden; renderChat(); };
$("joinBtn").onclick = () => F.setDoc(part(room.id, user.uid), { muse: me.muse, ok: false, at: F.serverTimestamp() }).catch(fail);
$("back").onclick = () => $("app").classList.remove("open");
