/**
 * KALENDER KEGIATAN (halaman umum tanpa login: public/kalender/index.html).
 * Isinya sama dengan List Sebulan, tetapi hanya membaca: tidak menulis ke JadwalAcara.
 * Tanpa bulan/tahun = siklus yang memuat hari ini.
 */
function getKalenderKegiatan(bulan, tahun) {
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var f = function (d) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); };
  var hariIni = f(new Date()), b = Number(bulan), t = Number(tahun);
  if (!b || !t) {
    t = Number(hariIni.slice(0, 4)); b = Number(hariIni.slice(5, 7));
    // Tanggal sebelum Minggu Ke-1 masih termasuk siklus bulan sebelumnya.
    if (hariIni < f(_awalMingguPertama_(t, b - 1))) { b--; if (!b) { b = 12; t--; } }
  }
  if (b % 1 || t % 1 || b < 1 || b > 12 || t < 2026 || t > Number(hariIni.slice(0, 4)) + 2) throw new Error('Bulan ini belum tersedia di kalender.');
  var akhir = _awalMingguPertama_(t, b);
  akhir = new Date(akhir.getFullYear(), akhir.getMonth(), akhir.getDate() - 1);
  var acara = _jadwalSiklus_(b, t, false).filter(function (x) { return x.tanggal && x.namaAcara; }).map(function (x) {
    return {
      tanggal: x.tanggal, nama: sesiTeks_(x.namaAcara), waktu: _jamKalender_(x.waktu), tempat: sesiTeks_(x.tempat),
      materi: sesiTeks_(x.materi), keterangan: sesiTeks_(x.keterangan), khusus: /^KHUSUS-/.test(String(x.idAcara || '')),
      mc: sesiTeks_(x.mc), pemateri: sesiTeks_(x.mubalegh), pengisian: sesiTeks_(x.pengisian1), akhir: sesiTeks_(x.nasehatAkhir)
    };
  });
  // Senin & Jumat yang kosong = Sambung Kelompok. Hanya ditampilkan di kalender, tidak masuk JadwalAcara.
  var terisi = {};
  acara.forEach(function (x) { terisi[x.tanggal] = true; });
  for (var d = _awalMingguPertama_(t, b - 1); d <= akhir; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if ((d.getDay() === 1 || d.getDay() === 5) && !terisi[f(d)]) {
      acara.push({ tanggal: f(d), nama: 'Sambung Kelompok', waktu: 'Maghrib', tempat: 'Masjid kelompok masing-masing' });
    }
  }
  return {
    bulan: b, tahun: t, hariIni: hariIni, awal: f(_awalMingguPertama_(t, b - 1)), akhir: f(akhir),
    // Nama untuk pilihan alarm: acara rutin tetap ada walau bulan ini sudah lewat, karena bulan depan ada lagi.
    nama: acara.filter(function (x) { return !x.khusus || String(x.tanggal) >= hariIni; }).map(function (x) { return x.nama; }),
    acara: acara.filter(function (x) { return String(x.tanggal) >= hariIni; })   // yang sudah lewat tidak ditampilkan
  };
}
/** Jam yang tersimpan sebagai angka (16 atau 16.3) ditulis lagi menjadi 16.00 / 16.30. */
function _jamKalender_(v) {
  return typeof v === 'number' ? ('0' + v.toFixed(2)).slice(-5) : sesiTeks_(v);
}
