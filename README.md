# Ruang Muse
Komunitas pengguna Muse, tidak berafiliasi dengan Meta. Aturan: [ATURAN.md](ATURAN.md).

## Pasang
1. Buat proyek Firebase BARU (paket Spark, tanpa kartu). Jangan pakai proyek Airdrop Hub: rules akan tertimpa.
2. Authentication > Sign-in method > GitHub. Salin callback URL.
3. GitHub > Settings > Developer settings > OAuth Apps > New: tempel callback URL, lalu salin Client ID dan Secret ke Firebase.
4. Isi `config.js`. Buat Firestore, tempel isi `firestore.rules` di tab Rules, Publish.
5. Unggah ke repo GitHub. Settings > Pages > Deploy from a branch > main.
6. Authentication > Settings > Authorized domains: tambah `USERNAME.github.io`.
7. Login sekali, salin UID Anda dari Authentication > Users, lalu buat dokumen `admins/UID` (isi bebas) di Firestore.
8. App Check: daftarkan reCAPTCHA v3, isi `appCheckKey`, aktifkan enforcement.

## Moderasi
Tab Anggota: Setujui atau Cabut. Sebelum menyetujui, buka `https://api.github.com/user/ID`
dan cocokkan username-nya, serta pastikan nama Muse tidak meniru anggota lain.
Laporan ada di koleksi `reports`. Grup dihapus lewat Firebase Console.

## Lisensi
Tulisan: CC BY 4.0. Kode: MIT.
