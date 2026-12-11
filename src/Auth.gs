/**
 * Auth.gs — login admin.
 * Password disimpan sebagai hash SHA-256 + salt di Script Properties.
 * Sesi login disimpan di CacheService selama 6 jam.
 */

var SESSION_SECONDS = 6 * 60 * 60;

function hash_(pw, salt) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + pw, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function setPassword_(pw) {
  pw = String(pw || '');
  if (pw.length < 6) throw userError_('Password minimal 6 karakter.');
  var salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({ ADMIN_SALT: salt, ADMIN_HASH: hash_(pw, salt) });
}

function randomPassword_() {
  var chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  var s = '';
  for (var i = 0; i < 10; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s.slice(0, 5) + '-' + s.slice(5);
}

/** Jalankan dari editor kalau lupa password. Password baru muncul di Execution log. */
function resetPasswordAdmin() {
  var pw = randomPassword_();
  setPassword_(pw);
  Logger.log('==============================');
  Logger.log('PASSWORD ADMIN BARU: ' + pw);
  Logger.log('Simpan baik-baik, lalu ganti dari menu Pengaturan di halaman admin.');
  Logger.log('==============================');
  return pw;
}

function resetPasswordAdminDariMenu() {
  var pw = resetPasswordAdmin();
  SpreadsheetApp.getUi().alert('Password admin baru: ' + pw + '\n\nSimpan baik-baik, lalu ganti dari halaman admin > Pengaturan.');
}

function checkPassword_(pw) {
  var props = PropertiesService.getScriptProperties();
  var h = props.getProperty('ADMIN_HASH'), salt = props.getProperty('ADMIN_SALT');
  if (!h || !salt) throw userError_('Password admin belum dibuat. Jalankan setup() dari editor Apps Script.');
  return hash_(String(pw || ''), salt) === h;
}

function adminLogin_(p) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('login_fail') || 0);
  if (fails >= 8) throw userError_('Terlalu banyak percobaan. Tunggu 15 menit lalu coba lagi.');
  if (!checkPassword_(p.password)) {
    cache.put('login_fail', String(fails + 1), 900);
    Utilities.sleep(600);
    throw userError_('Password salah.');
  }
  cache.remove('login_fail');
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  cache.put('sess_' + token, '1', SESSION_SECONDS);
  audit_('admin', 'LOGIN', 'Admin', '', null, null);
  return { token: token };
}

function requireAdmin_(token) {
  var cache = CacheService.getScriptCache();
  if (!token || !cache.get('sess_' + token)) {
    var e = new Error('Sesi login habis. Silakan masuk lagi.');
    e.code = 'AUTH';
    throw e;
  }
  cache.put('sess_' + token, '1', SESSION_SECONDS); // perpanjang sesi selama masih dipakai
}

function adminLogout_(p, token) {
  CacheService.getScriptCache().remove('sess_' + token);
  return true;
}

function adminChangePassword_(p) {
  if (!checkPassword_(p.lama)) throw userError_('Password lama salah.');
  setPassword_(p.baru);
  audit_('admin', 'GANTI_PASSWORD', 'Admin', '', null, null);
  return true;
}
