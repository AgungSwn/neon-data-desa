/**
 * =====================================================================
 *  PENYESUAIAN VERSI VERCEL + NEON
 *  Berkas ini dimuat PALING AKHIR, jadi fungsi di sini menggantikan fungsi
 *  bernama sama di Code.gs. Hanya fungsi yang dulu memakai Google Drive.
 *  Foto & berkas sekarang disimpan di tabel "berkas" (database Neon) dan
 *  dibuka lewat alamat  https://ALAMAT-APLIKASI/berkas/ID
 * =====================================================================
 */

function _urlBerkas_(id) { return __BASE_URL__ + '/berkas/' + id; }

function uploadFotoJamaah(dataUrl, namaFile, mimeType) {
  if (!dataUrl || typeof dataUrl !== 'string') throw new Error('File foto belum dipilih.');
  var match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([\s\S]+)$/i);
  if (!match) throw new Error('Format foto harus JPG, PNG, WEBP, atau GIF.');
  var b64 = match[2].replace(/\s+/g, '');
  if (b64.length * 0.75 > 5 * 1024 * 1024) throw new Error('Ukuran foto maksimal 5 MB.');
  var type = match[1].toLowerCase();
  var ext = type.indexOf('jpeg') !== -1 ? 'jpg' : type.split('/')[1];
  var safeName = String(namaFile || 'foto-jamaah').replace(/[^a-zA-Z0-9._-]/g, '_') || ('foto-jamaah.' + ext);
  var id = __simpanBerkas('Foto Jamaah Desa Candi Badut', safeName, type, b64, false);
  return { url: _urlBerkas_(id), fileId: id };
}

/**
 * Dulu: HTML diubah jadi PDF oleh Google. Di Vercel tidak ada pengubah PDF gratis,
 * jadi halaman cetak disimpan sebagai HTML yang langsung membuka jendela "Cetak".
 * Di HP pilih "Simpan sebagai PDF" pada jendela cetak.
 */
function simpanCetakPdfDrive(html, namaFile) {
  html = String(html || '');
  if (!html || html.length > 3 * 1024 * 1024) throw new Error('Isi cetak tidak valid.');
  var nama = String(namaFile || 'Cetak').replace(/[\\\/:*?"<>|]/g, '').replace(/\.pdf$/i, '').slice(0, 150);
  var dok = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + nama.replace(/[<&]/g, '') + '</title></head><body>' + html +
    '<script>window.addEventListener("load",function(){setTimeout(function(){try{window.print();}catch(e){}},600);});</script></body></html>';
  var b64 = Utilities.base64Encode(Utilities.newBlob(dok).getBytes());
  var id = __simpanBerkas('Cetak Jadwal & Petugas', nama + '.html', 'text/html; charset=utf-8', b64, true);
  return { id: id, nama: nama + '.pdf', lihat: _urlBerkas_(id), unduh: _urlBerkas_(id) };
}

function simpanGambarRaporDrive(dataUrl, namaFile, folderNama) {
  var m = String(dataUrl || '').match(/^data:(image\/jpeg|application\/pdf);base64,([\s\S]+)$/i);
  if (!m) throw new Error('File rapor tidak valid.');
  var tipe = m[1].toLowerCase(), pdf = tipe === 'application/pdf';
  var b64 = m[2].replace(/\s+/g, '');
  if (b64.length * 0.75 > 10 * 1024 * 1024) throw new Error('File terlalu besar.');
  var nama = String(namaFile || 'Rapor Kehadiran').replace(/[\\\/:*?"<>|]/g, '').replace(/\.(jpe?g|pdf)$/i, '').slice(0, 150) + (pdf ? '.pdf' : '.jpg');
  var folderName = String(folderNama || 'Rapor Kehadiran Jamaah').replace(/[\\\/:*?"<>|]/g, '').slice(0, 80) || 'Rapor Kehadiran Jamaah';
  var id = __simpanBerkas(folderName, nama, tipe, b64, true);
  return { id: id, nama: nama, lihat: _urlBerkas_(id), unduh: _urlBerkas_(id) + '?unduh=1' };
}
