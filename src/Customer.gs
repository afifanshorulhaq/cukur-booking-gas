/**
 * Customer.gs — API halaman pelanggan.
 * Pelanggan tidak login. Cukup nomor WA, jadi data yang dikirim ke browser dibuat seperlunya.
 */

function customerApi_() {
  return {
    init: custInit_,
    cekWa: custCekWa_,
    order: custOrder_
  };
}

function normalizeWa_(raw) {
  var s = String(raw || '').replace(/\D/g, '');
  if (s.indexOf('0') === 0) s = '62' + s.slice(1);
  else if (s.indexOf('8') === 0) s = '62' + s;
  if (!/^62\d{8,13}$/.test(s)) throw userError_('Nomor WA-nya kayaknya belum pas. Contoh: 0812 3456 7890');
  return s;
}

function rateLimit_(key, max, seconds, msg) {
  var c = CacheService.getScriptCache();
  var n = Number(c.get(key) || 0);
  if (n >= max) throw userError_(msg);
  c.put(key, String(n + 1), seconds);
}

/** Periode dianggap buka kalau status BUKA dan belum lewat tanggal selesai. */
function periodeBuka_(p) {
  if (p.status !== 'BUKA') return false;
  if (p.tanggal_selesai && String(p.tanggal_selesai).slice(0, 10) < todayStr_()) return false;
  return true;
}

function hitungOrderPerPeriode_(trxRows) {
  var m = {};
  trxRows.forEach(function (t) {
    if (t.status_bayar === 'BATAL') return;
    m[t.periode_id] = (m[t.periode_id] || 0) + 1;
  });
  return m;
}

function splitIds_(s) {
  return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(String);
}

function publicCatalog_(trxRows) {
  var terpakai = hitungOrderPerPeriode_(trxRows || readAll_('Transaksi'));
  var basecamp = readAll_('Basecamp')
    .filter(function (b) { return b.aktif; })
    .map(function (b) { return { id: b.id, nama: b.nama, alamat: b.alamat }; });
  var periode = readAll_('Periode')
    .filter(periodeBuka_)
    .sort(function (a, b) { return String(a.tanggal_mulai) < String(b.tanggal_mulai) ? -1 : 1; })
    .map(function (p) {
      var terisi = terpakai[p.id] || 0;
      return {
        id: p.id,
        nama: p.nama,
        tanggal_mulai: p.tanggal_mulai,
        tanggal_selesai: p.tanggal_selesai,
        hari_cukur: p.hari_cukur,
        basecamp_ids: splitIds_(p.basecamp_ids),
        penuh: p.kuota !== '' && p.kuota > 0 && terisi >= p.kuota,
        sisa: (p.kuota !== '' && p.kuota > 0) ? Math.max(0, p.kuota - terisi) : null
      };
    });
  var paket = readAll_('Paket')
    .filter(function (k) { return k.aktif; })
    .sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99); })
    .map(function (k) { return { id: k.id, nama: k.nama, harga: k.harga, deskripsi: k.deskripsi, durasi_menit: k.durasi_menit }; });
  return { basecamp: basecamp, periode: periode, paket: paket };
}

function custInit_() {
  var s = getSettings_();
  var c = publicCatalog_();
  c.settings = { nama_usaha: s.nama_usaha, info_bayar: s.info_bayar };
  return c;
}

function publicTrx_(t, bcMap, prMap) {
  var bc = bcMap[t.basecamp_id], pr = prMap[t.periode_id];
  return {
    id: t.id,
    tanggal_order: t.tanggal_order,
    basecamp: bc ? bc.nama : '-',
    periode: pr ? pr.nama : '-',
    periode_tanggal: pr ? [pr.tanggal_mulai, pr.tanggal_selesai] : [],
    hari_cukur: pr ? pr.hari_cukur : '',
    paket_nama: t.paket_nama,
    harga: t.harga,
    status_bayar: t.status_bayar,
    status_cukur: t.status_cukur,
    tanggal_cukur: t.tanggal_cukur,
    bukti_id: t.bukti_cukur_file_id || ''
  };
}

function riwayatFor_(wa, trxRows) {
  var bcMap = indexBy_(readAll_('Basecamp'), 'id');
  var prMap = indexBy_(readAll_('Periode'), 'id');
  return trxRows
    .filter(function (t) { return t.wa === wa; })
    .sort(function (a, b) { return String(a.tanggal_order) < String(b.tanggal_order) ? 1 : -1; })
    .map(function (t) { return publicTrx_(t, bcMap, prMap); });
}

function custCekWa_(p) {
  rateLimit_('cek_' + String(p.sid || 'anon').slice(0, 40), 12, 60, 'Kebanyakan percobaan. Tunggu sebentar ya.');
  var wa = normalizeWa_(p.wa);
  var pel = findBy_(readAll_('Pelanggan'), 'wa', wa);
  var trx = readAll_('Transaksi');
  var riwayat = riwayatFor_(wa, trx);
  if (!pel && riwayat.length === 0) return { wa: wa, baru: true };
  return {
    wa: wa,
    baru: false,
    nama: pel ? pel.nama : '',
    basecamp_terakhir: pel ? pel.basecamp_terakhir : '',
    riwayat: riwayat
  };
}

function custOrder_(p) {
  var wa = normalizeWa_(p.wa);
  var nama = String(p.nama || '').replace(/\s+/g, ' ').trim();
  if (nama.length < 2) throw userError_('Namanya diisi dulu ya.');
  if (nama.length > 60) nama = nama.slice(0, 60);
  rateLimit_('order_' + wa, 3, 3600, 'Nomor ini sudah order 3 kali dalam sejam. Kalau mau nambah, hubungi admin ya.');

  var trx = withLock_(function () {
    var trxRows = readAll_('Transaksi');
    var bc = findBy_(readAll_('Basecamp'), 'id', p.basecamp_id);
    if (!bc || !bc.aktif) throw userError_('Basecamp yang dipilih sudah tidak tersedia. Muat ulang halaman ya.');

    var pr = findBy_(readAll_('Periode'), 'id', p.periode_id);
    if (!pr || !periodeBuka_(pr)) throw userError_('Periode ini sudah ditutup. Pilih periode lain ya.');
    var ids = splitIds_(pr.basecamp_ids);
    if (ids.length && ids.indexOf(bc.id) < 0) throw userError_('Periode ini tidak melayani basecamp ' + bc.nama + '.');
    if (pr.kuota !== '' && pr.kuota > 0) {
      var terisi = hitungOrderPerPeriode_(trxRows)[pr.id] || 0;
      if (terisi >= pr.kuota) throw userError_('Kuota periode ini sudah penuh. Pilih periode lain ya.');
    }

    var pk = findBy_(readAll_('Paket'), 'id', p.paket_id);
    if (!pk || !pk.aktif) throw userError_('Paket yang dipilih sudah tidak tersedia.');

    var now = nowStr_();
    var t = {
      id: genTrxId_(trxRows),
      tanggal_order: now,
      wa: wa,
      nama: nama,
      basecamp_id: bc.id,
      periode_id: pr.id,
      paket_id: pk.id,
      paket_nama: pk.nama,
      harga: Number(pk.harga) || 0, // harga selalu dari server
      status_bayar: 'BELUM',
      tanggal_lunas: '',
      metode_bayar: '',
      nominal_bayar: '',
      status_cukur: 'BELUM',
      bukti_cukur_file_id: '',
      bukti_cukur_url: '',
      tanggal_cukur: '',
      catatan_admin: '',
      diubah_pada: now
    };
    insert_('Transaksi', t);

    var pelRows = readAll_('Pelanggan');
    var pel = findBy_(pelRows, 'wa', wa);
    if (pel) {
      pel.nama = nama;
      pel.basecamp_terakhir = bc.id;
      pel.total_order = (Number(pel.total_order) || 0) + 1;
      update_('Pelanggan', pel);
    } else {
      insert_('Pelanggan', { wa: wa, nama: nama, basecamp_terakhir: bc.id, pertama_order: now, total_order: 1 });
    }
    audit_('pelanggan', 'ORDER_BARU', 'Transaksi', t.id, null, t);
    return t;
  });

  notify_('order', trx);

  var bcMap = indexBy_(readAll_('Basecamp'), 'id');
  var prMap = indexBy_(readAll_('Periode'), 'id');
  return { trx: publicTrx_(trx, bcMap, prMap) };
}
