/**
 * Admin.gs — API halaman admin. Semua aksi (kecuali login) sudah dicek tokennya di Code.gs.
 */

function adminApi_() {
  return {
    login: adminLogin_,
    logout: adminLogout_,
    bootstrap: adminBootstrap_,
    dashboard: adminDashboard_,
    exportCsv: adminExportCsv_,

    trxDetail: adminTrxDetail_,
    trxEditPaket: adminTrxEditPaket_,
    trxSetLunas: adminTrxSetLunas_,
    trxBatalLunas: adminTrxBatalLunas_,
    trxUploadBukti: adminTrxUploadBukti_,
    trxCatatan: adminTrxCatatan_,
    trxBatal: adminTrxBatal_,
    trxRemind: adminTrxRemind_,

    runSetup: adminRunSetup_,

    basecampSave: function (p) { return saveMaster_('Basecamp', p); },
    basecampDelete: function (p) { return deleteMaster_('Basecamp', p.id, 'basecamp_id'); },
    periodeSave: function (p) { return saveMaster_('Periode', p); },
    periodeDelete: function (p) { return deleteMaster_('Periode', p.id, 'periode_id'); },
    paketSave: function (p) { return saveMaster_('Paket', p); },
    paketDelete: function (p) { return deleteMaster_('Paket', p.id, 'paket_id'); },

    ledgerList: adminLedgerList_,
    ledgerAdd: adminLedgerAdd_,
    auditList: adminAuditList_,

    waSettings: adminWaSettings_,
    waSave: adminWaSave_,
    waTest: adminWaTest_,

    settingsSave: adminSettingsSave_,
    changePassword: adminChangePassword_
  };
}

/* ---------- Data awal ---------- */

function masterLists_() {
  var trx = readAll_('Transaksi');
  var pakai = hitungOrderPerPeriode_(trx);
  return {
    basecamp: readAll_('Basecamp').map(clean_),
    periode: readAll_('Periode').map(function (p) {
      var o = clean_(p);
      o.basecamp_ids = splitIds_(p.basecamp_ids);
      o.jumlah_order = pakai[p.id] || 0;
      o.buka = periodeBuka_(p);
      return o;
    }),
    paket: readAll_('Paket').map(clean_).sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99); })
  };
}

function adminBootstrap_() {
  var s = getSettings_();
  var m = masterLists_();
  m.settings = { nama_usaha: s.nama_usaha, info_bayar: s.info_bayar };
  m.saldo = ledgerCurrent_();
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  m.url = url;
  return m;
}

/* ---------- Dashboard ---------- */

function filterTrx_(f) {
  var bcMap = indexBy_(readAll_('Basecamp'), 'id');
  var prMap = indexBy_(readAll_('Periode'), 'id');
  return readAll_('Transaksi').filter(function (t) {
    var tgl = String(t.tanggal_order).slice(0, 10);
    if (f.periode_id && t.periode_id !== f.periode_id) return false;
    if (f.basecamp_id && t.basecamp_id !== f.basecamp_id) return false;
    if (f.status_bayar && t.status_bayar !== f.status_bayar) return false;
    if (f.status_cukur && t.status_cukur !== f.status_cukur) return false;
    if (f.dari && tgl < f.dari) return false;
    if (f.sampai && tgl > f.sampai) return false;
    return true;
  }).map(function (t) {
    var o = clean_(t);
    o.basecamp_nama = bcMap[t.basecamp_id] ? bcMap[t.basecamp_id].nama : '-';
    o.periode_nama = prMap[t.periode_id] ? prMap[t.periode_id].nama : '-';
    return o;
  });
}

function adminDashboard_(f) {
  var rows = filterTrx_(f);
  var st = { total: 0, lunas: 0, belum: 0, batal: 0, pendapatan: 0, potensi: 0, sudah_cukur: 0, belum_cukur: 0 };
  var perBc = {}, perPk = {};
  rows.forEach(function (t) {
    if (t.status_bayar === 'BATAL') { st.batal++; return; }
    st.total++;
    var bayar = Number(t.nominal_bayar) || Number(t.harga) || 0;
    if (t.status_bayar === 'LUNAS') { st.lunas++; st.pendapatan += bayar; } else { st.belum++; st.potensi += Number(t.harga) || 0; }
    if (t.status_cukur === 'SUDAH') st.sudah_cukur++; else st.belum_cukur++;

    var b = perBc[t.basecamp_nama] || (perBc[t.basecamp_nama] = { nama: t.basecamp_nama, order: 0, lunas: 0, pendapatan: 0, sudah_cukur: 0 });
    b.order++;
    if (t.status_bayar === 'LUNAS') { b.lunas++; b.pendapatan += bayar; }
    if (t.status_cukur === 'SUDAH') b.sudah_cukur++;

    var k = perPk[t.paket_nama] || (perPk[t.paket_nama] = { nama: t.paket_nama, order: 0, lunas: 0, pendapatan: 0 });
    k.order++;
    if (t.status_bayar === 'LUNAS') { k.lunas++; k.pendapatan += bayar; }
  });
  var byOrder = function (a, b) { return b.order - a.order; };
  rows.sort(function (a, b) { return String(a.tanggal_order) < String(b.tanggal_order) ? 1 : -1; });
  return {
    stats: st,
    perBasecamp: Object.keys(perBc).map(function (k) { return perBc[k]; }).sort(byOrder),
    perPaket: Object.keys(perPk).map(function (k) { return perPk[k]; }).sort(byOrder),
    rows: rows
  };
}

function csvCell_(v) {
  var s = String(v === null || v === undefined ? '' : v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function adminExportCsv_(f) {
  var rows = filterTrx_(f);
  var cols = ['id', 'tanggal_order', 'nama', 'wa', 'basecamp_nama', 'periode_nama', 'paket_nama', 'harga',
    'status_bayar', 'metode_bayar', 'nominal_bayar', 'tanggal_lunas', 'status_cukur', 'tanggal_cukur', 'bukti_cukur_url', 'terakhir_diingatkan', 'jumlah_pengingat', 'catatan_admin'];
  var lines = [cols.join(',')];
  rows.forEach(function (r) { lines.push(cols.map(function (c) { return csvCell_(r[c]); }).join(',')); });
  var name = 'export-transaksi-' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmm') + '.csv';
  var file = exportFolder_().createFile(name, '﻿' + lines.join('\n'), MimeType.CSV);
  return { url: file.getUrl(), nama: name, jumlah: rows.length };
}

/* ---------- Transaksi ---------- */

function getTrx_(id) {
  var t = findBy_(readAll_('Transaksi'), 'id', id);
  if (!t) throw userError_('Transaksi ' + id + ' tidak ditemukan.');
  return t;
}

function trxOut_(t) {
  var o = clean_(t);
  var bc = findBy_(readAll_('Basecamp'), 'id', t.basecamp_id);
  var pr = findBy_(readAll_('Periode'), 'id', t.periode_id);
  o.basecamp_nama = bc ? bc.nama : '-';
  o.periode_nama = pr ? periodeLabel_(pr) : '-';
  return o;
}

function adminTrxDetail_(p) {
  var t = getTrx_(p.id);
  var out = { trx: trxOut_(t), audit: auditFor_(t.id), paket: readAll_('Paket').map(clean_) };
  if (t.status_bayar === 'BELUM') {
    out.tagihan = { pesan: pesanTagihan_(t), gateway: !!waConfig_().token };
  }
  return out;
}

/**
 * Ingatkan bayar satu transaksi.
 *   mode 'gateway' -> kirim otomatis lewat Fonnte/Wablas
 *   mode 'manual'  -> admin membuka wa.me sendiri; di sini hanya dicatat
 * pesan boleh diubah admin sebelum dikirim; kalau kosong pakai template.
 */
function adminTrxRemind_(p) {
  var t0 = getTrx_(p.id);
  if (t0.status_bayar !== 'BELUM') throw userError_('Pengingat hanya untuk order yang belum lunas.');
  var pesan = String(p.pesan || '').trim() || pesanTagihan_(t0);
  if (pesan.length > 3000) throw userError_('Pesannya kepanjangan. Maksimal 3000 karakter.');
  var mode = p.mode === 'gateway' ? 'gateway' : 'manual';

  var kirim = { ok: true, respons: 'Dibuka manual lewat wa.me' };
  if (mode === 'gateway') {
    kirim = sendWhatsApp(t0.wa, pesan);
    logNotif_(t0.wa, 'tpl_tagihan', kirim);
    if (!kirim.ok) {
      return { ok: false, respons: kirim.respons, link: waLink_(t0.wa, pesan), trx: trxOut_(t0) };
    }
  } else {
    logNotif_(t0.wa, 'tpl_tagihan (manual)', { ok: true, respons: 'Admin membuka wa.me' });
  }

  var t = withLock_(function () {
    var t = getTrx_(p.id);
    var before = clean_(t);
    t.terakhir_diingatkan = nowStr_();
    t.jumlah_pengingat = (Number(t.jumlah_pengingat) || 0) + 1;
    update_('Transaksi', t);
    audit_('admin', 'INGATKAN_BAYAR', 'Transaksi', t.id, before, t);
    return t;
  });
  return { ok: true, respons: kirim.respons, link: waLink_(t.wa, pesan), trx: trxOut_(t) };
}

/** Tombol "Jalankan setup" di menu Pengaturan. Aman diulang: data lama tidak ditimpa. */
function adminRunSetup_() {
  var laporan = setupInti_({ dataContoh: false, dariAdmin: true });
  audit_('admin', 'JALANKAN_SETUP', 'Sistem', '', null, laporan);
  return laporan;
}

function adminTrxEditPaket_(p) {
  return withLock_(function () {
    var t = getTrx_(p.id);
    if (t.status_bayar !== 'BELUM') throw userError_('Paket cuma bisa diganti selama belum lunas.');
    var pk = findBy_(readAll_('Paket'), 'id', p.paket_id);
    if (!pk) throw userError_('Paket tidak ditemukan.');
    if (pk.id === t.paket_id) return { trx: trxOut_(t) };
    var before = clean_(t);
    t.paket_id = pk.id;
    t.paket_nama = pk.nama;
    t.harga = Number(pk.harga) || 0;
    t.diubah_pada = nowStr_();
    update_('Transaksi', t);
    audit_('admin', 'EDIT_PAKET', 'Transaksi', t.id, before, t);
    return { trx: trxOut_(t) };
  });
}

function adminTrxSetLunas_(p) {
  var t = withLock_(function () {
    var t = getTrx_(p.id);
    if (t.status_bayar === 'LUNAS') throw userError_('Transaksi ini sudah lunas.');
    if (t.status_bayar === 'BATAL') throw userError_('Transaksi ini sudah dibatalkan.');
    var nominal = Math.round(Number(p.nominal));
    if (!(nominal > 0)) throw userError_('Nominal pembayaran belum diisi.');
    var metode = ['Tunai', 'Transfer', 'QRIS'].indexOf(p.metode) >= 0 ? p.metode : 'Tunai';
    var before = clean_(t);
    t.status_bayar = 'LUNAS';
    t.tanggal_lunas = nowStr_();
    t.metode_bayar = metode;
    t.nominal_bayar = nominal;
    t.diubah_pada = t.tanggal_lunas;
    update_('Transaksi', t);
    ledgerAdd_({
      tipe: 'MASUK', kategori: 'Pembayaran cukur', nominal: nominal,
      keterangan: t.nama + ' - ' + t.paket_nama + ' (' + metode + ')', ref_trx_id: t.id
    }, 'admin');
    audit_('admin', 'SET_LUNAS', 'Transaksi', t.id, before, t);
    return t;
  });
  var notif = notify_('lunas', t);
  return { trx: trxOut_(t), notif: notif };
}

function adminTrxBatalLunas_(p) {
  return withLock_(function () {
    var alasan = String(p.alasan || '').trim();
    if (alasan.length < 3) throw userError_('Alasan pembatalan wajib diisi.');
    var t = getTrx_(p.id);
    if (t.status_bayar !== 'LUNAS') throw userError_('Transaksi ini belum lunas.');
    var before = clean_(t);
    var nominal = Number(t.nominal_bayar) || Number(t.harga) || 0;
    if (nominal > 0) {
      ledgerAdd_({
        tipe: 'KELUAR', kategori: 'Koreksi pembayaran', nominal: nominal,
        keterangan: 'Batal lunas ' + t.id + ': ' + alasan, ref_trx_id: t.id
      }, 'admin');
    }
    t.status_bayar = 'BELUM';
    t.tanggal_lunas = '';
    t.metode_bayar = '';
    t.nominal_bayar = '';
    t.catatan_admin = tambahCatatan_(t.catatan_admin, 'Batal lunas: ' + alasan);
    t.diubah_pada = nowStr_();
    update_('Transaksi', t);
    audit_('admin', 'BATAL_LUNAS', 'Transaksi', t.id, before, t);
    return { trx: trxOut_(t) };
  });
}

function adminTrxBatal_(p) {
  return withLock_(function () {
    var alasan = String(p.alasan || '').trim();
    if (alasan.length < 3) throw userError_('Alasan pembatalan wajib diisi.');
    var t = getTrx_(p.id);
    if (t.status_bayar === 'LUNAS') throw userError_('Batalkan status lunasnya dulu sebelum membatalkan order.');
    if (t.status_bayar === 'BATAL') throw userError_('Order ini sudah dibatalkan.');
    var before = clean_(t);
    t.status_bayar = 'BATAL';
    t.catatan_admin = tambahCatatan_(t.catatan_admin, 'Order dibatalkan: ' + alasan);
    t.diubah_pada = nowStr_();
    update_('Transaksi', t);
    audit_('admin', 'BATAL_ORDER', 'Transaksi', t.id, before, t);
    return { trx: trxOut_(t) };
  });
}

function tambahCatatan_(lama, baru) {
  var stamp = Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm');
  return (lama ? lama + '\n' : '') + '[' + stamp + '] ' + baru;
}

function adminTrxCatatan_(p) {
  return withLock_(function () {
    var t = getTrx_(p.id);
    var before = clean_(t);
    t.catatan_admin = String(p.catatan || '').slice(0, 2000);
    t.diubah_pada = nowStr_();
    update_('Transaksi', t);
    audit_('admin', 'UBAH_CATATAN', 'Transaksi', t.id, before, t);
    return { trx: trxOut_(t) };
  });
}

/* ---------- Upload bukti cukur ke Drive ---------- */

function rootFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) {}
  }
  var f = DriveApp.createFolder('Bukti Cukur - ' + (getSettings_().nama_usaha || 'Booking'));
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

function subFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function exportFolder_() {
  return subFolder_(rootFolder_(), 'Export');
}

function adminTrxUploadBukti_(p) {
  var m = String(p.dataUrl || '').match(/^data:(image\/(jpeg|png|webp));base64,(.+)$/);
  if (!m) throw userError_('File harus berupa foto (JPG/PNG).');
  var bytes = Utilities.base64Decode(m[3]);
  if (bytes.length > 8 * 1024 * 1024) throw userError_('Foto terlalu besar. Maksimal 8 MB.');

  var t0 = getTrx_(p.id);
  if (t0.status_bayar === 'BATAL') throw userError_('Order ini sudah dibatalkan.');
  var pr = findBy_(readAll_('Periode'), 'id', t0.periode_id);
  var folder = subFolder_(rootFolder_(), pr ? pr.nama : 'Tanpa Periode');
  var ext = m[2] === 'jpeg' ? 'jpg' : m[2];
  var blob = Utilities.newBlob(bytes, m[1], t0.id + '-' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss') + '.' + ext);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    console.warn('Tidak bisa set sharing publik: ' + e);
  }

  var hasil = withLock_(function () {
    var t = getTrx_(p.id);
    var before = clean_(t);
    var pertamaKali = !t.bukti_cukur_file_id;
    if (t.bukti_cukur_file_id) {
      try { DriveApp.getFileById(t.bukti_cukur_file_id).setTrashed(true); } catch (e) {}
    }
    t.bukti_cukur_file_id = file.getId();
    t.bukti_cukur_url = 'https://drive.google.com/file/d/' + file.getId() + '/view';
    t.status_cukur = 'SUDAH';
    if (!t.tanggal_cukur) t.tanggal_cukur = nowStr_();
    t.diubah_pada = nowStr_();
    update_('Transaksi', t);
    audit_('admin', pertamaKali ? 'UPLOAD_BUKTI' : 'GANTI_BUKTI', 'Transaksi', t.id, before, t);
    return { t: t, pertamaKali: pertamaKali };
  });
  var notif = hasil.pertamaKali ? notify_('bukti', hasil.t) : [];
  return { trx: trxOut_(hasil.t), notif: notif };
}

/* ---------- Master data: Basecamp, Periode, Paket ---------- */

function cleanMaster_(name, p) {
  var o = {};
  if (name === 'Basecamp') {
    o.nama = String(p.nama || '').trim();
    if (!o.nama) throw userError_('Nama basecamp wajib diisi.');
    o.alamat = String(p.alamat || '').trim();
    o.catatan = String(p.catatan || '').trim();
    o.aktif = p.aktif !== false;
  } else if (name === 'Periode') {
    o.nama = String(p.nama || '').trim();
    if (!o.nama) throw userError_('Nama periode wajib diisi.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal_mulai || '') || !/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal_selesai || '')) {
      throw userError_('Tanggal mulai dan selesai wajib diisi.');
    }
    if (p.tanggal_selesai < p.tanggal_mulai) throw userError_('Tanggal selesai tidak boleh sebelum tanggal mulai.');
    o.tanggal_mulai = p.tanggal_mulai;
    o.tanggal_selesai = p.tanggal_selesai;
    o.hari_cukur = String(p.hari_cukur || '').trim();
    o.basecamp_ids = (Array.isArray(p.basecamp_ids) ? p.basecamp_ids : splitIds_(p.basecamp_ids)).join(',');
    o.kuota = (p.kuota === '' || p.kuota === null || p.kuota === undefined) ? '' : Math.max(0, Math.round(Number(p.kuota)) || 0);
    o.status = p.status === 'TUTUP' ? 'TUTUP' : 'BUKA';
  } else if (name === 'Paket') {
    o.nama = String(p.nama || '').trim();
    if (!o.nama) throw userError_('Nama paket wajib diisi.');
    var h = Math.round(Number(p.harga));
    if (!(h >= 0) || p.harga === '' || p.harga === null) throw userError_('Harga paket wajib diisi.');
    o.harga = h;
    o.deskripsi = String(p.deskripsi || '').trim();
    o.durasi_menit = p.durasi_menit === '' ? '' : Math.max(0, Math.round(Number(p.durasi_menit)) || 0);
    o.aktif = p.aktif !== false;
    o.urutan = Math.round(Number(p.urutan)) || 99;
  }
  return o;
}

var PREFIX_ = { Basecamp: 'BC', Periode: 'PR', Paket: 'PK' };

function saveMaster_(name, p) {
  return withLock_(function () {
    var data = cleanMaster_(name, p);
    var rows = readAll_(name);
    if (p.id) {
      var r = findBy_(rows, 'id', p.id);
      if (!r) throw userError_('Data tidak ditemukan.');
      var before = clean_(r);
      Object.keys(data).forEach(function (k) { r[k] = data[k]; });
      update_(name, r);
      audit_('admin', 'UBAH_' + name.toUpperCase(), name, r.id, before, r);
    } else {
      data.id = genId_(PREFIX_[name]);
      if (name !== 'Paket') data.dibuat_pada = nowStr_();
      insert_(name, data);
      audit_('admin', 'TAMBAH_' + name.toUpperCase(), name, data.id, null, data);
    }
    return masterLists_();
  });
}

function deleteMaster_(name, id, trxField) {
  return withLock_(function () {
    var r = findBy_(readAll_(name), 'id', id);
    if (!r) throw userError_('Data tidak ditemukan.');
    var dipakai = readAll_('Transaksi').some(function (t) { return t[trxField] === id; });
    if (dipakai) throw userError_('Data ini sudah dipakai di transaksi, jadi tidak bisa dihapus. Nonaktifkan saja.');
    deleteRow_(name, r);
    audit_('admin', 'HAPUS_' + name.toUpperCase(), name, id, r, null);
    return masterLists_();
  });
}

/* ---------- Pengaturan umum ---------- */

function adminSettingsSave_(p) {
  var before = getSettings_();
  var nama = String(p.nama_usaha || '').trim();
  if (!nama) throw userError_('Nama usaha wajib diisi.');
  var upd = { nama_usaha: nama.slice(0, 60), info_bayar: String(p.info_bayar || '').slice(0, 1000) };
  setSettings_(upd);
  audit_('admin', 'UBAH_PENGATURAN', 'Pengaturan', 'umum',
    { nama_usaha: before.nama_usaha, info_bayar: before.info_bayar }, upd);
  return upd;
}
