'use strict';
// Tag agar halaman bisa dipasang sebagai aplikasi (PWA): manifest, ikon, warna, service worker.
// Berkasnya ada di folder public/ (manifest.webmanifest, sw.js, offline.html, ikon/).
const WARNA = '#2F6FED';
const NAMA = "Jamaah";
const tagPwa = '<link rel="manifest" href="/manifest.webmanifest">' +
  '<link rel="icon" type="image/svg+xml" href="/ikon/ikon.svg"><link rel="icon" type="image/png" sizes="32x32" href="/favicon.png">' +
  '<link rel="apple-touch-icon" href="/ikon/apple-touch-icon.png">' +
  '<meta name="theme-color" content="' + WARNA + '"><meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="' + NAMA + '">' +
  '<meta name="apple-mobile-web-app-status-bar-style" content="default">' +
  // Gambar pratinjau link di WhatsApp (judul tetap diambil dari <title>, jadi link sesi tetap memakai nama acara)
  '<meta property="og:type" content="website"><meta property="og:image" content="https://aplikasi-jamaah-two.vercel.app/ikon/ikon-512.png">' +
  '<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="512"><meta property="og:image:height" content="512">' +
  '<script>if("serviceWorker"in navigator&&window.top===window.self)window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){});});</script>';
module.exports = { tagPwa };
