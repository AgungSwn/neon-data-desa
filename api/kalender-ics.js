'use strict';
// Kalender kegiatan dalam bentuk iCalendar (/kalender.ics) untuk dipasang di kalender HP, lengkap dengan alarm.
// Isi = 3 siklus bulan mulai bulan ini.  ?kecuali=Nama A|Nama B : acara yang tidak ikut.  ?unduh=1 : sebagai berkas.
const { jalankan } = require('../lib/mesin');
const { alamatDasar } = require('../lib/http');

const ALARM_MENIT = 60;
// Jam perkiraan untuk sebutan waktu; dipakai hanya untuk menentukan kapan alarm berbunyi.
const SEBUTAN = [[/subuh/i, '04.30'], [/pagi/i, '08.00'], [/siang|dzuhur|dhuhur/i, '12.00'], [/sore|ashar/i, '15.30'], [/magh?rib/i, '18.00'], [/isya|malam/i, '19.30']];

const aman = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const waktuUtc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
// Baris iCalendar maksimal 75 byte; sambungannya diawali spasi.
function lipat(baris) {
  const hasil = []; let kini = '', n = 0;
  for (const c of baris) {
    const b = Buffer.byteLength(c);
    if (n + b > 74) { hasil.push(kini); kini = ' '; n = 1; }
    kini += c; n += b;
  }
  return hasil.concat(kini).join('\r\n');
}
function jamAcara(w) {
  const m = /^(\d{1,2})[.:](\d{2})/.exec(w) || /^(\d{2})\.(\d{2})/.exec((SEBUTAN.find(([re]) => re.test(w)) || [])[1] || '');
  return m ? m[1].padStart(2, '0') + ':' + m[2] : null;
}

function buatIcs(acara, sekarang) {
  const b = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Desa Candi Badut//Kalender Kegiatan//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Kegiatan Desa Candi Badut', 'X-WR-TIMEZONE:Asia/Jakarta', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H'];
  const uid = new Map();
  acara.forEach((a) => {
    const jam = jamAcara(a.waktu || ''), mansuh = /^dimansuh/i.test(a.keterangan || '');
    const dasar = a.tanggal + '-' + (a.nama + '-' + (a.waktu || '')).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const ke = (uid.get(dasar) || 0) + 1; uid.set(dasar, ke);
    const ket = [['Waktu', a.waktu], ['Materi', a.materi], ['Keterangan', a.keterangan], ['MC', a.mc], ['Pemateri', a.pemateri], ['Nasehat Pengisian', a.pengisian], ['Nasehat Akhir', a.akhir]]
      .filter((x) => x[1]).map((x) => x[0] + ': ' + x[1]).join('\n');
    b.push('BEGIN:VEVENT', 'UID:' + dasar + (ke > 1 ? '-' + ke : '') + '@kalender-desa-candi-badut', 'DTSTAMP:' + waktuUtc(sekarang));
    if (jam) b.push('DTSTART:' + waktuUtc(new Date(a.tanggal + 'T' + jam + ':00+07:00')), 'DURATION:PT2H');
    else b.push('DTSTART;VALUE=DATE:' + a.tanggal.replace(/-/g, ''));
    b.push('SUMMARY:' + aman((mansuh ? 'DIMANSUH: ' : '') + a.nama + (a.waktu ? ' (' + a.waktu + ')' : '')));
    if (a.tempat) b.push('LOCATION:' + aman(a.tempat));
    if (ket) b.push('DESCRIPTION:' + aman(ket));
    // Acara yang dimansuh tetap terlihat, tetapi tanpa alarm.
    if (mansuh) { b.push('STATUS:CANCELLED', 'END:VEVENT'); return; }
    // Acara tanpa jam dimulai pukul 00.00, jadi pengingatnya pukul 07.00 pagi hari itu.
    b.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:' + (jam ? '-PT' + ALARM_MENIT + 'M' : 'PT7H'), 'DESCRIPTION:' + aman(a.nama), 'END:VALARM', 'END:VEVENT');
  });
  b.push('END:VCALENDAR');
  return b.map(lipat).join('\r\n') + '\r\n';
}

module.exports = async (req, res) => {
  const base = alamatDasar(req), q = new URL(req.url, base).searchParams;
  try {
    const ambil = async (...a) => (await jalankan('getKalenderKegiatan', a, { baseUrl: base })).v;
    const siklus = [await ambil()];
    for (let i = 1; i < 3; i++) {
      const d = new Date(siklus[0].tahun, siklus[0].bulan - 1 + i, 1);
      siklus.push(await ambil(d.getMonth() + 1, d.getFullYear()));
    }
    const kecuali = new Set(String(q.get('kecuali') || '').toLowerCase().split('|').map((s) => s.trim()).filter(Boolean));
    const acara = [].concat(...siklus.map((s) => s.acara)).filter((a) => !kecuali.has(a.nama.toLowerCase()));
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=900');
    res.setHeader('Content-Disposition', (q.get('unduh') ? 'attachment' : 'inline') + '; filename="kegiatan-desa-candi-badut.ics"');
    res.end(buatIcs(acara, new Date()));
  } catch (e) {
    console.error('[kalender-ics]', e);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Kalender belum bisa dibuat. Coba lagi sebentar.');
  }
};
module.exports.buatIcs = buatIcs;
