/**
 * Code.gs — pintu masuk web app.
 *   /exec             -> halaman pelanggan
 *   /exec?page=admin  -> halaman admin
 */

function doGet(e) {
  var page = (e && e.parameter && e.parameter.page) === 'admin' ? 'Admin' : 'Index';
  var namaUsaha = DEFAULT_SETTINGS.nama_usaha;
  try {
    namaUsaha = getSettings_().nama_usaha || namaUsaha;
  } catch (err) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif;max-width:460px;margin:60px auto;padding:0 20px;line-height:1.5">' +
      '<h2>Aplikasi belum disiapkan</h2><p>Buka editor Apps Script, pilih fungsi <b>setup</b>, lalu klik <b>Run</b>. ' +
      'Setelah itu muat ulang halaman ini.</p><p style="color:#888">' + String(err.message || err) + '</p></div>'
    ).setTitle('Belum disiapkan');
  }
  var t = HtmlService.createTemplateFromFile(page);
  t.namaUsaha = namaUsaha;
  return t.evaluate()
    .setTitle(page === 'Admin' ? 'Admin - ' + namaUsaha : namaUsaha + ' - Booking Cukur')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/** Dipanggil dari halaman pelanggan: google.script.run.apiCustomer(aksi, data) */
function apiCustomer(action, payload) {
  return run_(function () {
    var fn = customerApi_()[action];
    if (!fn) throw userError_('Aksi tidak dikenal.');
    return fn(payload || {});
  });
}

/** Dipanggil dari halaman admin: google.script.run.apiAdmin(token, aksi, data) */
function apiAdmin(token, action, payload) {
  return run_(function () {
    var api = adminApi_();
    var fn = api[action];
    if (!fn) throw userError_('Aksi tidak dikenal.');
    if (action !== 'login') requireAdmin_(token);
    return fn(payload || {}, token);
  });
}

// Semua balasan ke browser berbentuk { ok, data } atau { ok:false, error }.
function run_(fn) {
  try {
    return { ok: true, data: fn() };
  } catch (e) {
    if (!e || (!e.userFacing && e.code !== 'AUTH')) console.error(e && e.stack ? e.stack : e);
    return {
      ok: false,
      auth: e && e.code === 'AUTH',
      error: (e && e.message) ? e.message : 'Ada yang error. Coba lagi ya.'
    };
  }
}

/** Menu di spreadsheet (muncul di Google Sheets versi browser). */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Booking Cukur')
      .addItem('Siapkan / perbaiki database', 'setup')
      .addItem('Buat password admin baru', 'resetPasswordAdminDariMenu')
      .addToUi();
  } catch (e) {
    // dibuka bukan dari spreadsheet, abaikan
  }
}
