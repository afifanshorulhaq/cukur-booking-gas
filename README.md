# The Punkas: Booking Cukur Online (Google Apps Script)

Web app booking cukur rambut keliling untuk **The Punkas Hairs Style Studio's**. Tukang cukur datang ke beberapa **Spot Cukur** pada **periode** tertentu. Pelanggan booking lewat HP, admin mengelola semuanya dari satu dashboard.

Semuanya jalan di akun Google kamu sendiri. Tidak butuh server, hosting, atau database berbayar:

- **Google Apps Script**: backend dan halaman web
- **Google Sheets**: database
- **Google Drive**: tempat simpan foto bukti cukur
- **Fonnte / Wablas**: kirim notifikasi WhatsApp (opsional)

| Layar pembuka | Layar pertama | Form order | Riwayat (gelap) |
|---|---|---|---|
| ![Splash](docs/screenshots/pelanggan-splash-gelap.png) | ![Awal](docs/screenshots/pelanggan-awal.png) | ![Form](docs/screenshots/pelanggan-form.png) | ![Riwayat](docs/screenshots/pelanggan-riwayat-gelap.png) |

![Login admin](docs/screenshots/admin-login.png)

![Dashboard admin](docs/screenshots/admin-dashboard.png)

![Detail transaksi (gelap)](docs/screenshots/admin-detail-gelap.png)

> Di screenshot ini font cadangan yang tampil. Setelah di-deploy, halaman memakai font Zilla Slab, Oswald, Archivo, dan IBM Plex Mono dari Google Fonts.

---

## Fitur

### Halaman pelanggan (`/exec`)

- Pelanggan cukup mengetik **nomor WA** di awal.
  - **Nomor yang sudah pernah order**: muncul sapaan, tombol order baru, dan **riwayat order**.
  - **Nomor baru**: langsung ke form order. Bagian riwayat tidak ditampilkan sama sekali.
- Form order: nama, basecamp (sesuai daftar dari admin), jadwal/periode (hanya yang buka dan berlaku di basecamp itu), dan paket cukur.
- Kuota per periode. Kalau penuh, pilihan otomatis terkunci.
- Riwayat order berbentuk tiket, lengkap dengan status **lunas/belum** dan **sudah/belum dicukur**. Ada tombol **lihat bukti cukur** kalau admin sudah upload foto.
- Filter riwayat: semua, belum lunas, nunggu giliran, sudah dicukur.

### Halaman admin (`/exec?page=admin`)

| Menu | Isi |
|---|---|
| Dashboard | Filter periode, basecamp, status bayar, status cukur, rentang tanggal order. Angka ringkas, rekap per basecamp & per paket, tabel transaksi (cari + urutkan), export CSV ke Drive |
| Detail transaksi | Ganti paket (hanya sebelum lunas), set lunas (metode + nominal), batalkan lunas (wajib alasan), **ingatkan bayar lewat WA**, upload/ganti foto bukti cukur, catatan admin, batalkan order, riwayat perubahan |
| Basecamp / spot | Tambah, ubah, aktif/nonaktif, hapus (kalau belum dipakai transaksi) |
| Periode & hari cukur | Tanggal mulai–selesai, hari & jam cukur, basecamp yang dilayani, kuota, buka/tutup |
| Paket cukur | Nama, harga, deskripsi, durasi, urutan tampil, aktif/nonaktif |
| Saldo | Buku kas otomatis (masuk saat set lunas, koreksi saat batal lunas) + catat pemasukan/pengeluaran manual |
| Audit trail | Semua aksi tercatat: siapa, kapan, apa, data sebelum → sesudah. Tidak bisa diedit atau dihapus dari aplikasi |
| Notifikasi WA | Token gateway, nomor WA admin, 5 template pesan yang bisa diedit (termasuk template penagihan), kirim tes, riwayat pengiriman |
| Pengaturan | Nama usaha, info cara bayar, link aplikasi, ganti password admin, tombol **Jalankan setup** untuk merawat database |

### Ingatkan bayar

Di detail transaksi yang **belum lunas** ada bagian **Ingatkan bayar**:

- **Tagih lewat WhatsApp**: membuka WhatsApp di HP/laptop admin dengan pesan tagihan yang sudah terisi. Tinggal tekan kirim. Bisa dipakai tanpa token gateway.
- **Kirim otomatis**: mengirim pesan yang sama lewat Fonnte/Wablas. Aktif kalau token WA sudah diisi.
- **Lihat / ubah pesan**: isi pesan bisa disesuaikan dulu untuk satu pelanggan sebelum dikirim.

Isi awal pesan diambil dari template **Pengingat bayar** di menu Notifikasi WA. Setiap pengingat dicatat (berapa kali dan kapan terakhir), muncul di tabel dashboard sebagai "2x diingatkan", dan tercatat di audit trail.

Notifikasi WA otomatis terkirim saat **order baru** (ke pelanggan dan admin), **set lunas**, dan **upload bukti cukur**. Kalau WA gagal terkirim, transaksi tetap jalan, dan admin dapat tombol `wa.me` untuk kirim manual.

Tampilan punya **mode terang dan gelap**. Awalnya ikut setelan HP, lalu bisa diganti lewat tombol di pojok kanan atas.

---

## Tema & logo The Punkas

- **Warna** diambil dari logo: kertas pucat `#ECEDE8`, hijau sage gravir `#5E6453`, tinta zaitun gelap `#2A2C25`. Mode gelap memakai versi gelap dari palet yang sama. Semua warna ada di bagian `:root` file `Styles.html`.
- **Ornamen**: pita arsir tipis di atas halaman, meniru pola arsir gravir pada logo.
- **Font**: Zilla Slab untuk judul, Oswald untuk label huruf kapital berjarak (seperti tulisan *HAIRS STYLE STUDIO'S*), Archivo untuk teks, IBM Plex Mono untuk angka.
- **Logo tampil di**:
  - layar pembuka saat web pertama kali dibuka (lebih lama di kunjungan pertama, singkat saat dimuat ulang)
  - layar pertama pelanggan (input nomor WA)
  - header kecil di halaman berikutnya
  - halaman login dan sidebar admin

### Mengganti logo

Logo disimpan di `src/Logo.html` sebagai teks *data URI* (`data:image/png;base64,...`), karena Apps Script tidak bisa menyajikan file gambar biasa.

1. Siapkan logo PNG persegi, latar transparan di luar lingkaran, ukuran sekitar 400×400 px (usahakan di bawah 60 KB).
2. Ubah ke Base64, misalnya lewat [base64.guru/converter/encode/image](https://base64.guru/converter/encode/image) dengan format output **Data URI**.
3. Ganti seluruh isi `Logo.html` dengan hasilnya (satu baris, diawali `data:image/png;base64,`).
4. Simpan, lalu buat versi deployment baru.

---

## Struktur folder

```
cukur-booking-gas/
├── README.md
├── LICENSE
├── .gitignore
├── .clasp.json.example
├── docs/
│   ├── PROMPT.md          → prompt asli yang dipakai untuk membangun project ini
│   └── screenshots/
└── src/                   → semua file ini yang disalin ke Apps Script
    ├── appsscript.json    → pengaturan project (zona waktu, izin, web app)
    ├── Code.gs            → doGet, routing halaman, pintu API
    ├── Setup.gs           → setup(): bikin sheet, folder Drive, data contoh, password awal
    ├── Auth.gs            → login admin, sesi, reset & ganti password
    ├── Db.gs              → baca/tulis Google Sheets, pengaturan, format
    ├── Customer.gs        → API halaman pelanggan
    ├── AdminApi.gs        → API halaman admin (dashboard, transaksi, master data)
    ├── Ledger.gs          → saldo / buku kas
    ├── Audit.gs           → audit trail
    ├── WhatsApp.gs        → kirim WA (Fonnte/Wablas), template, log
    ├── Index.html         → halaman pelanggan
    ├── Admin.html         → halaman admin
    ├── Styles.html        → CSS (terang + gelap, palet The Punkas)
    ├── Logo.html          → logo The Punkas dalam bentuk data URI
    ├── JsCommon.html      → JavaScript bersama
    ├── JsCustomer.html    → JavaScript halaman pelanggan
    └── JsAdmin.html       → JavaScript halaman admin
```

### Sheet yang dibuat otomatis

`Basecamp`, `Periode`, `Paket`, `Pelanggan`, `Transaksi`, `Saldo`, `AuditLog`, `NotifLog`, `Pengaturan`.

Jangan ubah urutan kolom di baris pertama. Isi data boleh dilihat langsung di Sheets, tapi sebaiknya ubah data lewat halaman admin supaya tercatat di audit trail.

---

## Instalasi cara 1: manual lewat browser (tanpa coding)

Bisa dilakukan dari laptop. Dari iPad juga bisa: buka Safari, aktifkan **Request Desktop Website**.

### 1. Buat spreadsheet

1. Buka [sheets.new](https://sheets.new) untuk membuat Google Spreadsheet baru.
2. Beri nama, misalnya **Database Booking Cukur**.

### 2. Buka editor Apps Script

1. Di spreadsheet, klik menu **Ekstensi → Apps Script**.
2. Editor Apps Script terbuka di tab baru. Ganti nama project (kiri atas), misalnya **Booking Cukur**.

### 3. Salin file `.gs`

Sudah ada file `Code.gs` bawaan. Hapus isinya, lalu tempel isi `src/Code.gs` dari repo ini.

Untuk file `.gs` lainnya:

1. Klik tombol **+** di samping tulisan **Files** → pilih **Script**.
2. Ketik namanya **tanpa** `.gs`, misalnya `Setup`.
3. Tempel isinya dari folder `src/`.

Ulangi untuk: `Setup`, `Auth`, `Db`, `Customer`, `AdminApi`, `Ledger`, `Audit`, `WhatsApp`.

> Tips menyalin dari GitHub: buka file-nya, klik tombol **Raw**, pilih semua (Ctrl/Cmd + A), salin, lalu tempel di editor. Bisa juga pakai ikon **Copy raw file** di kanan atas tampilan file.

### 4. Salin file `.html`

1. Klik **+** → pilih **HTML**.
2. Ketik namanya **tanpa** `.html`, misalnya `Index`. Nama harus persis sama, termasuk huruf besar-kecil.
3. Hapus isi bawaan, tempel isinya dari folder `src/`.

Ulangi untuk: `Index`, `Admin`, `Styles`, `Logo`, `JsCommon`, `JsCustomer`, `JsAdmin`.

Setelah selesai, harus ada **9 file .gs** dan **7 file .html**.

### 5. Salin `appsscript.json`

1. Klik ikon roda gigi **Project Settings** di menu kiri.
2. Centang **Show "appsscript.json" manifest file in editor**.
3. Kembali ke **Editor**, buka `appsscript.json`, ganti isinya dengan `src/appsscript.json`.
4. Klik ikon simpan (atau Ctrl/Cmd + S).

### 6. Jalankan `setup`

1. Buka file `Setup.gs`.
2. Di toolbar atas, pilih fungsi **setup** dari dropdown, lalu klik **Run**.
3. Google akan meminta izin:
   - Klik **Review permissions** → pilih akun Google kamu.
   - Muncul layar **"Google hasn't verified this app"**. Ini normal karena script buatan sendiri. Klik **Advanced** → **Go to Booking Cukur (unsafe)**.
   - Klik **Allow**.
4. Tunggu sampai **Execution log** menampilkan `SETUP SELESAI`.
5. **Catat password admin** yang muncul di log (`PASSWORD ADMIN: xxxxx-xxxxx`). Password ini bisa diganti nanti dari halaman admin.

`setup` membuat semua sheet, folder Drive **Bukti Cukur**, dan data contoh (3 basecamp, 2 periode, 4 paket). Fungsi ini aman dijalankan ulang dan tidak akan menimpa data yang sudah ada.

### 7. Deploy sebagai Web app

1. Klik **Deploy → New deployment**.
2. Klik ikon roda gigi di samping **Select type** → pilih **Web app**.
3. Isi:
   - **Description**: `versi 1`
   - **Execute as**: **Me** (akun kamu)
   - **Who has access**: **Anyone**
4. Klik **Deploy**, lalu salin **Web app URL** yang berakhiran `/exec`.

Link yang dipakai:

| Untuk | Link |
|---|---|
| Pelanggan | `https://script.google.com/macros/s/XXXX/exec` |
| Admin | `https://script.google.com/macros/s/XXXX/exec?page=admin` |

Buka link admin, masuk pakai password dari langkah 6, lalu ganti data contoh dengan data asli (basecamp, periode, paket, info cara bayar).

### 8. Update kode di kemudian hari

Setiap kali kode diubah, perubahan **belum** tampil di link `/exec` sampai deployment diperbarui:

1. **Deploy → Manage deployments**.
2. Klik ikon pensil (Edit) pada deployment yang aktif.
3. Di **Version**, pilih **New version** → **Deploy**.

URL-nya tetap sama.

4. Buka halaman admin → **Pengaturan** → **Jalankan setup**. Langkah ini menambahkan kolom, sheet, atau template WA baru yang dibutuhkan versi kode terbaru. Data yang sudah ada tidak diubah.

---

## Instalasi cara 2: pakai clasp (lewat terminal)

Untuk yang terbiasa pakai terminal dan Node.js.

```bash
# 1. Install clasp dan login
npm install -g @google/clasp
clasp login

# 2. Aktifkan Apps Script API (sekali saja):
#    https://script.google.com/home/usersettings → Google Apps Script API: ON

# 3. Clone repo ini dan masuk ke folder project
git clone https://github.com/afifanshorulhaq/cukur-booking-gas.git
cd cukur-booking-gas

# 4. Buat project baru yang menempel ke spreadsheet baru
clasp create --type sheets --title "Booking Cukur" --rootDir src

# 5. Kirim semua file
clasp push

# 6. Buka editor untuk menjalankan setup() dan memberi izin
clasp open
```

Setelah `setup` dijalankan dari editor, deploy:

```bash
clasp deploy --description "versi 1"
```

Lalu buka **Deploy → Manage deployments** di editor untuk memastikan aksesnya **Anyone**. Untuk update berikutnya: `clasp push` lalu `clasp deploy -i <deploymentId>` supaya URL tetap sama.

`clasp create` membuat file `.clasp.json` berisi `scriptId`. File ini sudah masuk `.gitignore`, jadi jangan di-commit. Contohnya ada di `.clasp.json.example`.

---

## Menyambungkan notifikasi WhatsApp (Fonnte)

Notifikasi WA itu opsional. Tanpa token, aplikasi tetap jalan normal, dan admin mendapat tombol `wa.me` untuk kirim pesan manual.

1. Daftar di [fonnte.com](https://fonnte.com) dan login.
2. Masuk menu **Device** → **Add device**. Isi nama dan nomor WA yang akan dipakai untuk mengirim.
3. Klik **Connect**, lalu scan QR pakai WhatsApp di HP (**Perangkat tertaut → Tautkan perangkat**).
4. Setelah tersambung, salin **Token** dari daftar device.
5. Di halaman admin, buka **Notifikasi WA**:
   - Provider: **Fonnte**
   - Token API: tempel token
   - Nomor WA admin: nomor yang mau menerima kabar order baru
   - Klik **Simpan pengaturan WA**
6. Isi nomor kamu di **Kirim tes**, klik **Kirim**. Kalau pesan masuk, berarti sudah tersambung.

> Pakai nomor khusus usaha, jangan nomor pribadi. Gateway tidak resmi seperti ini punya risiko nomor diblokir WhatsApp kalau dipakai kirim pesan massal. Untuk notifikasi transaksi biasa, risikonya kecil.

**Pakai Wablas?** Pilih provider **Wablas**, isi token, dan isi **URL server Wablas** sesuai dashboard kamu (misalnya `https://tegal.wablas.com`).

**Mau ganti provider lain?** Ubah isi fungsi `sendWhatsApp(nomor, pesan)` di `WhatsApp.gs`. Fungsi lain tidak perlu diubah.

Variabel template yang bisa dipakai: `{nama}`, `{wa}`, `{no_trx}`, `{basecamp}`, `{periode}`, `{paket}`, `{harga}`, `{nominal}`, `{link_bukti}`, `{info_bayar}`, `{nama_usaha}`.

---

## Repo: GitHub + GitLab

Repo utama ada di dua tempat:

- GitHub: `https://github.com/afifanshorulhaq/cukur-booking-gas`
- GitLab: `https://gitlab.com/afifanshor/cukur-booking-gas`

Pasang keduanya sebagai remote supaya sekali kerja bisa push ke dua-duanya:

```bash
git clone https://github.com/afifanshorulhaq/cukur-booking-gas.git
cd cukur-booking-gas
git remote add gitlab https://gitlab.com/afifanshor/cukur-booking-gas.git

# setiap selesai mengubah kode
git add .
git commit -m "Jelaskan perubahannya"
git push origin main
git push gitlab main
```

Jangan commit `.clasp.json`, token WA, atau password. Token dan password disimpan di **Script Properties** Apps Script, bukan di kode, jadi aman.

---

## Batasan Google Apps Script yang perlu diketahui

| Hal | Batas (akun Gmail biasa) | Dampaknya |
|---|---|---|
| Panggilan `UrlFetch` (kirim WA) | sekitar 20.000/hari | Lebih dari cukup untuk usaha cukur |
| Waktu eksekusi per permintaan | 6 menit | Tiap aksi di aplikasi selesai dalam hitungan detik |
| Eksekusi bersamaan | sekitar 30 | Kalau ratusan orang order di detik yang sama, sebagian diminta coba lagi |
| Ukuran foto bukti | dibatasi 8 MB di aplikasi | Foto otomatis dikecilkan ke 1280 px sebelum upload, biasanya jadi 150–400 KB |
| Jumlah baris Sheets | 10 juta sel per file | Aman untuk puluhan ribu transaksi |

Kalau data sudah sangat banyak dan dashboard terasa lambat, pindahkan transaksi lama ke spreadsheet arsip.

Halaman web Apps Script selalu menampilkan tulisan kecil dari Google di bagian atas (*"This application was created by a Google Apps Script user"*). Ini bawaan Google dan tidak bisa dihilangkan.

### Soal keamanan

- Pelanggan cukup memakai nomor WA tanpa OTP, jadi siapa pun yang tahu sebuah nomor bisa melihat riwayat order nomor itu. Data yang ditampilkan dibuat seperlunya: tidak ada nomor orang lain, tidak ada data pembayaran detail. Ada juga batas percobaan per menit.
- Password admin disimpan sebagai hash SHA-256 + salt. Sesi login berlaku 6 jam.
- Setelah 8 kali salah password, login dikunci 15 menit.
- Semua harga diambil dari server, bukan dari browser, jadi tidak bisa dimanipulasi.

---

## Troubleshooting

**Halaman putih atau muncul "Aplikasi belum disiapkan"**
`setup` belum dijalankan, atau izinnya belum diberikan. Jalankan `setup` dari editor dan klik **Allow**.

**"Sorry, unable to open the file at this time"**
URL salah, atau deployment belum ada. Pakai URL dari **Deploy → Manage deployments**, yang berakhiran `/exec`.

**Perubahan kode tidak muncul**
Belum membuat versi deployment baru. Lihat [langkah 8](#8-update-kode-di-kemudian-hari). Untuk mencoba tanpa deploy, pakai link **Test deployments** (berakhiran `/dev`), yang hanya bisa dibuka oleh akun kamu.

**Foto bukti tidak tampil di halaman pelanggan**
Folder Drive mungkin tidak boleh dibagikan publik (sering terjadi di akun Google Workspace kantor/sekolah). Buka folder **Bukti Cukur** di Drive → Share → General access → **Anyone with the link**. Bisa juga minta admin Workspace mengizinkan berbagi ke luar organisasi.

**WA tidak terkirim**
Cek **Notifikasi WA → Riwayat pengiriman**. Kolom respons berisi pesan dari provider. Biasanya penyebabnya token salah, device di Fonnte terputus (scan ulang QR), atau kuota paket Fonnte habis.

**Lupa password admin**
Di editor Apps Script, pilih fungsi `resetPasswordAdmin` → **Run**. Password baru muncul di Execution log. Kalau membuka spreadsheet lewat browser, bisa juga lewat menu **Booking Cukur → Buat password admin baru**.

**"Who has access: Anyone" tidak ada pilihannya**
Akun Google Workspace kamu dibatasi admin organisasi. Pakai akun Gmail biasa, atau minta admin Workspace membuka izinnya.

---

## Checklist uji coba setelah instalasi

- [ ] Buka link pelanggan, ketik nomor WA baru → langsung muncul form order, tanpa riwayat
- [ ] Order sampai selesai → muncul nomor order dan info cara bayar
- [ ] Ketik nomor yang sama lagi → muncul sapaan dan riwayat order
- [ ] Masuk halaman admin → order tadi muncul di dashboard
- [ ] Ganti paket order itu → harga ikut berubah
- [ ] Set lunas → status berubah, saldo bertambah, coba ganti paket lagi (harus ditolak)
- [ ] Batalkan lunas dengan alasan → saldo terkoreksi lewat entri baru
- [ ] Upload foto bukti cukur → status jadi "sudah dicukur", foto bisa dilihat di riwayat pelanggan
- [ ] Coba filter dashboard per periode, basecamp, status, dan tanggal
- [ ] Tutup sebuah periode → periode hilang dari halaman pelanggan
- [ ] Isi kuota 1 di periode, order 2 kali → order kedua ditolak
- [ ] Catat pengeluaran manual di menu Saldo
- [ ] Buka Audit trail → semua aksi di atas tercatat, klik baris untuk lihat perubahan
- [ ] Isi token WA, kirim tes → pesan masuk
- [ ] Ganti tema terang/gelap di halaman pelanggan dan admin
- [ ] Buka order belum lunas → **Tagih lewat WhatsApp** → WhatsApp terbuka dengan pesan tagihan, dan hitungan pengingat bertambah
- [ ] Ubah template **Pengingat bayar** di menu Notifikasi WA → pesan di detail transaksi ikut berubah
- [ ] Klik **Jalankan setup** di menu Pengaturan → muncul laporan, data lama tetap utuh
- [ ] Ganti password admin dari menu Pengaturan

---

## Lisensi

MIT. Bebas dipakai dan dimodifikasi.
