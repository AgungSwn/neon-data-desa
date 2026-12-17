'use strict';
// Tag agar halaman bisa dipasang sebagai aplikasi (PWA): manifest, ikon, warna, service worker.
// Berkasnya ada di folder public/ (manifest.webmanifest, sw.js, offline.html, ikon/).
const WARNA = '#2F6FED';
const NAMA = "Jamaah";
// Halaman operator (?mode=operator) memakai manifest sendiri, supaya ikon yang dipasang
// di layar utama HP membuka halaman OPERATOR, bukan halaman admin data jamaah.
const NAMA_OPERATOR = "Operator Jamaah";
// Ikon operator berwarna magenta (folder public/ikon-operator/) agar mudah dibedakan dari ikon admin.
const WARNA_OPERATOR = '#D6249F';
const tagPwaUntuk = (operator) => '<link rel="manifest" href="' + (operator ? '/manifest-operator.webmanifest' : '/manifest.webmanifest') + '">' +
  (operator
    ? '<link rel="icon" type="image/png" sizes="192x192" href="/ikon-operator/ikon-192.png"><link rel="icon" type="image/svg+xml" href="/ikon-operator/ikon.svg"><link rel="icon" type="image/png" sizes="32x32" href="/ikon-operator/favicon-32.png">' +
      '<link rel="apple-touch-icon" href="/ikon-operator/apple-touch-icon.png">'
    : '<link rel="icon" type="image/png" sizes="192x192" href="/ikon/ikon-192.png"><link rel="icon" type="image/svg+xml" href="/ikon/ikon.svg"><link rel="icon" type="image/png" sizes="32x32" href="/favicon.png">' +
      '<link rel="apple-touch-icon" href="/ikon/apple-touch-icon.png">') +
  '<meta name="theme-color" content="' + (operator ? WARNA_OPERATOR : WARNA) + '"><meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="' + (operator ? NAMA_OPERATOR : NAMA) + '">' +
  '<meta name="apple-mobile-web-app-status-bar-style" content="default">' +
  // Gambar pratinjau link di WhatsApp (judul tetap diambil dari <title>, jadi link sesi tetap memakai nama acara)
  '<meta property="og:type" content="website"><meta property="og:image" content="https://aplikasi-jamaah-two.vercel.app/' + (operator ? 'ikon-operator' : 'ikon') + '/ikon-512.png">' +
  '<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="512"><meta property="og:image:height" content="512">' +
  '<script>if("serviceWorker"in navigator&&window.top===window.self)window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){});});</script>';
const tagPwa = tagPwaUntuk(false);
module.exports = { tagPwa, tagPwaUntuk };
