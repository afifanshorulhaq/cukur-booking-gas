/**
 * Setup.gs — jalankan setup() SEKALI setelah semua file dipasang.
 * Aman dijalankan berulang: sheet yang sudah ada tidak ditimpa datanya.
 */

/** Jalankan dari editor Apps Script (pilih "setup" lalu Run). */
function setup() {
  return setupInti_({ dataContoh: true, dariAdmin: false });
}

/**
 * Isi setup yang sebenarnya. Dipakai juga oleh tombol "Jalankan setup" di halaman admin.
 * Mengembalikan laporan singkat apa saja yang dibuat atau diperbaiki.
 */
function setupInti_(opt) {
  opt = opt || {};
  var props = PropertiesService.getScriptProperties();
  var lap = {
    waktu: nowStr_(),
    sheet_baru: [],
    kolom_baru: [],
    pengaturan_baru: [],
    data_contoh: false,
    password_baru: false,
    spreadsheet_url: '',
    folder_url: ''
  };

  // 1. Spreadsheet database
  var ss = null;
  var savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    try { ss = SpreadsheetApp.openById(savedId); } catch (e) { ss = null; }
  }
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    ss = SpreadsheetApp.create('Database Booking Cukur');
    Logger.log('Spreadsheet baru dibuat: ' + ss.getUrl());
  }
  props.setProperty('SPREADSHEET_ID', ss.getId());
  _ssCache = ss;
  lap.spreadsheet_url = ss.getUrl();

  // 2. Sheet + header. Kolom yang belum ada ditambahkan di akhir; data lama tidak disentuh.
  Object.keys(SCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      lap.sheet_baru.push(name);
    }
    var headers = SCHEMA[name];
    if (sh.getMaxColumns() < headers.length) sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
    var lama = sh.getRange(1, 1, 1, headers.length).getValues()[0];
    if (lap.sheet_baru.indexOf(name) < 0) {
      headers.forEach(function (h, i) { if (String(lama[i]) !== h) lap.kolom_baru.push(name + '.' + h); });
    }
    sh.getRange(1, 1, 1, headers.length)
      .setValues([headers])
      .setFontWeight('bold')
      .setBackground('#2A2C25')
      .setFontColor('#ECEDE8');
    sh.setFrozenRows(1);
  });

  // Hapus sheet bawaan yang masih kosong
  ['Sheet1', 'Lembar1', 'Sheet 1'].forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });

  // 3. Pengaturan default (template WA baru ikut ditambahkan, yang lama tidak ditimpa)
  var ada = {};
  readAll_('Pengaturan').forEach(function (r) { ada[r.kunci] = 1; });
  var baru = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) { if (!ada[k]) baru[k] = DEFAULT_SETTINGS[k]; });
  if (Object.keys(baru).length) setSettings_(baru);
  lap.pengaturan_baru = Object.keys(baru);

  // 4. Data contoh, hanya saat instalasi pertama dari editor
  if (opt.dataContoh) lap.data_contoh = isiDataContoh_();

  // 5. Folder Drive untuk bukti cukur
  var folder = rootFolder_();
  lap.folder_url = folder.getUrl();

  // 6. Password admin awal
  var pwBaru = null;
  if (!props.getProperty('ADMIN_HASH')) {
    pwBaru = randomPassword_();
    setPassword_(pwBaru);
    lap.password_baru = true;
  }
  if (!props.getProperty('WA_PROVIDER')) props.setProperty('WA_PROVIDER', 'fonnte');

  if (!opt.dariAdmin) audit_('sistem', 'SETUP', 'Sistem', '', null, { spreadsheet: ss.getId(), folder: folder.getId() });

  Logger.log('==============================');
  Logger.log('SETUP SELESAI');
  Logger.log('Database : ' + ss.getUrl());
  Logger.log('Folder   : ' + folder.getUrl());
  if (lap.sheet_baru.length) Logger.log('Sheet baru  : ' + lap.sheet_baru.join(', '));
  if (lap.kolom_baru.length) Logger.log('Kolom baru  : ' + lap.kolom_baru.join(', '));
  if (pwBaru) {
    Logger.log('PASSWORD ADMIN: ' + pwBaru);
    Logger.log('Catat password ini. Bisa diganti nanti dari halaman admin > Pengaturan.');
  } else {
    Logger.log('Password admin sudah ada sebelumnya (tidak diubah). Lupa? Jalankan resetPasswordAdmin().');
  }
  Logger.log('Langkah berikutnya: Deploy > New deployment > Web app.');
  Logger.log('==============================');

  if (!opt.dariAdmin) {
    try {
      if (pwBaru) SpreadsheetApp.getUi().alert('Setup selesai.\n\nPassword admin: ' + pwBaru + '\n\nCatat baik-baik.');
    } catch (e) {}
  }
  return lap;
}

function tanggalPlus_(n) {
  var d = new Date();
  d.setDate(d.getDate() + n);
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}

function namaHari_(s) {
  var hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var p = s.split('-');
  return hari[new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).getDay()];
}

function isiDataContoh_() {
  var now = nowStr_();
  var diisi = false;
  if (readAll_('Basecamp').length === 0) {
    diisi = true;
    [
      { nama: 'Asrama Putra Blok C', alamat: 'Jl. Cibiru Hilir No. 12', catatan: 'Lapor satpam dulu sebelum masuk' },
      { nama: 'Kantor Dinas Kominfo', alamat: 'Jl. Tamansari No. 52', catatan: 'Ruang rapat lantai 2' },
      { nama: 'Pesantren Al-Ikhlas', alamat: 'Jl. Cijambe No. 7', catatan: '' }
    ].forEach(function (b) {
      b.id = genId_('BC');
      b.aktif = true;
      b.dibuat_pada = now;
      insert_('Basecamp', b);
    });
  }
  if (readAll_('Paket').length === 0) {
    diisi = true;
    [
      { nama: 'Cukur Reguler', harga: 25000, deskripsi: 'Cukur sesuai model, dirapikan pakai clipper dan gunting.', durasi_menit: 30, urutan: 1 },
      { nama: 'Cukur + Keramas', harga: 35000, deskripsi: 'Cukur reguler ditambah keramas dan pijat kepala singkat.', durasi_menit: 45, urutan: 2 },
      { nama: 'Cukur Anak', harga: 20000, deskripsi: 'Untuk usia di bawah 12 tahun.', durasi_menit: 25, urutan: 3 },
      { nama: 'Cukur + Shaving', harga: 40000, deskripsi: 'Cukur reguler plus rapikan kumis dan jenggot.', durasi_menit: 50, urutan: 4 }
    ].forEach(function (k) {
      k.id = genId_('PK');
      k.aktif = true;
      insert_('Paket', k);
    });
  }
  if (readAll_('Periode').length === 0) {
    diisi = true;
    var a1 = tanggalPlus_(2), a2 = tanggalPlus_(3), b1 = tanggalPlus_(9), b2 = tanggalPlus_(10);
    [
      { nama: 'Periode 1', tanggal_mulai: a1, tanggal_selesai: a2, hari_cukur: namaHari_(a1) + ' & ' + namaHari_(a2) + ', 08.00 - 15.00', kuota: 40 },
      { nama: 'Periode 2', tanggal_mulai: b1, tanggal_selesai: b2, hari_cukur: namaHari_(b1) + ' & ' + namaHari_(b2) + ', 08.00 - 15.00', kuota: '' }
    ].forEach(function (p) {
      p.id = genId_('PR');
      p.basecamp_ids = '';
      p.status = 'BUKA';
      p.dibuat_pada = now;
      insert_('Periode', p);
    });
  }
  return diisi;
}
