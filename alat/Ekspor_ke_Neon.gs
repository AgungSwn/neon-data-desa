/**
 * =====================================================================
 *  EKSPOR DATA KE NEON (sekali jalan)
 *  Tempel berkas ini sebagai file baru di proyek Apps Script LAMA
 *  (yang menempel di Google Sheets Aplikasi Jamaah), isi 2 baris di bawah,
 *  lalu jalankan fungsi  eksporKeNeon  dari editor.
 *
 *  Yang dikirim: semua sheet (isi + tanggal + angka) dan Properti Skrip
 *  (password admin, akun admin HP, token login, pengaturan).
 *  Data di Neon akan DIKOSONGKAN dulu, lalu diisi ulang. Aman dijalankan
 *  berulang kali (misal sekali untuk uji coba, sekali lagi saat pindah).
 * =====================================================================
 */
var NEON_ALAMAT = 'https://GANTI-DENGAN-ALAMAT-APLIKASI.vercel.app';
var NEON_KUNCI  = 'GANTI-DENGAN-IMPOR_KUNCI-YANG-SAMA-DI-VERCEL';

var EKSPOR_BLOK_ = 2000;          // baris dibaca per putaran
var EKSPOR_MAKS_BYTE_ = 2500000;  // ukuran maksimal sekali kirim (~2,5 MB)

function eksporKeNeon() {
  if (/GANTI/.test(NEON_ALAMAT) || /GANTI/.test(NEON_KUNCI)) throw new Error('Isi dulu NEON_ALAMAT dan NEON_KUNCI di bagian atas berkas ini.');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var mulai = Date.now();
  _eksporKirim_({ aksi: 'mulai', kosongkan: true });
  var ringkas = [];
  ss.getSheets().forEach(function (sh, urutan) {
    var nama = sh.getName(), lr = sh.getLastRow(), lc = sh.getLastColumn();
    var meta = { teks: [] };
    if (lr >= 1 && lc >= 1) {
      var fmt = sh.getRange(Math.min(lr, 2), 1, 1, lc).getNumberFormats()[0];
      fmt.forEach(function (f, i) { if (f === '@') meta.teks.push(i + 1); });
    }
    if (lr < 1 || lc < 1) {
      _eksporKirim_({ aksi: 'lembar', nama: nama, urutan: urutan, meta: meta, mulai: 1, baris: [] });
      ringkas.push(nama + ': 0 baris');
      return;
    }
    var antre = [], ukuran = 0, awalAntre = 1;
    function kirimAntre() {
      if (!antre.length) return;
      _eksporKirim_({ aksi: 'lembar', nama: nama, urutan: urutan, meta: meta, mulai: awalAntre, baris: antre });
      antre = []; ukuran = 0;
    }
    for (var r = 1; r <= lr; r += EKSPOR_BLOK_) {
      var n = Math.min(EKSPOR_BLOK_, lr - r + 1);
      var rg = sh.getRange(r, 1, n, lc), v = rg.getValues(), d = rg.getDisplayValues();
      for (var i = 0; i < n; i++) {
        var baris = _eksporBaris_(v[i], d[i]);
        var json = JSON.stringify(baris);
        if (antre.length && ukuran + json.length > EKSPOR_MAKS_BYTE_) kirimAntre();
        if (!antre.length) awalAntre = r + i;
        antre.push(baris); ukuran += json.length + 1;
      }
    }
    kirimAntre();
    ringkas.push(nama + ': ' + lr + ' baris');
    Logger.log('Terkirim: ' + nama + ' (' + lr + ' baris)');
  });
  var props = PropertiesService.getScriptProperties().getProperties();
  _eksporKirim_({ aksi: 'properti', data: props });
  var h = _eksporKirim_({ aksi: 'selesai' });
  Logger.log('SELESAI dalam ' + Math.round((Date.now() - mulai) / 1000) + ' detik.');
  Logger.log('Di Google Sheets  : ' + ringkas.join(' | '));
  Logger.log('Tersimpan di Neon : ' + (h.lembar || []).map(function (x) { return x.nama + ': ' + x.baris + ' baris'; }).join(' | '));
  Logger.log('Properti skrip terkirim: ' + Object.keys(props).length);
}

function _eksporSel_(v, d) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return d;
    if (v.getFullYear() < 1900) return d;            // sel jam saja (mis. 19:30) -> disimpan sebagai teks
    return { d: v.toISOString(), f: d };
  }
  if (typeof v === 'number') return String(v) === d ? v : { n: v, f: d };
  if (typeof v === 'boolean') return v;
  return String(v);
}
function _eksporBaris_(v, d) {
  var out = [];
  for (var j = 0; j < v.length; j++) out.push(_eksporSel_(v[j], d[j]));
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}
function _eksporKirim_(obj) {
  var url = NEON_ALAMAT.replace(/\/+$/, '') + '/api/impor';
  for (var coba = 1; coba <= 3; coba++) {
    var r = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(obj),
      headers: { 'x-kunci-impor': NEON_KUNCI }, muteHttpExceptions: true
    });
    var kode = r.getResponseCode(), teks = r.getContentText();
    var j = null; try { j = JSON.parse(teks); } catch (e) {}
    if (kode === 200 && j && j.ok) return j;
    if (coba === 3 || kode === 401 || kode === 403) throw new Error('Gagal kirim (' + kode + '): ' + (j && j.e || teks.slice(0, 300)));
    Utilities.sleep(2000 * coba);
  }
}
