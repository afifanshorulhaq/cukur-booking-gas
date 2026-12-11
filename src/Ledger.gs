/**
 * Ledger.gs — saldo / buku kas.
 * Saldo dihitung berurutan: saldo_akhir baris baru = saldo_akhir baris terakhir +/- nominal.
 * Koreksi selalu dibuat sebagai entri baru, bukan menghapus entri lama.
 * Panggil ledgerAdd_ dari dalam withLock_.
 */

function ledgerCurrent_() {
  var sh = sheet_('Saldo');
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var col = SCHEMA.Saldo.indexOf('saldo_akhir') + 1;
  return Number(sh.getRange(last, col).getValue()) || 0;
}

function ledgerAdd_(e, oleh) {
  var tipe = e.tipe === 'KELUAR' ? 'KELUAR' : 'MASUK';
  var nominal = Math.round(Number(e.nominal));
  if (!(nominal > 0)) throw userError_('Nominal harus lebih dari 0.');
  var saldo = ledgerCurrent_();
  var akhir = tipe === 'MASUK' ? saldo + nominal : saldo - nominal;
  var row = {
    id: genId_('KAS'),
    tanggal: nowStr_(),
    tipe: tipe,
    kategori: String(e.kategori || (tipe === 'MASUK' ? 'Lain-lain' : 'Pengeluaran')).slice(0, 60),
    nominal: nominal,
    keterangan: String(e.keterangan || '').slice(0, 300),
    ref_trx_id: e.ref_trx_id || '',
    saldo_akhir: akhir,
    oleh: oleh || 'admin'
  };
  insert_('Saldo', row);
  return row;
}

function adminLedgerList_(f) {
  var all = readAll_('Saldo');
  var rows = all.filter(function (r) {
    var tgl = String(r.tanggal).slice(0, 10);
    if (f.dari && tgl < f.dari) return false;
    if (f.sampai && tgl > f.sampai) return false;
    if (f.tipe && r.tipe !== f.tipe) return false;
    if (f.kategori && r.kategori !== f.kategori) return false;
    return true;
  });
  var masuk = 0, keluar = 0, kategori = {};
  rows.forEach(function (r) { if (r.tipe === 'MASUK') masuk += r.nominal; else keluar += r.nominal; });
  all.forEach(function (r) { kategori[r.kategori] = 1; });
  return {
    saldo: all.length ? Number(all[all.length - 1].saldo_akhir) || 0 : 0,
    masuk: masuk,
    keluar: keluar,
    kategoriList: Object.keys(kategori).sort(),
    rows: rows.reverse().slice(0, 1000).map(clean_)
  };
}

function adminLedgerAdd_(p) {
  return withLock_(function () {
    var row = ledgerAdd_({ tipe: p.tipe, kategori: p.kategori, nominal: p.nominal, keterangan: p.keterangan }, 'admin');
    audit_('admin', 'KAS_' + row.tipe, 'Saldo', row.id, null, row);
    return clean_(row);
  });
}
