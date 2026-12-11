/**
 * Db.gs — lapisan akses Google Sheets.
 * Semua sheet dibaca sekali per request, lalu diolah di memori.
 */

var TZ = 'Asia/Jakarta';

var SCHEMA = {
  Basecamp: ['id', 'nama', 'alamat', 'catatan', 'aktif', 'dibuat_pada'],
  Periode: ['id', 'nama', 'tanggal_mulai', 'tanggal_selesai', 'hari_cukur', 'basecamp_ids', 'kuota', 'status', 'dibuat_pada'],
  Paket: ['id', 'nama', 'harga', 'deskripsi', 'durasi_menit', 'aktif', 'urutan'],
  Pelanggan: ['wa', 'nama', 'basecamp_terakhir', 'pertama_order', 'total_order'],
  Transaksi: ['id', 'tanggal_order', 'wa', 'nama', 'basecamp_id', 'periode_id', 'paket_id', 'paket_nama', 'harga',
    'status_bayar', 'tanggal_lunas', 'metode_bayar', 'nominal_bayar', 'status_cukur', 'bukti_cukur_file_id',
    'bukti_cukur_url', 'tanggal_cukur', 'catatan_admin', 'diubah_pada',
    'terakhir_diingatkan', 'jumlah_pengingat'], // kolom baru selalu di akhir
  Saldo: ['id', 'tanggal', 'tipe', 'kategori', 'nominal', 'keterangan', 'ref_trx_id', 'saldo_akhir', 'oleh'],
  AuditLog: ['waktu', 'aktor', 'aksi', 'entitas', 'entitas_id', 'data_sebelum', 'data_sesudah'],
  NotifLog: ['waktu', 'tujuan', 'template', 'status', 'respons'],
  Pengaturan: ['kunci', 'nilai']
};

// Kolom angka dan boolean. Selain ini dianggap teks.
var NUMERIC_FIELDS = { harga: 1, kuota: 1, durasi_menit: 1, urutan: 1, total_order: 1, nominal: 1, nominal_bayar: 1, saldo_akhir: 1, jumlah_pengingat: 1 };
var BOOL_FIELDS = { aktif: 1 };

var _ssCache = null;

function ss_() {
  if (_ssCache) return _ssCache;
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) {
    _ssCache = SpreadsheetApp.openById(id);
    return _ssCache;
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    _ssCache = active;
    return active;
  }
  throw new Error('Database belum disiapkan. Jalankan fungsi setup() dulu dari editor Apps Script.');
}

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Sheet "' + name + '" tidak ditemukan. Jalankan setup() lagi.');
  return sh;
}

function fromCell_(field, v) {
  if (v instanceof Date) {
    var hasTime = v.getHours() || v.getMinutes() || v.getSeconds();
    return Utilities.formatDate(v, TZ, hasTime ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  }
  if (NUMERIC_FIELDS[field]) return (v === '' || v === null || v === undefined) ? '' : Number(v);
  if (BOOL_FIELDS[field]) return v === true || String(v).toUpperCase() === 'TRUE';
  return (v === null || v === undefined) ? '' : String(v);
}

// Teks diberi awalan apostrof supaya Sheets tidak mengubah "0812..." jadi angka,
// "2025-12-13" jadi tanggal, atau "=..." jadi rumus.
function toCell_(field, v) {
  if (NUMERIC_FIELDS[field]) return (v === '' || v === null || v === undefined) ? '' : Number(v);
  if (BOOL_FIELDS[field]) return v === true || v === 'true' || v === 'TRUE';
  var s = (v === null || v === undefined) ? '' : String(v);
  return s ? "'" + s : '';
}

function readAll_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var headers = SCHEMA[name];
  var values = sh.getRange(2, 1, last - 1, headers.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (r.join('') === '') continue;
    var o = { _row: i + 2 };
    for (var j = 0; j < headers.length; j++) o[headers[j]] = fromCell_(headers[j], r[j]);
    out.push(o);
  }
  return out;
}

function rowFor_(name, obj) {
  return SCHEMA[name].map(function (h) { return toCell_(h, obj[h]); });
}

function insert_(name, obj) {
  var sh = sheet_(name);
  sh.appendRow(rowFor_(name, obj));
  obj._row = sh.getLastRow();
  return obj;
}

function update_(name, obj) {
  if (!obj._row) throw new Error('Baris data tidak diketahui.');
  var headers = SCHEMA[name];
  sheet_(name).getRange(obj._row, 1, 1, headers.length).setValues([rowFor_(name, obj)]);
  return obj;
}

function deleteRow_(name, obj) {
  sheet_(name).deleteRow(obj._row);
}

function findBy_(rows, key, value) {
  for (var i = 0; i < rows.length; i++) if (String(rows[i][key]) === String(value)) return rows[i];
  return null;
}

function indexBy_(rows, key) {
  var m = {};
  rows.forEach(function (r) { m[r[key]] = r; });
  return m;
}

function clean_(obj) {
  if (!obj) return obj;
  var o = {};
  Object.keys(obj).forEach(function (k) { if (k !== '_row') o[k] = obj[k]; });
  return o;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Server lagi sibuk. Coba lagi beberapa detik lagi.');
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function nowStr_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
}

function todayStr_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function genId_(prefix) {
  return prefix + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
}

// Nomor transaksi berurutan per hari: TRX-251211-0007
function genTrxId_(trxRows) {
  var d = Utilities.formatDate(new Date(), TZ, 'yyMMdd');
  var prefix = 'TRX-' + d + '-';
  var max = 0;
  trxRows.forEach(function (t) {
    if (String(t.id).indexOf(prefix) === 0) {
      var n = Number(String(t.id).slice(prefix.length)) || 0;
      if (n > max) max = n;
    }
  });
  return prefix + ('000' + (max + 1)).slice(-4);
}

/* ---------- Pengaturan (key-value) ---------- */

var DEFAULT_SETTINGS = {
  nama_usaha: 'The Punkas',
  info_bayar: 'Bayar tunai ke tukang cukur pas datang, atau transfer ke BCA 1234567890 a.n. Nama Usaha. Bukti transfernya kirim ke WA admin ya.',
  wa_admin: '',
  tpl_order_pelanggan: 'Halo {nama}, pesanan cukur kamu sudah masuk.\n\nNo. order: {no_trx}\nSpot cukur: {basecamp}\nJadwal: {periode}\nPaket: {paket} ({harga})\n\n{info_bayar}\n\nMakasih,\n{nama_usaha}',
  tpl_order_admin: 'Order baru {no_trx}\n{nama} - {wa}\n{basecamp} / {periode}\n{paket} {harga}',
  tpl_lunas: 'Halo {nama}, pembayaran order {no_trx} sebesar {nominal} sudah kami terima. Sampai ketemu di {basecamp} ya.\n\n{nama_usaha}',
  tpl_bukti: 'Halo {nama}, cukurnya sudah beres. Foto hasilnya bisa dilihat di sini:\n{link_bukti}\n\nMakasih sudah cukur bareng {nama_usaha}.',
  tpl_tagihan: 'Halo {nama}, mau ngingetin soal pembayaran order cukur kamu ya.\n\nNo. order: {no_trx}\nPaket: {paket} ({harga})\nSpot cukur: {basecamp}\nJadwal: {periode}\n\n{info_bayar}\n\nKalau sudah bayar, abaikan pesan ini dan kabari kami ya. Makasih!\n{nama_usaha}'
};

function getSettings_() {
  var rows = readAll_('Pengaturan');
  var s = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) { s[k] = DEFAULT_SETTINGS[k]; });
  rows.forEach(function (r) { if (r.kunci) s[r.kunci] = r.nilai; });
  return s;
}

function setSettings_(obj) {
  var rows = readAll_('Pengaturan');
  Object.keys(obj).forEach(function (k) {
    var r = findBy_(rows, 'kunci', k);
    if (r) {
      r.nilai = obj[k];
      update_('Pengaturan', r);
    } else {
      insert_('Pengaturan', { kunci: k, nilai: obj[k] });
    }
  });
}

/* ---------- Format ---------- */

var BULAN_ = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function rupiah_(n) {
  n = Math.round(Number(n) || 0);
  return 'Rp' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function tglPendek_(s) {
  if (!s) return '';
  var p = String(s).slice(0, 10).split('-');
  if (p.length < 3) return s;
  return Number(p[2]) + ' ' + BULAN_[Number(p[1]) - 1] + ' ' + p[0];
}

function periodeLabel_(p) {
  if (!p) return '-';
  var a = tglPendek_(p.tanggal_mulai), b = tglPendek_(p.tanggal_selesai);
  var rentang = (a === b || !b) ? a : a + ' - ' + b;
  return p.nama + (rentang ? ' (' + rentang + ')' : '');
}

function userError_(msg) {
  var e = new Error(msg);
  e.userFacing = true;
  return e;
}
