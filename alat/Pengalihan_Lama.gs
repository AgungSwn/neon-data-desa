/**
 * =====================================================================
 *  PENGALIHAN DARI APPS SCRIPT LAMA KE ALAMAT BARU (Vercel)
 *  Pasang di proyek Apps Script LAMA setelah data dipindah, supaya:
 *   - link lama (bookmark, link sesi di WhatsApp) membuka aplikasi baru;
 *   - aplikasi Flutter tetap jalan tanpa diubah (permintaan diteruskan).
 *
 *  Langkah:
 *   1. Di Code.gs lama, ganti nama  function doGet(e)  menjadi  function doGetLama(e)
 *      dan  function doPost(e)  menjadi  function doPostLama(e).
 *   2. Tambahkan berkas ini, isi ALAMAT_BARU.
 *   3. Terapkan > Kelola deployment > ikon pensil > Versi: Versi baru > Terapkan.
 * =====================================================================
 */
var ALAMAT_BARU = 'https://GANTI-DENGAN-ALAMAT-APLIKASI.vercel.app/exec';

function doGet(e) {
  var q = e && e.queryString ? '?' + e.queryString : '';
  var url = ALAMAT_BARU + q;
  if (e && e.parameter && e.parameter.api === 'flutter') {
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    return ContentService.createTextOutput(r.getContentText()).setMimeType(ContentService.MimeType.JSON);
  }
  var aman = url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return HtmlService.createHtmlOutput(
    '<div style="font-family:system-ui,sans-serif;text-align:center;padding:40px 16px">' +
    '<h2 style="color:#0a5655">Aplikasi Jamaah sudah pindah alamat</h2>' +
    '<p>Silakan buka alamat baru dan simpan sebagai bookmark.</p>' +
    '<p><a href="' + aman + '" target="_top" style="display:inline-block;padding:14px 22px;background:#0f7a78;color:#fff;border-radius:12px;text-decoration:none;font-weight:700">Buka Aplikasi Jamaah</a></p>' +
    '</div><script>try{window.top.location.replace(' + JSON.stringify(url) + ');}catch(e){}</script>'
  ).setTitle('Aplikasi Jamaah pindah alamat')
   .addMetaTag('viewport', 'width=device-width, initial-scale=1')
   .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  var r = UrlFetchApp.fetch(ALAMAT_BARU, {
    method: 'post', muteHttpExceptions: true,
    contentType: (e && e.postData && e.postData.type) || 'application/json',
    payload: (e && e.postData && e.postData.contents) || ''
  });
  return ContentService.createTextOutput(r.getContentText()).setMimeType(ContentService.MimeType.JSON);
}
