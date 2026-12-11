# Prompt pengembangan: The Punkas Booking Cukur (Google Apps Script)

File ini punya dua bagian:

1. **Prompt konteks proyek**: tempel di awal setiap sesi baru dengan AI coding agent (Claude Code, Cursor, dll).
2. **Template permintaan perubahan**: isi setiap kali minta fitur baru atau perbaikan.

Kenapa dipisah? Konteks proyek jarang berubah. Permintaan perubahan berubah tiap kali. Kalau dua-duanya dicampur dalam satu prompt panjang, AI sering menulis ulang hal yang sudah jadi atau melewatkan detail penting.

---

## 1. Prompt konteks proyek

```
Kamu melanjutkan project yang SUDAH JADI, bukan membuat dari nol.

REPO
- GitHub: https://github.com/afifanshorulhaq/cukur-booking-gas (branch main)
- GitLab (mirror): https://gitlab.com/afifanshor/cukur-booking-gas
- Mulai dengan clone/pull, baca README.md, lalu baca file di src/ yang relevan
  sebelum mengubah apa pun.

APA INI
Web app booking cukur keliling untuk "The Punkas Hairs Style Studio's".
Pelanggan booking lewat HP, tukang cukur datang ke Spot Cukur pada periode tertentu.

STACK (jangan diganti)
- Google Apps Script (V8), HtmlService, google.script.run
- Google Sheets sebagai database, Google Drive untuk foto bukti cukur
- HTML + CSS + vanilla JS. Tanpa framework, tanpa library CDN selain Google Fonts
- WhatsApp lewat gateway Fonnte/Wablas di WhatsApp.gs (fungsi sendWhatsApp)

STRUKTUR
src/Code.gs        doGet (?page=admin untuk admin), include(), apiCustomer(), apiAdmin()
src/Db.gs          SCHEMA semua sheet, readAll_/insert_/update_, withLock_, pengaturan default
src/Customer.gs    API pelanggan: init, cekWa, order
src/AdminApi.gs    API admin: dashboard, transaksi, master data, export
src/Auth.gs        login admin (hash + salt di Script Properties, sesi di CacheService)
src/Ledger.gs      saldo / buku kas
src/Audit.gs       audit trail (hanya tambah)
src/WhatsApp.gs    adapter WA, template, log
src/Setup.gs       setup(): bikin sheet, folder, data contoh, password awal
src/Index.html     halaman pelanggan     src/JsCustomer.html
src/Admin.html     halaman admin         src/JsAdmin.html
src/Styles.html    CSS + palet tema      src/JsCommon.html (gas(), esc(), toast, modal, format)
src/Logo.html      logo The Punkas sebagai data URI

ATURAN DATA
- Nama sheet & kolom ada di SCHEMA (Db.gs). Kolom baru SELALU ditambah di akhir,
  jangan menyisipkan atau mengubah urutan (data lama bisa bergeser).
- Teks ditulis dengan awalan apostrof lewat toCell_ supaya nomor WA dan tanggal
  tidak diubah Sheets. Pakai insert_/update_, jangan setValue langsung.
- Semua penulisan data di dalam withLock_.
- Setiap perubahan data oleh admin dicatat dengan audit_(aktor, aksi, entitas, id, sebelum, sesudah).
- Fungsi server untuk browser membalas { ok, data } / { ok:false, error } lewat run_().
  Pesan error untuk pengguna dibuat dengan userError_('...') dalam bahasa Indonesia santai.
- Harga selalu diambil dari server, jangan percaya angka dari browser.
- Di UI, istilah "basecamp" ditampilkan sebagai "Spot Cukur". Nama field di kode tetap basecamp_*.

TEMA (jangan diubah tanpa diminta)
- Palet dari logo: kertas #ECEDE8, sage #5E6453, tinta #2A2C25; versi gelap di
  :root[data-theme="dark"]. Pakai CSS variables yang sudah ada, jangan hardcode warna.
- Font: Zilla Slab (judul), Oswald (label kapital berjarak), Archivo (teks),
  IBM Plex Mono (angka, nomor order, harga).
- Ornamen hanya pita arsir .pole di atas halaman. Logo lewat class .logo.
- Dilarang: gradien ungu/biru, glassmorphism, glow, emoji sebagai ikon,
  kartu bersudut bulat besar dengan bayangan tebal, copy khas AI
  ("seamless", "tingkatkan pengalaman Anda").
- Copy: bahasa Indonesia lisan yang sopan, seperti tukang cukur langganan ngobrol.

CARA KERJA
- Ubah sesedikit mungkin file. Jangan format ulang file yang tidak kamu ubah
  (diff jadi susah dibaca).
- Jangan ganti nama fungsi, file, atau field yang sudah ada kecuali diminta.
- Setelah mengubah, jelaskan: file apa saja yang berubah, apa yang harus disalin
  ulang ke editor Apps Script, dan apakah perlu menjalankan setup() lagi.
- Update README.md kalau ada langkah instalasi, file, atau fitur yang berubah.
- Commit dengan pesan jelas dalam bahasa Indonesia, lalu push ke origin dan gitlab.
```

---

## 2. Template permintaan perubahan

Salin, isi bagian yang perlu, hapus yang tidak relevan.

```
TUGAS
[Satu kalimat: apa yang mau dicapai. Contoh: "Pelanggan bisa membatalkan order
sendiri selama belum lunas."]

SIAPA YANG PAKAI
[Pelanggan / admin / dua-duanya]

ALUR YANG DIHARAPKAN
1. [langkah 1 dari sisi pengguna]
2. [langkah 2]
3. [apa yang terlihat di layar setelahnya]

ATURAN BISNIS
- [batasan, misal: "hanya bisa dibatalkan maksimal H-1 sebelum tanggal mulai periode"]
- [apa yang terjadi ke saldo / audit / notifikasi WA]

YANG TIDAK BOLEH BERUBAH
- [misal: "jangan ubah tampilan riwayat order", "jangan tambah sheet baru"]

SELESAI KALAU
- [ ] [kriteria yang bisa dicek, misal: "tombol Batalkan muncul hanya di order BELUM lunas"]
- [ ] [kriteria 2]
- [ ] tercatat di audit trail
- [ ] tetap rapi di mode terang & gelap, di HP 390px dan desktop
```

---

## Tips supaya hasilnya maksimal

1. **Satu tugas per sesi.** "Tambah fitur diskon" lebih baik daripada "tambah diskon, ganti warna, dan perbaiki notifikasi". Kalau dicampur, perubahannya susah dicek dan susah dibatalkan.
2. **Sebut contoh nyata.** "Paket Cukur + Keramas Rp35.000 diskon 10% jadi Rp31.500" jauh lebih jelas daripada "bisa diskon".
3. **Tulis kriteria selesai.** AI cenderung berhenti di "kodenya jadi". Kriteria yang bisa dicek memaksanya menguji alur sampai ujung.
4. **Lampirkan screenshot** kalau soal tampilan. Lingkari bagian yang mau diubah.
5. **Minta rencana dulu untuk perubahan besar.** Tambahkan: "Jelaskan rencana dan file yang akan diubah, tunggu persetujuan saya sebelum menulis kode." Cocok untuk fitur yang menyentuh database (kolom/sheet baru).
6. **Sebut versi yang sedang jalan.** Kalau ada bug di web yang sudah live, tulis langkah untuk memunculkan bug, apa yang terjadi, dan apa yang seharusnya terjadi. Tempel juga pesan error dari menu **Executions** di Apps Script.
7. **Jangan minta "buat ulang dari awal".** Project ini sudah teruji. Minta perubahan spesifik saja supaya fitur lama tidak rusak.
