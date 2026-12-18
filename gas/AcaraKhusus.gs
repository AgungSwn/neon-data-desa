// ==========================================
// PESERTA ACARA KHUSUS
// Admin memilih peserta acara khusus (kelompok, kategori, gender, dapukan, atau semua).
// Nama acara dituliskan ke kolom Acara Wajib jamaah yang cocok, sehingga presensi
// (getJamaahForPresensi) otomatis menampilkan peserta tersebut.
// Kriteria disimpan di Script Properties "PESERTA_KHUSUS_<ID>" agar bisa dibuka lagi saat edit.
// ==========================================

function _pkKunci_(idAcara) {
  idAcara = String(idAcara || '');
  if (!/^KHUSUS-/.test(idAcara)) throw new Error('Peserta hanya bisa diatur untuk acara khusus.');
  return 'PESERTA_KHUSUS_' + idAcara;
}

function _pkBersihkan_(k) {
  k = k || {};
  function daftar(x) { return (Array.isArray(x) ? x : []).map(function (v) { return String(v || '').trim(); }).filter(Boolean); }
  return {
    mode: k.mode === 'semua' ? 'semua' : (k.mode === 'personal' ? 'personal' : 'kriteria'),
    kelompok: daftar(k.kelompok), kategori: daftar(k.kategori), gender: daftar(k.gender), dapukan: daftar(k.dapukan),
    orang: daftar(k.orang)
  };
}

/** Kolom ID Jamaah (tanpa membuat kolom baru). 0 bila tidak ada. */
function _pkKolId_(sh) {
  var head = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getDisplayValues()[0];
  for (var i = 0; i < head.length; i++) {
    if (/^(id|id jamaah|id_jamaah|idjamaah|no\.? ?id|kode( jamaah)?)$/.test(String(head[i] || '').trim().toLowerCase())) return i + 1;
  }
  return 0;
}
/** Kunci tetap satu jamaah: ID Jamaah bila ada, kalau tidak "n:" + nama. */
function _pkKunciOrang_(id, nama) { id = String(id || '').trim(); return id ? id : 'n:' + String(nama || '').replace(/\s+/g, ' ').trim().toLowerCase(); }

/** Daftar jamaah aktif untuk pilihan peserta per nama. */
function getDaftarJamaahPeserta() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  if (!sh || sh.getLastRow() < 2) return [];
  var n = sh.getLastRow() - 1, v = sh.getRange(2, 1, n, 5).getDisplayValues();
  var kId = _pkKolId_(sh), ids = kId ? sh.getRange(2, kId, n, 1).getDisplayValues() : null;
  var kA = _kolKeaktifan_(sh, false).k, akt = kA ? sh.getRange(2, kA, n, 1).getDisplayValues() : null;
  var out = [];
  for (var i = 0; i < n; i++) {
    var nama = String(v[i][0] || '').trim(); if (!nama || (akt && _tidakAktif_(akt[i][0]))) continue;
    out.push({ k: _pkKunciOrang_(ids && ids[i][0], nama), nama: nama, kelompok: v[i][2], kategori: v[i][3] });
  }
  return out.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama), 'id'); });
}

/** Baca semua jamaah beserta tanda cocok tidaknya dengan kriteria. */
function _pkBaca_(krit) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  if (!sh || sh.getLastRow() < 2) return { sh: sh, n: 0, rows: [], acara: [], cocok: [] };
  var K = _paKolomJamaah_(sh), n = sh.getLastRow() - 1;
  var v = sh.getRange(2, 1, n, 5).getDisplayValues();
  var dap = sh.getRange(2, K.dap, n, 1).getDisplayValues();
  var acr = sh.getRange(2, K.acara, n, 1).getDisplayValues();
  var kolAktif = _kolKeaktifan_(sh, false).k, kId = _pkKolId_(sh);
  var ids = kId ? sh.getRange(2, kId, n, 1).getDisplayValues() : null;
  var sOrang = {}; krit.orang.forEach(function (x) { sOrang[x] = 1; });
  var aktif = kolAktif ? sh.getRange(2, kolAktif, n, 1).getDisplayValues() : null;
  function set(arr) { var o = {}; arr.forEach(function (x) { o[_paNorm_(x)] = 1; }); return o; }
  var sKel = set(krit.kelompok), sKat = set(krit.kategori), sDap = set(krit.dapukan);
  var sGen = {}; krit.gender.forEach(function (g) { sGen[_paNorm_(g).charAt(0)] = 1; });
  var adaKrit = !!(krit.kelompok.length || krit.kategori.length || krit.gender.length || krit.dapukan.length);
  var cocok = [];
  for (var i = 0; i < n; i++) {
    var nama = String(v[i][0] || '').trim(), ok = !!nama;
    if (ok && aktif && _tidakAktif_(aktif[i][0])) ok = false;
    var diOrang = !!sOrang[_pkKunciOrang_(ids && ids[i][0], nama)];
    if (ok && krit.mode === 'personal') ok = diOrang;
    else if (ok && krit.mode !== 'semua') {
      // Kriteria digabung dengan nama tambahan: ikut bila cocok kriteria ATAU dicentang namanya.
      var m = adaKrit;
      if (m && krit.kelompok.length && !sKel[_paNorm_(v[i][2])]) m = false;
      if (m && krit.kategori.length && !_paPecah_(v[i][3]).some(function (x) { return sKat[_paNorm_(x)]; })) m = false;
      if (m && krit.gender.length && !sGen[_paNorm_(v[i][4]).charAt(0)]) m = false;
      if (m && krit.dapukan.length && !_paPecah_(dap[i][0]).some(function (x) { return sDap[_paNorm_(x)]; })) m = false;
      ok = m || diOrang;
    }
    cocok.push(ok);
  }
  return { sh: sh, K: K, n: n, rows: v, acara: acr, cocok: cocok };
}

/** Nama acara khusus tidak boleh sama dengan acara rutin (Acuan Acara), agar peserta acara rutin tidak terhapus. */
function _pkCekNama_(namaAcara) {
  var k = _paNorm_(namaAcara);
  if (!k) throw new Error('Nama acara wajib diisi.');
  var bentrok = getAcuanAcaraList().some(function (a) { return _paNorm_(a.namaAcara) === k; }) ||
    getJadwalList().some(function (j) { return !/^KHUSUS-/.test(String(j.idAcara || '')) && _paNorm_(j.namaAcara) === k; });
  if (bentrok) throw new Error('Nama "' + namaAcara + '" sama dengan acara rutin di Acuan Acara. Pakai nama lain untuk acara khusus (misalnya tambahkan keterangan), agar peserta acara rutin tidak berubah.');
}

/** Kriteria tersimpan untuk satu acara khusus (null bila belum pernah diatur). */
function getPesertaKhusus(idAcara) {
  var s = PropertiesService.getScriptProperties().getProperty(_pkKunci_(idAcara));
  if (!s) return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}

/** Pratinjau: berapa jamaah aktif yang cocok. Tidak menulis apa pun. */
function hitungPesertaKhusus(krit) {
  var d = _pkBaca_(_pkBersihkan_(krit)), nama = [];
  for (var i = 0; i < d.n; i++) if (d.cocok[i]) nama.push(String(d.rows[i][0]).trim());
  return { jumlah: nama.length, contoh: nama.slice(0, 12) };
}

/**
 * Terapkan peserta: nama acara ditambahkan ke Acara Wajib jamaah yang cocok dan dilepas dari yang tidak cocok.
 * Bila nama acara diganti sejak terakhir diterapkan, nama lama ikut dilepas.
 */
function terapkanPesertaKhusus(idAcara, namaAcara, krit) {
  var kunci = _pkKunci_(idAcara);
  namaAcara = String(namaAcara || '').replace(/\s+/g, ' ').trim();
  _pkCekNama_(namaAcara);
  krit = _pkBersihkan_(krit);
  if (krit.mode === 'personal' && !krit.orang.length) throw new Error('Pilih minimal satu nama peserta.');
  if (krit.mode === 'kriteria' && !krit.kelompok.length && !krit.kategori.length && !krit.gender.length && !krit.dapukan.length && !krit.orang.length) {
    throw new Error('Pilih minimal satu kriteria peserta, atau pilih "Semua jamaah aktif".');
  }
  var lama = getPesertaKhusus(idAcara), namaLama = lama && lama.namaAcara && _paNorm_(lama.namaAcara) !== _paNorm_(namaAcara) ? lama.namaAcara : '';
  if (namaLama) { try { _pkCekNama_(namaLama); } catch (e) { namaLama = ''; } }

  // Pastikan nama acara ada di Master Acara Wajib (dipakai pilihan presensi).
  var master = getAllMasterData().acaraWajib || [];
  var namaKanon = namaAcara;
  master.forEach(function (m) { if (_paNorm_(m) === _paNorm_(namaAcara)) namaKanon = m; });
  if (namaKanon === namaAcara && !master.some(function (m) { return _paNorm_(m) === _paNorm_(namaAcara); })) addMasterData('AcaraWajib', namaAcara);

  var d = _pkBaca_(krit), kBaru = _paNorm_(namaKanon), kLama = _paNorm_(namaLama);
  var tambah = 0, lepas = 0, jumlah = 0, out = [], ubah = false;
  for (var i = 0; i < d.n; i++) {
    var asli = d.acara[i][0], list = _paPecah_(asli);
    var tanpa = list.filter(function (x) { var k = _paNorm_(x); return k !== kBaru && (!kLama || k !== kLama); });
    var punya = list.some(function (x) { return _paNorm_(x) === kBaru; });
    if (d.cocok[i]) { tanpa.push(namaKanon); jumlah++; if (!punya) tambah++; }
    else if (punya) lepas++;
    var baru = tanpa.join(', ');
    if (baru !== String(asli || '').trim()) ubah = true;
    out.push([baru !== String(asli || '').trim() ? baru : asli]);
  }
  if (ubah) d.sh.getRange(2, d.K.acara, d.n, 1).setValues(out);
  krit.namaAcara = namaKanon;
  PropertiesService.getScriptProperties().setProperty(kunci, JSON.stringify(krit));
  return { jumlah: jumlah, ditambah: tambah, dilepas: lepas, namaAcara: namaKanon };
}
