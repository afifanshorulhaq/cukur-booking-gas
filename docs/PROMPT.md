# PROMPT — Web App Booking Cukur Rambut (Google Apps Script)

Salin semua teks di bawah garis ini ke Claude Code / AI coding agent.

---

## Peran kamu

Kamu senior full-stack developer yang paham Google Apps Script (GAS), Google Sheets, dan UI yang rapi. Tugasmu membangun **project GitHub lengkap dan siap pakai**: web app booking cukur rambut online, plus README berisi langkah instalasi yang bisa diikuti orang awam.

Tulis **kode lengkap untuk semua file**. Jangan tulis placeholder seperti `// TODO`, `// logic here`, atau "sisanya sama". Kalau file panjang, tetap tulis sampai selesai.

## Konteks bisnis

Usaha cukur rambut yang jemput bola: tukang cukur datang ke beberapa **basecamp/spot** (asrama, kantor, pesantren, komunitas) pada **periode tertentu**. Pelanggan booking dulu lewat web, bayar, lalu dicukur. Admin mengelola semuanya dari satu dashboard.

## Tech stack (wajib)

- **Google Apps Script** sebagai backend (`doGet`, `google.script.run`)
- **Google Sheets** sebagai database (satu spreadsheet, banyak sheet)
- **Google Drive** untuk menyimpan foto bukti cukur
- **HtmlService** untuk frontend: HTML + CSS + vanilla JavaScript. Jangan pakai React, Vue, Tailwind, Bootstrap, atau jQuery.
- Font dari Google Fonts boleh. Selain itu jangan pakai library CDN.
- Notifikasi WhatsApp lewat **API gateway pihak ketiga** dengan `UrlFetchApp`. Default-nya **Fonnte** (`https://api.fonnte.com/send`), tapi buat lewat satu fungsi adapter `sendWhatsApp(nomor, pesan)` supaya provider gampang diganti (Wablas, Watzap, dll).
- Simpan rahasia (password admin, token WA) di **Script Properties**, jangan di kode.
- Struktur siap dipakai dengan **clasp** (`.clasp.json.example`, `appsscript.json`).

## Struktur repo yang diharapkan

```
cukur-booking-gas/
├── README.md
├── LICENSE (MIT)
├── .gitignore
├── .clasp.json.example
├── docs/
│   └── screenshots/ (kosong, beri .gitkeep)
└── src/
    ├── appsscript.json
    ├── Code.gs          → doGet, routing, include()
    ├── Setup.gs         → setup(): bikin semua sheet + header + folder Drive + data contoh
    ├── Auth.gs          → login admin, session token
    ├── Db.gs            → helper baca/tulis sheet (getAll, findBy, insert, update), LockService
    ├── Customer.gs      → API untuk pelanggan
    ├── Admin.gs         → API untuk admin
    ├── Ledger.gs        → saldo / buku kas
    ├── Audit.gs         → audit trail
    ├── WhatsApp.gs      → adapter + template pesan + log
    ├── Index.html       → halaman pelanggan
    ├── Admin.html       → halaman admin
    ├── Styles.html      → CSS (light + dark)
    ├── JsCommon.html    → util JS bersama (format Rupiah, tanggal, toast, theme toggle)
    ├── JsCustomer.html
    └── JsAdmin.html
```

Routing: `/exec` = halaman pelanggan, `/exec?page=admin` = halaman admin.

## Struktur database (Google Sheets)

Buat fungsi `setup()` yang membuat sheet ini beserta header-nya kalau belum ada. Semua ID pakai format pendek yang mudah dibaca (misal `TRX-251211-0007`).

1. **Basecamp** — `id, nama, alamat, catatan, aktif (TRUE/FALSE), dibuat_pada`
2. **Periode** — `id, nama (misal "Periode 3 — Desember"), tanggal_mulai, tanggal_selesai, hari_cukur (daftar tanggal/hari, misal "Sabtu, Minggu"), basecamp_ids (boleh kosong = semua basecamp), kuota (boleh kosong = tanpa batas), status (BUKA/TUTUP), dibuat_pada`
3. **Paket** — `id, nama, harga, deskripsi, durasi_menit, aktif, urutan`
4. **Pelanggan** — `wa (format 628xxx, unik), nama, basecamp_terakhir, pertama_order, total_order`
5. **Transaksi** — `id, tanggal_order, wa, nama, basecamp_id, periode_id, paket_id, paket_nama, harga, status_bayar (BELUM/LUNAS), tanggal_lunas, metode_bayar (Tunai/Transfer/QRIS), status_cukur (BELUM/SUDAH), bukti_cukur_file_id, bukti_cukur_url, tanggal_cukur, catatan_admin, diubah_pada`
6. **Saldo** (buku kas) — `id, tanggal, tipe (MASUK/KELUAR), kategori, nominal, keterangan, ref_trx_id, saldo_akhir, oleh`
7. **AuditLog** — `waktu, aktor (admin/pelanggan/sistem), aksi, entitas, entitas_id, data_sebelum (JSON), data_sesudah (JSON)`
8. **NotifLog** — `waktu, tujuan, template, status (TERKIRIM/GAGAL), respons`
9. **Pengaturan** — `kunci, nilai` (nama usaha, nomor WA admin, template pesan WA, teks info pembayaran, dll)

Pakai `LockService.getScriptLock()` setiap kali menulis supaya tidak bentrok kalau banyak order masuk bersamaan.

## Fitur PELANGGAN (`/exec`)

**Langkah 1 — input nomor WA dulu.**
- Satu layar sederhana: kolom nomor WA + tombol "Lanjut".
- Normalisasi nomor: `08xx`, `+628xx`, `628xx`, ada spasi/strip → semua jadi `628xx`. Validasi panjang wajar.
- **Kalau nomor sudah pernah order**: tampilkan sapaan pakai nama terakhirnya, lalu dua bagian: **Riwayat Order** dan tombol **Order Baru**.
- **Kalau nomor baru**: langsung tampilkan form order saja. **Tidak ada bagian riwayat sama sekali** (bukan "riwayat kosong", tapi memang tidak dirender).

**Form order:**
- Nama (terisi otomatis kalau pelanggan lama, tetap bisa diubah)
- Nomor WA (terkunci, dari langkah 1, ada link "ganti nomor")
- Basecamp → dropdown dari data Basecamp yang aktif (dikelola admin)
- Periode cukur → dropdown periode yang statusnya BUKA dan berlaku untuk basecamp yang dipilih. Tampilkan tanggal dan hari cukurnya. Kalau kuota penuh, opsi dinonaktifkan dengan label "penuh".
- Paket cukur → pilihan berbentuk daftar (bukan dropdown) berisi nama, harga, deskripsi singkat, dari data Paket yang aktif
- Ringkasan + total harga sebelum kirim
- Setelah kirim: halaman konfirmasi berisi nomor transaksi, info cara bayar (dari Pengaturan), dan tombol "Lihat riwayat"

**Riwayat order (untuk pelanggan lama):**
- Daftar transaksi terbaru di atas: no. transaksi, tanggal order, basecamp, periode, paket, harga
- Dua penanda status yang jelas: **Bayar: Lunas / Belum** dan **Cukur: Sudah / Belum**
- Kalau admin sudah upload bukti cukur → tombol "Lihat bukti" yang membuka foto
- Filter cepat: Semua / Belum lunas / Sudah dicukur

**Keamanan sederhana untuk pelanggan:**
- Karena akses cukup pakai nomor WA, tampilkan data seperlunya saja (jangan tampilkan nomor WA lengkap orang lain, jangan ada endpoint yang mengembalikan semua transaksi).
- Rate limit pakai `CacheService`: maksimal sekitar 10 cek nomor per menit per sesi browser, dan maksimal 3 order per nomor per jam.
- Validasi ulang semua input di server (basecamp aktif, periode BUKA, paket aktif, harga diambil dari server, bukan dari client).

## Fitur ADMIN (`/exec?page=admin`)

**Login:** password admin disimpan sebagai hash SHA-256 di Script Properties (`ADMIN_PASSWORD_HASH`). Setelah login, server membuat token sesi acak, disimpan di `CacheService` (berlaku 6 jam). Semua fungsi admin wajib cek token. Sediakan fungsi `setAdminPassword('passwordBaru')` yang dijalankan manual dari editor.

**Menu admin (sidebar di desktop, bottom nav di HP):**

1. **Dashboard**
   - Filter: periode, basecamp, status bayar (Semua/Lunas/Belum), status cukur, rentang tanggal order (dari–sampai)
   - Angka ringkas: total order, sudah lunas, belum lunas, total pendapatan (lunas), potensi pendapatan (belum lunas), sudah dicukur, belum dicukur
   - Rekap per basecamp dan per paket (tabel kecil, bukan grafik berlebihan)
   - Tabel transaksi hasil filter, bisa diurutkan, ada pencarian nama/no. WA/no. transaksi
   - Tombol export hasil filter ke CSV

2. **Transaksi** (detail per transaksi, buka dari tabel)
   - **Edit paket** cukur → hanya bisa selama status bayar masih BELUM. Harga ikut berubah sesuai paket baru. Setelah LUNAS, paket terkunci.
   - **Set lunas** → pilih metode bayar, konfirmasi nominal. Otomatis:
     - status_bayar = LUNAS, tanggal_lunas diisi
     - catat MASUK di Saldo dengan ref_trx_id
     - kirim WA ke pelanggan
     - catat di AuditLog
   - **Batalkan lunas** (dengan alasan wajib) → membuat entri koreksi KELUAR di Saldo, bukan menghapus entri lama
   - **Upload bukti cukur** → pilih foto dari HP/kamera. Kompres di browser dulu pakai canvas (sisi terpanjang maks 1280px, JPEG kualitas 0.8), kirim sebagai base64 ke server, simpan di folder Drive "Bukti Cukur/{periode}", set sharing "siapa saja yang punya link bisa melihat". Otomatis status_cukur = SUDAH, tanggal_cukur diisi, kirim WA ke pelanggan, catat audit.
   - Ganti foto bukti kalau salah upload (file lama dipindah ke trash, tercatat di audit)
   - Catatan admin per transaksi

3. **Basecamp / Spot cukur** → tambah, edit, nonaktifkan (jangan hapus permanen kalau sudah dipakai transaksi)

4. **Periode & hari cukur** → tambah/edit periode, tanggal mulai–selesai, hari cukur, basecamp yang berlaku, kuota, buka/tutup periode. Tampilkan jumlah order yang sudah masuk vs kuota.

5. **Paket cukur** → tambah, edit nama/harga/deskripsi/durasi, atur urutan tampil, aktif/nonaktif. Perubahan harga tidak mengubah transaksi lama (harga disimpan di transaksi saat order).

6. **Saldo**
   - Saldo saat ini ditampilkan besar di atas
   - Buku kas: semua MASUK/KELUAR, dengan filter tanggal dan kategori
   - Input manual pemasukan/pengeluaran (misal beli pisau cukur, transport ke basecamp)
   - Kolom saldo_akhir dihitung berurutan

7. **Audit trail**
   - Daftar semua aksi: siapa, kapan, apa, entitas mana
   - Bisa dibuka untuk melihat perubahan sebelum → sesudah (tampilkan hanya field yang berubah)
   - Filter berdasarkan aksi dan tanggal
   - Audit log hanya bisa ditambah, tidak bisa diedit atau dihapus dari aplikasi

8. **Notifikasi WA**
   - Isi token provider (disimpan ke Script Properties, ditampilkan tersamar)
   - Nomor WA admin untuk menerima notifikasi order baru
   - Template pesan yang bisa diedit, dengan variabel: `{nama}`, `{no_trx}`, `{basecamp}`, `{periode}`, `{paket}`, `{harga}`, `{link_bukti}`, `{nama_usaha}`
   - Template default (tulis dengan bahasa lisan yang wajar, jangan kaku):
     - Order baru → ke pelanggan dan ke admin
     - Pembayaran lunas → ke pelanggan
     - Bukti cukur sudah diupload → ke pelanggan
   - Tombol "Kirim tes"
   - Riwayat pengiriman dari NotifLog (berhasil/gagal + respons)
   - Kalau token belum diisi atau pengiriman gagal, aplikasi tetap jalan normal (notifikasi tidak boleh menggagalkan transaksi). Sebagai cadangan, tampilkan tombol link `wa.me` berisi pesan yang sudah jadi.

## Desain UI — JANGAN terlihat seperti AI template

Larangan keras:
- Tidak ada gradien ungu/biru, glassmorphism, blur latar, glow, atau neon
- Tidak ada emoji sebagai ikon, tidak ada ✨ 🚀 💈 dan sejenisnya
- Tidak ada hero besar dengan judul gradien di tengah dan tagline basa-basi
- Tidak semua elemen jadi kartu bersudut bulat besar dengan bayangan tebal
- Tidak ada kalimat khas AI: "Seamless", "Elevate your style", "Tingkatkan pengalaman Anda", "Selamat datang di masa depan"

Arah visual: **barbershop lama ketemu struk/tiket cetak** — tegas, rapi, terasa dibuat orang.
- **Font**: judul pakai `Archivo` (weight 700–800, sedikit rapat), teks pakai `Archivo` 400–500, angka/no. transaksi/harga pakai `IBM Plex Mono`
- **Warna light mode**: latar kertas hangat `#F3EFE7`, permukaan `#FBF9F4`, teks tinta `#1B1A17`, teks sekunder `#6B665C`, garis `#D9D2C3`, aksen merah barber `#B3261E`, hijau lunas `#2F6B3A`, kuning belum `#A36A00`
- **Warna dark mode**: latar `#141311`, permukaan `#1D1B18`, teks `#ECE6DA`, teks sekunder `#9A9385`, garis `#34302A`, aksen `#E0533F`, hijau `#6FB07A`, kuning `#D9A441`
- Sudut kecil (radius 4–6px), garis 1px untuk memisahkan bagian, bayangan hampir tidak ada
- Satu elemen khas saja: strip garis diagonal merah-putih tipis (motif tiang barber) di header atau tepi atas halaman. Jangan diulang di mana-mana.
- Kartu riwayat pelanggan dibuat mirip potongan tiket: no. transaksi pakai font mono, garis putus-putus pemisah, status dalam label kotak kecil
- Tabel admin padat dan mudah dipindai (baris zebra halus, angka rata kanan, header sticky)
- **Theme toggle**: default ikut `prefers-color-scheme`, bisa diganti manual, pilihan disimpan di `localStorage` (bungkus try/catch). Pakai CSS variables, tanpa kedip saat halaman dimuat.
- Mobile-first: halaman pelanggan nyaman dipakai satu tangan di HP, tombol utama minimal 44px
- Ikon: SVG inline sederhana dengan garis (stroke), dibuat sendiri, sedikit saja
- State lengkap: loading (skeleton sederhana), kosong, error, sukses (toast kecil di bawah)

**Copywriting**: bahasa Indonesia santai dan sopan, seperti tukang cukur langganan yang ngobrol. Contoh nada:
- "Masukin nomor WA kamu dulu ya"
- "Nomor ini belum pernah order. Yuk, langsung pilih jadwal cukurnya."
- "Pesanan masuk. Nanti kami kabari lewat WA."
- "Belum lunas" / "Sudah lunas" / "Sudah dicukur" / "Nunggu giliran"

## README.md (wajib detail, langkah demi langkah)

README berbahasa Indonesia dan memuat:

1. Gambaran singkat aplikasi + daftar fitur
2. Struktur folder dan fungsi tiap file
3. **Instalasi cara manual (tanpa coding, bisa dari browser)**:
   1. Buat Google Spreadsheet baru, beri nama
   2. Menu **Ekstensi → Apps Script**
   3. Buat file `.gs` dan `.html` satu per satu sesuai nama di folder `src/`, salin isinya (jelaskan cara membuat file HTML di editor: klik `+` → HTML, nama tanpa ekstensi)
   4. Buka **Project Settings** → centang "Show appsscript.json", lalu salin isi `appsscript.json`
   5. Pilih fungsi `setup` → **Run** → setujui izin (jelaskan layar "Google hasn't verified this app" → Advanced → Go to project)
   6. Jalankan `setAdminPassword('passwordkamu')` sekali, lalu hapus password dari kode
   7. **Project Settings → Script Properties**: isi `WA_PROVIDER` (fonnte) dan `WA_TOKEN`
   8. **Deploy → New deployment → Web app**: Execute as **Me**, Who has access **Anyone**
   9. Salin URL `/exec` untuk pelanggan dan `/exec?page=admin` untuk admin
   10. Cara update kode: **Deploy → Manage deployments → Edit → Version: New version** (URL tetap sama)
4. **Instalasi pakai clasp** (untuk yang terbiasa terminal): `npm i -g @google/clasp`, `clasp login`, `clasp create --type sheets --rootDir src`, `clasp push`, `clasp deploy`
5. Cara daftar dan ambil token **Fonnte** (sambungkan nomor WA lewat scan QR di dashboard Fonnte, salin token), plus catatan: pakai nomor khusus usaha, bukan nomor pribadi
6. Cara upload project ke **GitHub**: buat repo baru → `git init`, `git add .`, `git commit`, `git remote add origin`, `git push`. Ingatkan untuk tidak meng-commit `.clasp.json` yang berisi scriptId (sudah ada di `.gitignore`)
7. Batasan GAS yang perlu diketahui (kuota harian UrlFetch dan email, batas waktu eksekusi 6 menit, ukuran upload) dan tips mengatasinya
8. Troubleshooting: halaman putih/error izin, foto tidak tampil, WA tidak terkirim, data tidak muncul setelah update (lupa bikin versi deployment baru)
9. Checklist uji coba setelah instalasi

## Kualitas kode

- Komentar singkat dalam bahasa Indonesia di bagian penting saja
- Semua fungsi server yang dipanggil client membalas format konsisten: `{ ok: true, data }` atau `{ ok: false, error: 'pesan yang bisa dibaca orang' }`
- Escape semua teks yang dirender ke HTML (cegah XSS dari input nama/catatan)
- Format Rupiah `Rp25.000`, tanggal format Indonesia (`Sab, 13 Des 2025`), zona waktu `Asia/Jakarta` di `appsscript.json`
- Baca sheet sekali per request (`getDataRange().getValues()`), jangan baca per sel di dalam loop
- `setup()` aman dijalankan berulang (tidak menimpa data yang sudah ada)
- Sertakan data contoh: 3 basecamp, 2 periode, 4 paket (misal Cukur Reguler, Cukur + Keramas, Cukur Anak, Cukur + Shaving)

## Urutan kerja

1. Tampilkan dulu struktur folder dan skema sheet final
2. Tulis semua file backend (`.gs`)
3. Tulis semua file frontend (`.html`)
4. Tulis README lengkap
5. Terakhir, buat checklist uji manual: alur pelanggan baru, pelanggan lama, edit paket, set lunas, batal lunas, upload bukti, filter dashboard, saldo, audit, notif WA gagal/berhasil, ganti tema
