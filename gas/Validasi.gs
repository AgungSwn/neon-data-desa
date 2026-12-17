/**
 * =====================================================================
 *  VALIDASI KEAKTIFAN JAMAAH OLEH IMAM KELOMPOK
 *
 *  - Imam kelompok membuka link khusus kelompoknya:  /exec?mode=validasi&k=KODE
 *    lalu memilih Aktif / Pasif / Jeda / Pindah di samping tiap nama.
 *  - Pilihan imam disimpan di sheet "Validasi" sebagai USULAN.
 *    Kolom Keaktifan di sheet Jamaah baru berubah setelah admin menekan "Terapkan"
 *    (kecuali admin menyalakan "Terapkan langsung").
 *  - Halaman admin (rekap + link tiap kelompok):  /exec?mode=validasi
 *    memakai password admin Aplikasi Jamaah yang sama.
 *  - Pilihan sama dengan kolom Keaktifan (Jeda/Pindah tidak masuk daftar presensi).
 * =====================================================================
 */
var VAL_SHEET_ = 'Validasi';
var VAL_HEADER_ = ['ID Jamaah', 'Nama', 'Kelompok', 'Pilihan', 'Keterangan', 'Oleh', 'Waktu', 'Diterapkan', 'Riwayat'];
var VAL_KE_KEAKTIFAN_ = { Aktif: 'Aktif', Pasif: 'Pasif', Jeda: 'Jeda', Pindah: 'Pindah' };
var VAL_URUT_KAT_ = ['bapak bapak', 'ibu ibu', 'muda mudi', 'remaja', 'pra remaja', 'cabe rawit', 'paud', 'baby'];

(function () {
  var g = this, asliDoGet = g.doGet;
  g.doGet = function (e) {
    var p = (e && e.parameter) || {};
    if (p.mode === 'validasi') {
      var kel = p.k && p.k !== _valKodeUmum_(false) ? _valKelompokDariKode_(p.k) : '';
      return HtmlService.createHtmlOutputFromFile(p.k ? 'Validasi' : 'ValidasiAdmin')
        .setTitle(p.k ? (kel ? 'Validasi Jamaah ' + kel : 'Form Validasi Jamaah Kelompok') : 'Rekap Validasi Jamaah')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
    return asliDoGet.apply(this, arguments);
  };
})();

/* ------------------------------------------------------------ pembantu */
function _valKunci_(s) { return String(s == null ? '' : s).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
function _valProps_() { return PropertiesService.getScriptProperties(); }
function _valKodeSemua_() {
  try { return JSON.parse(_valProps_().getProperty('VALIDASI_KODE') || '{}') || {}; } catch (e) { return {}; }
}
function _valKelompokDariKode_(kode) {
  kode = String(kode || '').trim();
  if (!/^[a-z0-9]{8,40}$/i.test(kode)) return '';
  var semua = _valKodeSemua_();
  for (var k in semua) if (semua[k] && semua[k].kode === kode) return semua[k].kelompok;
  return '';
}
function _valCekAdmin_(token) {
  if (!_tokenAdminSah_(token)) throw new Error('SESI_ADMIN_HABIS');
}
function _valSheet_(buat) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(VAL_SHEET_);
  if (!sh && buat) {
    sh = ss.insertSheet(VAL_SHEET_);
    sh.getRange(1, 1, 1, VAL_HEADER_.length).setValues([VAL_HEADER_]).setFontWeight('bold');
  } else if (sh && buat && String(sh.getRange(1, VAL_HEADER_.length).getDisplayValue() || '').trim() !== 'Riwayat') {
    sh.getRange(1, VAL_HEADER_.length).setValue('Riwayat').setFontWeight('bold');
  }
  return sh;
}
/** { kunci: {baris, id, nama, kelompok, pilihan, ket, oleh, waktu, diterapkan} } — kunci = "id:.." atau "n:nama|kelompok" */
function _valBaca_() {
  var sh = _valSheet_(false), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, VAL_HEADER_.length).getValues();
  v.forEach(function (r, i) {
    var id = String(r[0] || '').trim(), nama = String(r[1] || '').trim(), kel = String(r[2] || '').trim();
    if (!id && !nama) return;
    var k = id ? 'id:' + id : 'n:' + _lowNama_(nama) + '|' + _valKunci_(kel);
    out[k] = { baris: i + 2, id: id, nama: nama, kelompok: kel, pilihan: String(r[3] || '').trim(), ket: String(r[4] || '').trim(),
      oleh: String(r[5] || '').trim(), waktu: _valTgl_(r[6], true), diterapkan: _valTgl_(r[7], true), riwayat: _valRiwayat_(r) };
  });
  return out;
}
/** Riwayat validasi: [{o: oleh, p: pilihan ('' = dibatalkan), w: waktu}] urut dari yang pertama. */
function _valRiwayat_(r) {
  var l = [];
  try { l = JSON.parse(String(r[8] || '') || '[]'); } catch (e) { l = []; }
  if (!Array.isArray(l)) l = [];
  if (!l.length && (String(r[3] || '').trim() || String(r[5] || '').trim()))   // baris lama sebelum ada kolom Riwayat
    l = [{ o: String(r[5] || '').trim(), p: String(r[3] || '').trim(), w: _valTgl_(r[6], true) }];
  return l;
}
function _valTgl_(v, jam) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone() || 'Asia/Jakarta', jam ? 'dd/MM/yyyy HH:mm' : 'yyyy-MM-dd');
  return String(v || '').trim();
}
var VAL_BLN_ = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function _valUmur_(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return null;
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var a = Utilities.formatDate(d, tz, 'yyyy-MM-dd').split('-').map(Number), b = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd').split('-').map(Number);
  var u = b[0] - a[0] - ((b[1] < a[1] || (b[1] === a[1] && b[2] < a[2])) ? 1 : 0);
  return u >= 0 && u < 130 ? u : null;
}
function _valTglIndo_(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '';
  var p = Utilities.formatDate(d, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd').split('-').map(Number);
  return p[2] + ' ' + VAL_BLN_[p[1] - 1] + ' ' + p[0];
}
function _valStatusTampil_(keaktifan) {
  var v = String(keaktifan || '').trim().toLowerCase();
  if (v === 'pasif') return 'Pasif';
  if (v === 'jeda') return 'Jeda';
  if (v === 'pindah') return 'Pindah';
  return 'Aktif';
}
/** Semua jamaah (opsional satu kelompok) lengkap dengan status sekarang & usulan imam. */
function _valJamaah_(kelompok) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  if (!sh || sh.getLastRow() < 2) return [];
  var kolId = _kolomIdJamaah_(sh), K = _kolKeaktifan_(sh, false);
  var n = sh.getLastRow() - 1, lc = sh.getLastColumn();
  var v = sh.getRange(2, 1, n, lc).getValues();
  var kKel = kelompok ? _valKunci_(kelompok) : '', usul = _valBaca_(), out = [];
  for (var i = 0; i < n; i++) {
    var r = v[i], nama = String(r[0] || '').trim();
    if (!nama) continue;
    var kel = String(r[2] || '').trim();
    if (kKel && _valKunci_(kel) !== kKel) continue;
    var id = String(r[kolId - 1] || '').trim();
    var u = (id && usul['id:' + id]) || usul['n:' + _lowNama_(nama) + '|' + _valKunci_(kel)] || null;
    var tgl = r[8] instanceof Date ? r[8] : null;
    var kat = String(r[3] || '').trim(), ik = VAL_URUT_KAT_.indexOf(_valKunci_(kat));
    var ka = K.k ? String(r[K.k - 1] || '').trim() : '', kt = K.ket ? String(r[K.ket - 1] || '').trim() : '';
    out.push({
      baris: i + 2, id: id, nama: nama, kelompok: kel, kategori: kat, urutKat: ik < 0 ? 99 : ik,
      gender: /^p/i.test(String(r[4] || '').trim()) ? 'P' : (String(r[4] || '').trim() ? 'L' : ''),
      tempat: String(r[7] || '').trim(), tglLahir: tgl ? _valTglIndo_(tgl) : String(r[8] || '').trim(), umur: _valUmur_(tgl),
      status: _valStatusTampil_(ka), ketStatus: kt,
      pilihan: u ? u.pilihan : '', ket: u ? u.ket : '', oleh: u ? u.oleh : '', waktu: u ? u.waktu : '', diterapkan: u ? u.diterapkan : '', riwayat: u ? u.riwayat : []
    });
  }
  var bersih = function (s) { return _lowNama_(String(s).replace(/^(p|b|bp|bu|ibu|bapak)\.\s*/i, '')); };
  out.sort(function (a, b) {
    return a.urutKat - b.urutKat || (a.urutKat === 99 ? a.kategori.localeCompare(b.kategori) : 0) ||
      (a.gender === b.gender ? 0 : a.gender === 'L' ? -1 : 1) || bersih(a.nama).localeCompare(bersih(b.nama));
  });
  return out;
}
function _valDaftarKelompok_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'), ada = {}, out = [];
  if (sh && sh.getLastRow() >= 2) {
    sh.getRange(2, 3, sh.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) {
      var k = String(r[0] || '').replace(/\s+/g, ' ').trim();
      if (k && !ada[_valKunci_(k)]) { ada[_valKunci_(k)] = 1; out.push(k); }
    });
  }
  return out.sort();
}
/** Pastikan tiap kelompok punya kode link. */
function _valPastikanKode_() {
  var semua = _valKodeSemua_(), ubah = false;
  _valDaftarKelompok_().forEach(function (k) {
    var key = _valKunci_(k);
    if (!semua[key]) { semua[key] = { kelompok: k, kode: Utilities.getUuid().replace(/-/g, '').slice(0, 14) }; ubah = true; }
  });
  if (ubah) _valProps_().setProperty('VALIDASI_KODE', JSON.stringify(semua));
  return semua;
}
/** Satu link untuk semua kelompok (imam memilih kelompoknya dulu). */
function _valKodeUmum_(buat) {
  var k = _valProps_().getProperty('VALIDASI_KODE_UMUM') || '';
  if (!k && buat) { k = Utilities.getUuid().replace(/-/g, '').slice(0, 14); _valProps_().setProperty('VALIDASI_KODE_UMUM', k); }
  return k;
}
/* ---------- PASSWORD FORM VALIDASI (tanpa username) ----------
 * Sidik (SHA-256) disimpan di properti VALIDASI_PW_SIDIK, bukan teks asli.
 * Setelah benar, perangkat imam menyimpan token 30 hari. Admin yang sudah masuk tidak perlu password ini. */
var VAL_TOK_HARI_ = 30;
function _valSidikPw_(pw) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'validasi|' + String(pw), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function _valPakaiPw_() { return !!_valProps_().getProperty('VALIDASI_PW_SIDIK'); }
function _valTokSah_(tok) {
  tok = String(tok || '');
  if (tok.indexOf('adm:') === 0) return _tokenAdminSah_(tok.slice(4));
  if (!/^[a-f0-9]{20,64}$/i.test(tok)) return false;
  var exp = Number(_valProps_().getProperty('valTok_' + tok) || 0);
  if (!exp) return false;
  if (exp < Date.now()) { _valProps_().deleteProperty('valTok_' + tok); return false; }
  return true;
}
/** Cek link + password. Mengembalikan nama kelompok. */
function _valAkses_(kode, tok) {
  var kel = _valKelompokDariKode_(kode);
  if (!kel) throw new Error('Link validasi tidak berlaku. Minta link terbaru ke admin desa.');
  if (_valPakaiPw_() && !_valTokSah_(tok)) throw new Error('PERLU_PASSWORD');
  return kel;
}
/** Imam memasukkan password. kode = link umum atau link kelompok. */
function masukValidasi(kode, pw) {
  kode = String(kode || '').trim();
  if (kode !== _valKodeUmum_(false) && !_valKelompokDariKode_(kode)) throw new Error('Link validasi tidak berlaku. Minta link terbaru ke admin desa.');
  var c = CacheService.getScriptCache(), gagal = Number(c.get('VALPW_GAGAL') || 0);
  if (gagal >= 10) throw new Error('Terlalu banyak percobaan salah. Coba lagi 15 menit lagi.');
  var sidik = _valProps_().getProperty('VALIDASI_PW_SIDIK');
  if (sidik && _valSidikPw_(pw) !== sidik) { c.put('VALPW_GAGAL', String(gagal + 1), 900); Utilities.sleep(800); throw new Error('Password salah.'); }
  var props = _valProps_(), semua = props.getProperties(), kini = Date.now();
  Object.keys(semua).forEach(function (k) { if (k.indexOf('valTok_') === 0 && Number(semua[k]) < kini) props.deleteProperty(k); });
  var t = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props.setProperty('valTok_' + t, String(kini + VAL_TOK_HARI_ * 864e5));
  return t;
}
/** Admin mengganti password form validasi. Semua imam harus memasukkan password baru. */
function gantiPasswordValidasi(token, pw) {
  _valCekAdmin_(token);
  pw = String(pw || '');
  if (pw.length < 4) throw new Error('Password minimal 4 karakter.');
  var props = _valProps_(), semua = props.getProperties();
  props.setProperty('VALIDASI_PW_SIDIK', _valSidikPw_(pw));
  Object.keys(semua).forEach(function (k) { if (k.indexOf('valTok_') === 0) props.deleteProperty(k); });
  return 'Password form validasi diganti. Imam perlu memasukkan password baru.';
}

/** Dipanggil halaman imam saat dibuka. Link umum -> daftar kelompok untuk dipilih. */
function cekKodeValidasi(kode, tok) {
  kode = String(kode || '').trim();
  var umum = _valKodeUmum_(false);
  if (_valPakaiPw_() && !_valTokSah_(tok) && (kode === umum || _valKelompokDariKode_(kode))) return { umum: !!umum && kode === umum, perluPw: true };
  if (!umum || kode !== umum) return { umum: false, sah: !!_valKelompokDariKode_(kode) };
  var semua = _valPastikanKode_();
  return { umum: true, sah: true, kelompok: _valDaftarKelompok_().map(function (k) { return { kelompok: k, kode: (semua[_valKunci_(k)] || {}).kode || '' }; }) };
}
function gantiLinkUmumValidasi(token) {
  _valCekAdmin_(token);
  var k = Utilities.getUuid().replace(/-/g, '').slice(0, 14);
  _valProps_().setProperty('VALIDASI_KODE_UMUM', k);
  _valProps_().deleteProperty('VALIDASI_KODE');   // kode tiap kelompok ikut diganti, link lama tidak berlaku
  _valPastikanKode_();
  return k;
}
function _valLangsung_() { return _valProps_().getProperty('VALIDASI_LANGSUNG') === '1'; }

/** Tulis Keaktifan satu jamaah di sheet Jamaah. Kembali true bila berhasil. */
function _valTerapkanSatu_(shJ, K, j, pilihan, ket) {
  var nilai = VAL_KE_KEAKTIFAN_[pilihan];
  if (!nilai) return false;
  // pastikan barisnya masih orang yang sama
  if (_lowNama_(shJ.getRange(j.baris, 1).getDisplayValue()) !== _lowNama_(j.nama)) return false;
  shJ.getRange(j.baris, K.k).setValue(nilai === 'Aktif' ? '' : nilai);
  shJ.getRange(j.baris, K.ket).setValue(nilai === 'Aktif' ? '' : String(ket || '').trim());
  return true;
}

/* ============================================================ UNTUK IMAM */

/** Data halaman imam. kode = kode link kelompok. */
/** Jamaah yang di data sudah Jeda / Pindah tidak ditampilkan lagi di daftar validasi,
 *  kecuali masih ada usulan imam yang belum diterapkan admin. */
function _valTampil_(j) {
  return !(j.status === 'Jeda' || j.status === 'Pindah') || (j.pilihan && !j.diterapkan);
}
function getValidasiKelompok(kode, tok) {
  var kel = _valAkses_(kode, tok);
  if (!kel) throw new Error('Link validasi tidak berlaku. Minta link terbaru ke admin desa.');
  return { kelompok: kel, langsung: _valLangsung_(), daftar: _valJamaah_(kel).filter(_valTampil_).map(function (j) {
    return { id: j.id, nama: j.nama, kategori: j.kategori, gender: j.gender, tempat: j.tempat, tglLahir: j.tglLahir, umur: j.umur,
      status: j.status, pilihan: j.pilihan, ket: j.ket, oleh: j.oleh, waktu: j.waktu, diterapkan: j.diterapkan, riwayat: j.riwayat, kunci: j.id || ('n:' + j.nama) };
  }) };
}

/** Simpan pilihan imam. pilihan: Aktif | Pasif | Jeda | Pindah | '' (batal). */
function simpanValidasi(kode, kunci, pilihan, ket, oleh, tok) {
  var kel = _valAkses_(kode, tok);
  if (!kel) throw new Error('Link validasi tidak berlaku. Minta link terbaru ke admin desa.');
  pilihan = String(pilihan || '').trim();
  if (pilihan && !VAL_KE_KEAKTIFAN_[pilihan]) throw new Error('Pilihan tidak dikenal.');
  ket = String(ket || '').trim().slice(0, 200);
  oleh = String(oleh || '').trim().slice(0, 60);
  kunci = String(kunci || '');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var j = _valJamaah_(kel).filter(function (x) { return (x.id || ('n:' + x.nama)) === kunci; })[0];
    if (!j) throw new Error('Data jamaah tidak ditemukan di Kelompok ' + kel + '. Muat ulang halaman.');
    var sh = _valSheet_(true), usul = _valBaca_();
    var u = (j.id && usul['id:' + j.id]) || usul['n:' + _lowNama_(j.nama) + '|' + _valKunci_(j.kelompok)];
    var kini = new Date(), diterapkan = '';
    if (pilihan && _valLangsung_()) {
      var shJ = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'), K = _kolKeaktifan_(shJ, true);
      if (_valTerapkanSatu_(shJ, K, j, pilihan, ket)) diterapkan = kini;
    }
    // riwayat: tambah baris baru bila pilihan atau orangnya berganti; bila hanya keterangan yang diubah, perbarui waktunya saja
    var riwayat = u ? u.riwayat.slice() : [], akhir = riwayat[riwayat.length - 1], w = _valTgl_(kini, true);
    if (akhir && akhir.p === pilihan && akhir.o === oleh) akhir.w = w;
    else riwayat.push({ o: oleh, p: pilihan, w: w });
    if (riwayat.length > 30) riwayat = riwayat.slice(-30);
    var baris = [j.id, j.nama, j.kelompok, pilihan, pilihan ? ket : '', oleh, kini, diterapkan, JSON.stringify(riwayat)];
    if (u) sh.getRange(u.baris, 1, 1, VAL_HEADER_.length).setValues([baris]);
    else if (pilihan) sh.appendRow(baris);
    return { kunci: kunci, pilihan: pilihan, ket: pilihan ? ket : '', oleh: oleh, waktu: _valTgl_(kini, true),
      diterapkan: diterapkan ? _valTgl_(diterapkan, true) : '', status: diterapkan ? pilihan : j.status, riwayat: riwayat };
  } finally { lock.releaseLock(); }
}

/* ============================================================ UNTUK ADMIN */

function getRekapValidasi(token) {
  _valCekAdmin_(token);
  var kode = _valPastikanKode_(), semua = _valJamaah_(''), per = {}, urut = [];
  _valDaftarKelompok_().forEach(function (k) {
    var key = _valKunci_(k);
    per[key] = { kelompok: k, kode: (kode[key] || {}).kode || '', total: 0, sudah: 0, aktif: 0, pasif: 0, jeda: 0, pindah: 0, menunggu: [] };
    urut.push(key);
  });
  semua.forEach(function (j) {
    var p = per[_valKunci_(j.kelompok)]; if (!p || !_valTampil_(j)) return;
    p.total++;
    if (!j.pilihan) return;
    p.sudah++;
    p[j.pilihan.toLowerCase()]++;
    if (!j.diterapkan && (j.pilihan !== j.status || (j.pilihan !== 'Aktif' && j.ket !== j.ketStatus)))
      p.menunggu.push({ kunci: j.id || ('n:' + j.nama + '|' + j.kelompok), nama: j.nama, kategori: j.kategori, dari: j.status, ke: j.pilihan, ket: j.ket, oleh: j.oleh, waktu: j.waktu, riwayat: j.riwayat });
  });
  return { langsung: _valLangsung_(), pakaiPw: _valPakaiPw_(), kodeUmum: _valKodeUmum_(true), kelompok: urut.map(function (k) { return per[k]; }) };
}

/** Terapkan usulan imam ke kolom Keaktifan. daftarKunci kosong = semua yang menunggu. */
function terapkanValidasi(token, daftarKunci) {
  _valCekAdmin_(token);
  var pilih = {}; (daftarKunci || []).forEach(function (k) { pilih[String(k)] = 1; });
  var semuaDipilih = !daftarKunci || !daftarKunci.length;
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var shJ = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'), K = _kolKeaktifan_(shJ, true);
    var sh = _valSheet_(true), kini = new Date(), ok = 0, gagal = [], usul = _valBaca_();
    _valJamaah_('').forEach(function (j) {
      if (!j.pilihan || j.diterapkan) return;
      var kunci = j.id || ('n:' + j.nama + '|' + j.kelompok);
      if (!semuaDipilih && !pilih[kunci]) return;
      var u = (j.id && usul['id:' + j.id]) || usul['n:' + _lowNama_(j.nama) + '|' + _valKunci_(j.kelompok)];
      if (!u) return;
      if (_valTerapkanSatu_(shJ, K, j, j.pilihan, j.ket)) { sh.getRange(u.baris, 8).setValue(kini); ok++; }
      else gagal.push(j.nama);
    });
    return { ok: ok, gagal: gagal };
  } finally { lock.releaseLock(); }
}

/** Ganti link satu kelompok (link lama tidak berlaku lagi). */
function gantiLinkValidasi(token, kelompok) {
  _valCekAdmin_(token);
  var semua = _valPastikanKode_(), key = _valKunci_(kelompok);
  if (!semua[key]) throw new Error('Kelompok tidak ditemukan.');
  semua[key].kode = Utilities.getUuid().replace(/-/g, '').slice(0, 14);
  _valProps_().setProperty('VALIDASI_KODE', JSON.stringify(semua));
  return semua[key].kode;
}

function aturValidasiLangsung(token, langsung) {
  _valCekAdmin_(token);
  _valProps_().setProperty('VALIDASI_LANGSUNG', langsung ? '1' : '0');
  return !!langsung;
}

/* ============================================================ USULAN JAMAAH BARU (dari imam) */
// Disimpan di sheet "Usulan Jamaah". Baru masuk sheet Jamaah setelah admin menekan "Tambahkan".
var USUL_SHEET_ = 'Usulan Jamaah';
var USUL_HEADER_ = ['Kode', 'Nama', 'Panggilan', 'Kelompok', 'Kategori', 'Gender', 'Status', 'Tempat Lahir', 'Tanggal Lahir', 'Keterangan', 'Oleh', 'Waktu', 'Hasil', 'Waktu Hasil'];
var USUL_KAT_BAKU_ = ['Bapak Bapak', 'Ibu Ibu', 'Muda Mudi', 'Remaja', 'Pra Remaja', 'Cabe Rawit', 'Paud', 'Baby'];

function _usulSheet_(buat) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(USUL_SHEET_);
  if (!sh && buat) { sh = ss.insertSheet(USUL_SHEET_); sh.getRange(1, 1, 1, USUL_HEADER_.length).setValues([USUL_HEADER_]).setFontWeight('bold'); }
  return sh;
}
function _usulBaca_(kelompok) {
  var sh = _usulSheet_(false), out = [];
  if (!sh || sh.getLastRow() < 2) return out;
  var kk = kelompok ? _valKunci_(kelompok) : '';
  sh.getRange(2, 1, sh.getLastRow() - 1, USUL_HEADER_.length).getValues().forEach(function (r, i) {
    if (!String(r[0] || '').trim() || !String(r[1] || '').trim()) return;
    if (kk && _valKunci_(r[3]) !== kk) return;
    var tgl = r[8] instanceof Date ? Utilities.formatDate(r[8], Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd') : String(r[8] || '').trim();
    out.push({ baris: i + 2, kode: String(r[0]).trim(), nama: String(r[1]).trim(), panggilan: String(r[2] || '').trim(), kelompok: String(r[3] || '').trim(),
      kategori: String(r[4] || '').trim(), gender: String(r[5] || '').trim(), status: String(r[6] || '').trim(), tempat: String(r[7] || '').trim(),
      tglLahir: tgl, ket: String(r[9] || '').trim(), oleh: String(r[10] || '').trim(), waktu: _valTgl_(r[11], true),
      hasil: String(r[12] || '').trim(), waktuHasil: _valTgl_(r[13], true) });
  });
  return out;
}
/** Pilihan kategori untuk form: dari master Kategori (urut seperti daftar), atau daftar baku. */
function _usulKategori_() {
  var m = [];
  try { m = (getAllMasterData().kategori || []).map(function (x) { return String(x || '').trim(); }).filter(String); } catch (e) {}
  if (!m.length) m = USUL_KAT_BAKU_.slice();
  return m.sort(function (a, b) {
    var ia = VAL_URUT_KAT_.indexOf(_valKunci_(a)), ib = VAL_URUT_KAT_.indexOf(_valKunci_(b));
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
}
function _usulTglIndo_(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? Number(m[3]) + ' ' + VAL_BLN_[Number(m[2]) - 1] + ' ' + m[1] : '';
}

/** Untuk halaman imam: daftar usulan kelompoknya + pilihan kategori. */
function getUsulanJamaahKelompok(kode, tok) {
  var kel = _valAkses_(kode, tok);
  if (!kel) throw new Error('Link validasi tidak berlaku. Minta link terbaru ke admin desa.');
  return { kategori: _usulKategori_(), usulan: _usulBaca_(kel).map(function (u) { delete u.baris; u.tglIndo = _usulTglIndo_(u.tglLahir); return u; }) };
}

/** Imam mengusulkan jamaah baru. d: {nama, panggilan, kategori, gender, status, tempat, tglLahir (yyyy-mm-dd), ket} */
function usulkanJamaahBaru(kode, d, oleh, tok) {
  var kel = _valAkses_(kode, tok);
  if (!kel) throw new Error('Link validasi tidak berlaku. Minta link terbaru ke admin desa.');
  d = d || {};
  var nama = String(d.nama || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (nama.length < 2) throw new Error('Nama lengkap wajib diisi.');
  var kategori = String(d.kategori || '').trim();
  if (!kategori) throw new Error('Kategori wajib dipilih.');
  var gender = /^p/i.test(String(d.gender || '')) ? 'Perempuan' : /^l/i.test(String(d.gender || '')) ? 'Laki Laki' : '';
  if (!gender) throw new Error('Gender wajib dipilih.');
  var tgl = String(d.tglLahir || '').trim();
  if (tgl && !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw new Error('Tanggal lahir tidak valid.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ada = _valJamaah_(kel).filter(function (j) { return _lowNama_(j.nama) === _lowNama_(nama); })[0];
    if (ada) throw new Error('"' + ada.nama + '" sudah ada di daftar Kelompok ' + kel + '.');
    var dobel = _usulBaca_(kel).filter(function (u) { return !u.hasil && _lowNama_(u.nama) === _lowNama_(nama); })[0];
    if (dobel) throw new Error('"' + dobel.nama + '" sudah diusulkan dan sedang menunggu admin.');
    var kodeU = 'U' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    _usulSheet_(true).appendRow([kodeU, nama, String(d.panggilan || '').trim().slice(0, 40), kel, kategori, gender, String(d.status || '').trim().slice(0, 20),
      String(d.tempat || '').trim().slice(0, 60), tgl, String(d.ket || '').trim().slice(0, 200), String(oleh || '').trim().slice(0, 60), new Date(), '', '']);
    return { kode: kodeU, nama: nama };
  } finally { lock.releaseLock(); }
}

/** Imam membatalkan usulannya sendiri (hanya yang masih menunggu). */
function batalUsulanJamaah(kode, kodeU, tok) {
  var kel = _valAkses_(kode, tok);
  if (!kel) throw new Error('Link validasi tidak berlaku. Minta link terbaru ke admin desa.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var u = _usulBaca_(kel).filter(function (x) { return x.kode === kodeU; })[0];
    if (!u) throw new Error('Usulan tidak ditemukan.');
    if (u.hasil) throw new Error('Usulan ini sudah diproses admin.');
    _usulSheet_(false).getRange(u.baris, 13, 1, 2).setValues([['Dibatalkan', new Date()]]);
    return true;
  } finally { lock.releaseLock(); }
}

/** Admin: usulan yang masih menunggu. */
function getUsulanJamaahAdmin(token) {
  _valCekAdmin_(token);
  return _usulBaca_('').filter(function (u) { return !u.hasil; }).map(function (u) { delete u.baris; u.tglIndo = _usulTglIndo_(u.tglLahir); return u; });
}

/** Admin: aksi "tambah" (masukkan ke sheet Jamaah) atau "tolak". */
function prosesUsulanJamaah(token, kodeU, aksi) {
  _valCekAdmin_(token);
  var u = _usulBaca_('').filter(function (x) { return x.kode === kodeU; })[0];
  if (!u) throw new Error('Usulan tidak ditemukan.');
  if (u.hasil) throw new Error('Usulan ini sudah diproses (' + u.hasil + ').');
  if (aksi === 'tolak') { _usulSheet_(false).getRange(u.baris, 13, 1, 2).setValues([['Ditolak', new Date()]]); return 'Usulan ' + u.nama + ' ditolak.'; }
  if (_valJamaah_(u.kelompok).some(function (j) { return _lowNama_(j.nama) === _lowNama_(u.nama); }))
    throw new Error('"' + u.nama + '" sudah ada di data jamaah Kelompok ' + u.kelompok + '.');
  var tgl = '';
  if (u.tglLahir) { var p = u.tglLahir.split('-').map(Number); tgl = new Date(p[0], p[1] - 1, p[2]); }
  saveDataJamaah({ nama: u.nama, panggilan: u.panggilan, kelompok: u.kelompok, kategori: u.kategori, gender: u.gender,
    status: u.status, tempatLahir: u.tempat, tanggalLahir: tgl, klasifikasi: 'Rokyah' });
  _usulSheet_(false).getRange(u.baris, 13, 1, 2).setValues([['Diterapkan', new Date()]]);
  return u.nama + ' ditambahkan ke data jamaah Kelompok ' + u.kelompok + '.';
}
