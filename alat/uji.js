// Uji cepat semua jalur utama terhadap server lokal (node alat/server-lokal.js).
const crypto = require('crypto');
const BASE = process.env.BASE || 'http://localhost:3000';
const KUNCI = process.env.KUNCI_PORTAL || 'kunci-uji-coba';
let gagal = 0;
async function rpc(f, ...a) {
  const r = await fetch(BASE + '/api/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ f, a }) });
  const j = await r.json();
  if (!j.ok) throw new Error(f + ': ' + j.e);
  return j.v;
}
function cek(nama, kondisi, info) { console.log((kondisi ? 'OK   ' : 'GAGAL') + ' ' + nama + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 160) : '')); if (!kondisi) gagal++; }
function tiket(app, d) {
  const b64 = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const isi = JSON.stringify({ a: app, u: d.u, n: d.n || '', r: d.r || '', x: d.x || '', exp: Date.now() + 120000, k: crypto.randomUUID() });
  const badan = b64(isi);
  return badan + '.' + b64(crypto.createHmac('sha256', KUNCI).update(badan).digest());
}
(async () => {
  let r = await fetch(BASE + '/'); let t = await r.text();
  cek('halaman utama', r.status === 200 && t.includes('google.script') && t.includes('getHalamanAdmin'));
  r = await fetch(BASE + '/exec?mode=operator'); t = await r.text();
  cek('halaman operator', r.status === 200 && t.includes('__vercel') && t.length > 100000);
  const token = await rpc('masukAdmin', 'rahasia123');
  cek('buat password admin', /^[a-f0-9-]{36}$/.test(token));
  const hal = await rpc('getHalamanAdmin', 'laptop', token);
  cek('halaman admin laptop', hal.length > 500000 && hal.includes('__vercel'));
  const halLogin = await rpc('getHalamanAdmin', 'hp', 'salah');
  cek('token salah -> halaman login', halLogin.includes('masukAdmin'));
  try { await rpc('masukAdmin', 'salah'); cek('password salah ditolak', false); } catch (e) { cek('password salah ditolak', /Password salah/.test(e.message)); }
  await rpc('addMasterData', 'Kelompok', 'Kelompok A');
  await rpc('addMasterData', 'Kelompok', 'Kelompok B');
  await rpc('addMasterData', 'AcaraWajib', 'Pengajian Umum');
  const m = await rpc('getAllMasterData');
  cek('master data', JSON.stringify(m).includes('Kelompok B'), m);
  for (const [nama, kel, g] of [['Ahmad', 'Kelompok A', 'Laki-laki'], ['Budi', 'Kelompok B', 'Laki-laki'], ['Citra', 'Kelompok A', 'Perempuan']]) {
    await rpc('saveDataJamaah', { nama, kelompok: kel, gender: g, tanggalLahir: '1990-05-17', acaraWajib: 'Pengajian Umum', kategori: 'Dewasa', status: 'Menikah', panggilan: nama.slice(0, 3) });
  }
  const list = await rpc('getJamaahList');
  cek('daftar jamaah', Array.isArray(list) && list.length === 3, list[0]);
  const pres = await rpc('getJamaahForPresensi', 'Pengajian Umum', '', '');
  cek('jamaah untuk presensi', JSON.stringify(pres).includes('Citra'), pres);
  const simpan = await rpc('simpanDataPresensiJam', { acara: 'Pengajian Umum', hari: 'Minggu', tanggal: '2026-12-06', jam: '19:30', tempat: 'Masjid', infaq1: 50000, infaq2: 0,
    data: [{ nama: 'Ahmad', kelompok: 'Kelompok A', status: 'Hadir' }, { nama: 'Budi', kelompok: 'Kelompok B', status: 'Ijin', keterangan: 'Sakit gigi' }, { nama: 'Citra', kelompok: 'Kelompok A', status: 'Alpha' }] });
  cek('simpan presensi', !!simpan, simpan);
  const st = await rpc('getStatusPresensiJam', 'Pengajian Umum', '2026-12-06', '19:30', 'Masjid');
  cek('baca presensi', JSON.stringify(st).includes('Hadir'), st);
  const lap = await rpc('getLaporanMultiBukanGiliran', { dims: ['kelompok'], filters: {} });
  cek('laporan', JSON.stringify(lap).includes('Kelompok A'), lap);
  const hari1 = await rpc('getDaftarHariPresensi');
  const hari2 = await rpc('getDaftarHariPresensi');
  cek('daftar hari presensi (cache)', JSON.stringify(hari1) === JSON.stringify(hari2) && hari1.length >= 1, hari1);
  const opts = await rpc('getLaporanFilterOptions');
  cek('filter laporan', !!opts, opts);
  // Akun operator + SSO
  const ak = await rpc('simpanAkunOperator', { username: 'op.a', nama: 'Operator A', kelompok: 'Kelompok A', password: 'sandi123' });
  cek('buat akun operator', ak && ak.ok, ak);
  const lo = await rpc('loginOperator', 'op.a', 'sandi123');
  cek('login operator', !!lo, lo);
  const sso = await rpc('masukSSOJamaah', tiket('jamaah', { u: 'pak.rt', n: 'Pak RT', r: 'admin' }));
  cek('SSO admin dari Portal', sso.jenis === 'admin' && !!sso.token, sso);
  const t2 = tiket('jamaah', { u: 'x', r: 'operator', x: 'op.a' });
  const sso2 = await rpc('masukSSOJamaah', t2);
  cek('SSO operator', sso2.jenis === 'operator', sso2);
  try { await rpc('masukSSOJamaah', t2); cek('tiket sekali pakai', false); } catch (e) { cek('tiket sekali pakai', /sudah dipakai/.test(e.message), e.message); }
  try { await rpc('masukSSOJamaah', tiket('keuangan', { u: 'x', r: 'admin' })); cek('tiket app lain ditolak', false); } catch (e) { cek('tiket app lain ditolak', /bukan untuk/.test(e.message)); }
  r = await fetch(BASE + '/exec?sso=' + encodeURIComponent(tiket('jamaah', { u: 'a', r: 'admin' })) + '&versi=hp'); t = await r.text();
  cek('halaman SSO', r.status === 200 && t.includes('masukSSOJamaah'));
  // Foto
  const png = 'data:image/png;base64,' + Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex').toString('base64');
  const foto = await rpc('uploadFotoJamaah', png, 'a.png', 'image/png');
  r = await fetch(foto.url.replace(/^https?:\/\/[^/]+/, BASE));
  cek('unggah & buka foto', r.status === 200 && r.headers.get('content-type') === 'image/png', foto);
  const dataUrl = await rpc('getFotoRaporDataUrl', [foto.url]);
  cek('foto rapor (data url)', String(dataUrl[foto.url] || '').startsWith('data:image/png'));
  // Paralel: 15 penulisan bersamaan tidak boleh saling timpa
  await Promise.all(Array.from({ length: 15 }, (_, i) => rpc('addMasterData', 'Kategori', 'Kat ' + i)));
  const m2 = await rpc('getAllMasterData');
  const kat = JSON.stringify(m2).match(/Kat \d+/g) || [];
  cek('15 tulis paralel tersimpan semua', new Set(kat).size === 15, kat.length);
  // Hapus jamaah (struktur berubah) lalu baca
  await rpc('hapusDataJamaah', 'Budi');
  const list2 = await rpc('getJamaahList');
  cek('hapus jamaah', list2.length === 2 && !JSON.stringify(list2).includes('Budi'));
  // Sesi otomatis (pemicu harian) + cron
  const so = await rpc('aturSesiOtomatis', true);
  cek('pasang sesi otomatis', so && so.aktif === true, so);
  r = await fetch(BASE + '/api/cron', { headers: { authorization: 'Bearer ' + (process.env.CRON_SECRET || '') } });
  const jc = await r.json();
  cek('cron harian', jc.ok && jc.dijalankan.includes('sesiOtomatisHarian'), jc);
  // Flutter API
  r = await fetch(BASE + '/exec?api=flutter&action=ping'); t = await r.text();
  cek('API flutter merespons JSON', /^\s*\{/.test(t), t.slice(0, 120));
  try { await rpc('_akunHash_', 'a', 'b'); cek('fungsi pribadi tak bisa dipanggil', false); } catch (e) { cek('fungsi pribadi tak bisa dipanggil', /not found/.test(e.message)); }
  console.log(gagal ? '\n' + gagal + ' UJI GAGAL' : '\nSEMUA UJI LULUS');
  process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); process.exit(1); });
