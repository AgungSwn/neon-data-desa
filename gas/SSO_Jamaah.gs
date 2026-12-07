/**
 * MASUK LEWAT PORTAL (Aplikasi Jamaah)
 * Butuh file SSO_Portal.gs (kunci sama dengan Portal).
 * Link dari portal: URL_WEB_APP/exec?sso=TIKET&versi=hp|laptop
 *   - peran "admin"    -> masuk halaman admin (HP / laptop) tanpa password
 *   - peran "operator" -> masuk halaman operator dengan akun operator yang ditunjuk
 */
function masukSSOJamaah(tiket) {
  var d = _ssoPeriksa_(tiket, 'jamaah');
  if (d.r === 'admin') return { jenis: 'admin', token: _buatTokenAdmin_(), nama: d.n || d.u };
  if (d.r === 'operator') {
    var a = _akunCari_(d.x);
    if (!a) throw new Error('Akun operator "' + d.x + '" tidak ada di Aplikasi Jamaah. Periksa akun di Portal.');
    if (!a.aktif) throw new Error('Akun operator "' + d.x + '" dinonaktifkan.');
    try { _tokenBersihkan_(); } catch (e) {}
    var token = Utilities.getUuid();
    _tokenSimpan_(token, { u: a.username, exp: Date.now() + AKUN_OP_HARI_ * 86400000 });
    try { _akunSheet_(false).getRange(a.baris, 8).setValue(new Date()); } catch (e) {}
    return { jenis: 'operator', token: token, nama: a.nama || a.username };
  }
  throw new Error('Peran Jamaah tidak dikenal: ' + d.r);
}

function halamanSSOJamaah_(tiket, versi) {
  var html = '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">' +
    '<style>html,body{margin:0;height:100%;background:#eef3f5;font-family:system-ui,-apple-system,Segoe UI,sans-serif}' +
    '.m{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#1d3e4f}' +
    '.b{width:34px;height:34px;border:4px solid #d6e4ea;border-top-color:#3a6e87;border-radius:50%;animation:p .8s linear infinite}' +
    '@keyframes p{to{transform:rotate(360deg)}}.t{font-weight:700}.e{color:#9b1c1c;max-width:320px;text-align:center}</style></head>' +
    '<body><div class="m"><div class="b"></div><div class="t">Masuk lewat Portal...</div></div><script>(function(){' +
    'var tiket=' + JSON.stringify(String(tiket || '')) + ',versi=' + JSON.stringify(versi === 'hp' || versi === 'laptop' ? versi : '') + ';' +
    'if(!versi)versi=(/Android|iPhone|iPod|Mobile/i.test(navigator.userAgent)||Math.min(screen.width,screen.height)<700)?"hp":"laptop";' +
    'function tulis(h){document.open();document.write(h);document.close();}' +
    'function gagal(e){document.querySelector(".m").innerHTML="<div class=\\"t\\">Gagal masuk</div><div class=\\"e\\">"+String(e&&e.message||e)+"</div>";}' +
    // Halaman dimuat ulang (tiket sudah terpakai): lanjutkan dengan login yang tersimpan di perangkat ini.
    'function cadangan(e){var j="",t="";try{j=localStorage.getItem("ssoJenisJamaah")||"";t=j==="admin"?localStorage.getItem("tokenAdmin"):localStorage.getItem("opTokenLogin");}catch(x){}' +
      'if(/sudah dipakai|kedaluwarsa/i.test(String(e&&e.message||e))&&t){if(j==="admin")google.script.run.withSuccessHandler(tulis).withFailureHandler(gagal).getHalamanAdmin(versi,t);' +
      'else google.script.run.withSuccessHandler(tulis).withFailureHandler(gagal).getHalamanOperator();return;}gagal(e);}' +
    'google.script.run.withFailureHandler(cadangan).withSuccessHandler(function(r){try{localStorage.setItem("ssoJenisJamaah",r.jenis);}catch(e){}' +
      'if(r.jenis==="admin"){try{localStorage.setItem("tokenAdmin",r.token);localStorage.setItem("versiAdmin",versi);}catch(e){}' +
        'google.script.run.withSuccessHandler(tulis).withFailureHandler(gagal).getHalamanAdmin(versi,r.token);}' +
      'else{try{localStorage.setItem("opTokenLogin",r.token);}catch(e){}' +
        'google.script.run.withSuccessHandler(tulis).withFailureHandler(gagal).getHalamanOperator();}' +
    '}).masukSSOJamaah(tiket);})();</script></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Aplikasi Jamaah')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
