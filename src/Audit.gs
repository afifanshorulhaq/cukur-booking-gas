/**
 * Audit.gs — catatan semua perubahan data.
 * Hanya bisa ditambah. Tidak ada fungsi edit atau hapus.
 */

function audit_(aktor, aksi, entitas, entitasId, sebelum, sesudah) {
  try {
    var cut = function (o) {
      if (o === null || o === undefined) return '';
      var s = JSON.stringify(clean_(o));
      return s.length > 40000 ? s.slice(0, 40000) + '...' : s;
    };
    insert_('AuditLog', {
      waktu: nowStr_(),
      aktor: aktor,
      aksi: aksi,
      entitas: entitas,
      entitas_id: entitasId || '',
      data_sebelum: cut(sebelum),
      data_sesudah: cut(sesudah)
    });
  } catch (e) {
    console.error('Gagal tulis audit: ' + e);
  }
}

function adminAuditList_(f) {
  var all = readAll_('AuditLog');
  var aksiList = {};
  all.forEach(function (r) { aksiList[r.aksi] = 1; });
  var rows = all.reverse();
  var q = String(f.q || '').toLowerCase();
  rows = rows.filter(function (r) {
    var tgl = String(r.waktu).slice(0, 10);
    if (f.aksi && r.aksi !== f.aksi) return false;
    if (f.entitas && r.entitas !== f.entitas) return false;
    if (f.dari && tgl < f.dari) return false;
    if (f.sampai && tgl > f.sampai) return false;
    if (q && (r.entitas_id + ' ' + r.aksi + ' ' + r.data_sesudah).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  return { rows: rows.slice(0, 500).map(clean_), total: rows.length, aksiList: Object.keys(aksiList).sort() };
}

function auditFor_(entitasId) {
  return readAll_('AuditLog')
    .filter(function (r) { return r.entitas_id === entitasId; })
    .reverse()
    .map(clean_);
}
