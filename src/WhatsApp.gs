/**
 * WhatsApp.gs — kirim notifikasi lewat gateway pihak ketiga.
 * Provider diatur di Script Properties:
 *   WA_PROVIDER  = fonnte (default) atau wablas
 *   WA_TOKEN     = token dari dashboard provider
 *   WA_BASE_URL  = khusus wablas, misal https://tegal.wablas.com
 * Gagal kirim tidak pernah membatalkan transaksi.
 */

function waConfig_() {
  var p = PropertiesService.getScriptProperties();
  return {
    provider: (p.getProperty('WA_PROVIDER') || 'fonnte').toLowerCase(),
    token: p.getProperty('WA_TOKEN') || '',
    base: p.getProperty('WA_BASE_URL') || ''
  };
}

/** Adapter tunggal. Ganti isi fungsi ini kalau pindah provider. */
function sendWhatsApp(nomor, pesan) {
  var cfg = waConfig_();
  if (!cfg.token) return { ok: false, respons: 'Token WA belum diisi' };
  try {
    var res, body, ok = false;
    if (cfg.provider === 'wablas') {
      var base = cfg.base.replace(/\/+$/, '');
      if (!base) return { ok: false, respons: 'WA_BASE_URL untuk Wablas belum diisi' };
      res = UrlFetchApp.fetch(base + '/api/send-message', {
        method: 'post',
        headers: { Authorization: cfg.token },
        payload: { phone: nomor, message: pesan },
        muteHttpExceptions: true
      });
      body = res.getContentText();
      ok = res.getResponseCode() < 300;
      try { ok = ok && JSON.parse(body).status !== false; } catch (e) {}
    } else {
      res = UrlFetchApp.fetch('https://api.fonnte.com/send', {
        method: 'post',
        headers: { Authorization: cfg.token },
        payload: { target: nomor, message: pesan, countryCode: '62' },
        muteHttpExceptions: true
      });
      body = res.getContentText();
      try { ok = JSON.parse(body).status === true; } catch (e) {}
    }
    return { ok: ok, respons: String(body).slice(0, 500) };
  } catch (e) {
    return { ok: false, respons: String(e && e.message ? e.message : e).slice(0, 500) };
  }
}

function waLink_(nomor, pesan) {
  return 'https://wa.me/' + nomor + '?text=' + encodeURIComponent(pesan);
}

function renderTemplate_(tpl, vars) {
  return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) {
    return vars.hasOwnProperty(k) ? vars[k] : m;
  });
}

function trxVars_(trx, settings) {
  var bc = findBy_(readAll_('Basecamp'), 'id', trx.basecamp_id);
  var pr = findBy_(readAll_('Periode'), 'id', trx.periode_id);
  return {
    nama: trx.nama,
    wa: trx.wa,
    no_trx: trx.id,
    basecamp: bc ? bc.nama : '-',
    periode: periodeLabel_(pr),
    paket: trx.paket_nama,
    harga: rupiah_(trx.harga),
    nominal: rupiah_(trx.nominal_bayar || trx.harga),
    link_bukti: trx.bukti_cukur_url || '',
    info_bayar: settings.info_bayar || '',
    nama_usaha: settings.nama_usaha || ''
  };
}

/**
 * jenis: 'order' | 'lunas' | 'bukti'
 * Balikan: daftar hasil kirim + link wa.me cadangan.
 */
function notify_(jenis, trx) {
  var hasil = [];
  try {
    var s = getSettings_();
    var vars = trxVars_(trx, s);
    var targets = [];
    if (jenis === 'order') {
      targets.push({ to: trx.wa, tpl: 'tpl_order_pelanggan', label: 'Pelanggan' });
      if (s.wa_admin) targets.push({ to: s.wa_admin, tpl: 'tpl_order_admin', label: 'Admin' });
    } else if (jenis === 'lunas') {
      targets.push({ to: trx.wa, tpl: 'tpl_lunas', label: 'Pelanggan' });
    } else if (jenis === 'bukti') {
      targets.push({ to: trx.wa, tpl: 'tpl_bukti', label: 'Pelanggan' });
    }
    targets.forEach(function (t) {
      var pesan = renderTemplate_(s[t.tpl], vars);
      var r = sendWhatsApp(t.to, pesan);
      logNotif_(t.to, t.tpl, r);
      hasil.push({ to: t.to, label: t.label, ok: r.ok, link: waLink_(t.to, pesan) });
    });
  } catch (e) {
    console.error('notify_ gagal: ' + e);
  }
  return hasil;
}

function logNotif_(tujuan, template, r) {
  try {
    insert_('NotifLog', {
      waktu: nowStr_(),
      tujuan: tujuan,
      template: template,
      status: r.ok ? 'TERKIRIM' : 'GAGAL',
      respons: r.respons || ''
    });
  } catch (e) {}
}

/* ---------- API admin untuk menu Notifikasi WA ---------- */

function maskToken_(t) {
  if (!t) return '';
  return t.length <= 6 ? '******' : t.slice(0, 3) + '*****' + t.slice(-3);
}

function adminWaSettings_() {
  var cfg = waConfig_();
  var s = getSettings_();
  return {
    provider: cfg.provider,
    token_masked: maskToken_(cfg.token),
    base_url: cfg.base,
    wa_admin: s.wa_admin,
    tpl_order_pelanggan: s.tpl_order_pelanggan,
    tpl_order_admin: s.tpl_order_admin,
    tpl_lunas: s.tpl_lunas,
    tpl_bukti: s.tpl_bukti,
    tpl_tagihan: s.tpl_tagihan,
    log: readAll_('NotifLog').reverse().slice(0, 100).map(clean_)
  };
}

function adminWaSave_(p) {
  var props = PropertiesService.getScriptProperties();
  var cfgLama = waConfig_();
  var provider = p.provider === 'wablas' ? 'wablas' : 'fonnte';
  props.setProperty('WA_PROVIDER', provider);
  if (p.token && String(p.token).indexOf('*****') < 0) props.setProperty('WA_TOKEN', String(p.token).trim());
  props.setProperty('WA_BASE_URL', String(p.base_url || '').trim());
  var waAdmin = p.wa_admin ? normalizeWa_(p.wa_admin) : '';
  var before = getSettings_();
  var upd = { wa_admin: waAdmin };
  // Hanya template yang dikirim browser yang diubah; yang tidak dikirim tetap.
  ['tpl_order_pelanggan', 'tpl_order_admin', 'tpl_lunas', 'tpl_bukti', 'tpl_tagihan'].forEach(function (k) {
    if (p[k] !== undefined && p[k] !== null) upd[k] = String(p[k]);
  });
  setSettings_(upd);
  audit_('admin', 'UBAH_NOTIF_WA', 'Pengaturan', 'wa', {
    provider: cfgLama.provider, wa_admin: before.wa_admin
  }, { provider: provider, wa_admin: waAdmin, token_diganti: !!(p.token && String(p.token).indexOf('*****') < 0) });
  return adminWaSettings_();
}

function adminWaTest_(p) {
  var nomor = normalizeWa_(p.wa);
  var s = getSettings_();
  var pesan = 'Tes notifikasi dari ' + s.nama_usaha + '. Kalau pesan ini masuk, berarti WA sudah tersambung.';
  var r = sendWhatsApp(nomor, pesan);
  logNotif_(nomor, 'tes', r);
  return { ok: r.ok, respons: r.respons, link: waLink_(nomor, pesan) };
}

/** Isi pesan tagihan untuk satu transaksi, dari template tpl_tagihan. */
function pesanTagihan_(trx) {
  var s = getSettings_();
  return renderTemplate_(s.tpl_tagihan, trxVars_(trx, s));
}
