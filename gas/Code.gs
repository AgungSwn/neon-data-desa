function doGet(e) {
  // MASUK LEWAT PORTAL (?sso=TIKET) — lihat file SSO_Jamaah.gs
  if (e && e.parameter && e.parameter.sso && typeof halamanSSOJamaah_ === 'function') return halamanSSOJamaah_(e.parameter.sso, e.parameter.versi);
  // API khusus Flutter. Routing ini ditempatkan paling awal agar
  // halaman web lama (Index dan Index_Operator) tetap berjalan seperti biasa.
  if (e && e.parameter && e.parameter.api === 'flutter') {
    return apiFlutterDoGet_(e);
  }
  // TAMBAHAN: link sesi (?mode=operator&s=TOKEN) memakai nama acara sebagai judul halaman,
  // sehingga pratinjau link di WhatsApp menampilkan nama acara. Baris di bawahnya tidak diubah.
  if (e && e.parameter && e.parameter.mode === 'operator' && e.parameter.s) {
    var judulLinkSesi = _judulLinkSesi_(e.parameter.s);
    if (judulLinkSesi) {
      return HtmlService.createHtmlOutputFromFile('Index_Operator')
          .setTitle(judulLinkSesi)
          .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
  }

  // Halaman khusus operator:
  // URL_WEB_APP/exec?mode=operator
  if (e && e.parameter && e.parameter.mode === 'operator') {
    return HtmlService.createHtmlOutputFromFile('Index_Operator')
        .setTitle('Operator Data Jamaah & Presensi')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  // Admin versi HP / laptop bisa dibuka langsung:
  //   URL_WEB_APP/exec?mode=hp      -> versi HP
  //   URL_WEB_APP/exec?mode=laptop  -> versi laptop
  if (e && e.parameter && (e.parameter.mode === 'hp' || e.parameter.mode === 'laptop')) {
    var hp = e.parameter.mode === 'hp';
    return HtmlService.createHtmlOutput(halamanPemilihVersi_(hp ? 'hp' : 'laptop'))
        .setTitle(hp ? 'Admin Jamaah' : 'Aplikasi Jamaah')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  // Halaman utama: URL_WEB_APP/exec
  // Halaman pemilih kecil: dibuka dari HP -> versi HP, dari laptop -> versi laptop.
  return HtmlService.createHtmlOutput(halamanPemilihVersi_())
      .setTitle('Aplikasi Jamaah')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Halaman pemilih versi (sangat kecil). Pilihan pengguna diingat di perangkat
 * (tombol "Versi HP" / "Versi laptop"); bila belum pernah memilih, dilihat dari jenis perangkat.
 */
function halamanPemilihVersi_(paksa) {
  return '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">' +
    '<style>html,body{margin:0;height:100%;background:#eef3f2;font-family:system-ui,-apple-system,Segoe UI,sans-serif}' +
    '.m{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#0a5655}' +
    '.b{width:34px;height:34px;border:4px solid #cfe3e0;border-top-color:#0f7a78;border-radius:50%;animation:p .8s linear infinite}' +
    '@keyframes p{to{transform:rotate(360deg)}}.t{font-weight:700;letter-spacing:.3px}.e{color:#9b1c1c;max-width:300px;text-align:center}</style></head>' +
    '<body><div class="m"><div class="b"></div><div class="t">Memuat Aplikasi Jamaah...</div></div><script>' +
    '(function(){var p=' + (paksa ? JSON.stringify(paksa) : 'null') + ',tk="";try{if(!p)p=localStorage.getItem("versiAdmin");tk=localStorage.getItem("tokenAdmin")||sessionStorage.getItem("tokenAdmin")||"";}catch(e){}' +
    'var hp=p?p==="hp":(/Android|iPhone|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent)||Math.min(screen.width,screen.height)<600);' +
    'function tulis(h){document.open();document.write(h);document.close();}' +
    'function gagal(e){document.querySelector(".m").innerHTML="<div class=\\"t\\">Gagal memuat aplikasi</div><div class=\\"e\\">"+String(e&&e.message||e)+"</div><div>Periksa koneksi, lalu muat ulang halaman.</div>";}' +
    'google.script.run.withSuccessHandler(tulis).withFailureHandler(gagal).getHalamanAdmin(hp?"hp":"laptop",tk);})();' +
    '</script></body></html>';
}

/** Isi halaman admin: "hp" = Index_HP, selain itu = Index (laptop). */
function getHalamanAdmin(versi, token) {
  versi = versi === 'hp' ? 'hp' : 'laptop';
  if (!_tokenAdminSah_(token)) return halamanMasukAdmin_(versi);
  return HtmlService.createHtmlOutputFromFile(versi === 'hp' ? 'Index_HP' : 'Index').getContent();
}

// =====================================================================
// PASSWORD ADMIN
// Password disimpan sebagai sidik (SHA-256) di Properti Skrip, bukan teks asli.
// Setelah masuk, perangkat menyimpan token (berlaku 90 hari) agar tidak perlu
// mengetik password setiap kali. Ganti password = semua perangkat keluar.
// Halaman operator (?mode=operator) TIDAK memakai password ini.
// =====================================================================
var ADMIN_TOKEN_HARI_ = 90;
function _sidikPw_(pw) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'candibadut|' + String(pw), Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function _tokenAdminSah_(token) {
  token = String(token || '');
  if (!/^[a-f0-9-]{20,}$/i.test(token)) return false;
  var props = PropertiesService.getScriptProperties();
  var exp = Number(props.getProperty('tokAdmin_' + token) || 0);
  if (!exp) return false;
  if (exp < Date.now()) { props.deleteProperty('tokAdmin_' + token); return false; }
  return true;
}
function _buatTokenAdmin_() {
  var props = PropertiesService.getScriptProperties(), semua = props.getProperties(), kini = Date.now();
  Object.keys(semua).forEach(function (k) { if (k.indexOf('tokAdmin_') === 0 && Number(semua[k]) < kini) props.deleteProperty(k); });
  var t = Utilities.getUuid();
  props.setProperty('tokAdmin_' + t, String(kini + ADMIN_TOKEN_HARI_ * 864e5));
  return t;
}
function _hapusSemuaTokenAdmin_() {
  var props = PropertiesService.getScriptProperties(), semua = props.getProperties();
  Object.keys(semua).forEach(function (k) { if (k.indexOf('tokAdmin_') === 0) props.deleteProperty(k); });
}
/** Masuk. Bila password belum pernah dibuat, password ini menjadi password admin. */
function masukAdmin(pw) {
  pw = String(pw || '');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var props = PropertiesService.getScriptProperties(), sidik = props.getProperty('PW_ADMIN_SIDIK');
    if (!sidik) {
      if (pw.length < 4) throw new Error('Password minimal 4 karakter.');
      props.setProperty('PW_ADMIN_SIDIK', _sidikPw_(pw));
      return _buatTokenAdmin_();
    }
    if (_sidikPw_(pw) !== sidik) { Utilities.sleep(800); throw new Error('Password salah.'); }
    return _buatTokenAdmin_();
  } finally { lock.releaseLock(); }
}
function sudahAdaPasswordAdmin() { return !!PropertiesService.getScriptProperties().getProperty('PW_ADMIN_SIDIK'); }
/** Ganti password. Semua perangkat lain otomatis keluar; perangkat ini dapat token baru. */
function gantiPasswordAdmin(lama, baru) {
  var props = PropertiesService.getScriptProperties();
  if (_sidikPw_(lama) !== props.getProperty('PW_ADMIN_SIDIK')) { Utilities.sleep(800); throw new Error('Password lama salah.'); }
  if (String(baru || '').length < 4) throw new Error('Password baru minimal 4 karakter.');
  props.setProperty('PW_ADMIN_SIDIK', _sidikPw_(baru));
  _hapusSemuaTokenAdmin_();
  return _buatTokenAdmin_();
}
function keluarAdmin(token) {
  if (token) PropertiesService.getScriptProperties().deleteProperty('tokAdmin_' + String(token));
  return true;
}
function halamanMasukAdmin_(versi) {
  var baru = !sudahAdaPasswordAdmin();
  return '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">' +
    '<title>Masuk · Aplikasi Jamaah</title><style>' +
    'html,body{margin:0;min-height:100%;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:linear-gradient(160deg,#063c3d,#0f7a78)}' +
    '.w{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box}' +
    '.k{background:#fff;border-radius:22px;padding:28px 22px;width:100%;max-width:360px;box-shadow:0 20px 50px rgba(0,0,0,.25);text-align:center}' +
    '.ik{width:64px;height:64px;border-radius:50%;background:#e2f2ef;color:#0a5655;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:28px}' +
    'h1{margin:0 0 4px;font-size:21px;color:#063c3d}p{margin:0 0 18px;color:#6b7a78;font-size:13.5px;line-height:1.45}' +
    'input{width:100%;box-sizing:border-box;padding:13px 14px;border:1.5px solid #cfe0dd;border-radius:12px;font-size:16px;margin-bottom:10px;outline:none}' +
    'input:focus{border-color:#0f7a78}button{width:100%;padding:13px;border:0;border-radius:12px;background:#0f7a78;color:#fff;font-size:16px;font-weight:700}' +
    'button:disabled{opacity:.6}.e{color:#c62828;font-size:13.5px;min-height:18px;margin-top:10px}' +
    '.c{display:flex;align-items:center;gap:6px;justify-content:center;font-size:13px;color:#41514f;margin:2px 0 14px}.c input{width:auto;margin:0}</style></head><body>' +
    '<div class="w"><form class="k" id="f"><div class="ik">&#128274;</div><h1>' + (baru ? 'Buat Password Admin' : 'Aplikasi Jamaah') + '</h1>' +
    '<p>' + (baru ? 'Belum ada password. Password yang Anda isi sekarang akan menjadi password admin.' : 'Desa Candi Badut · masukkan password admin') + '</p>' +
    '<input type="password" id="pw" placeholder="Password" autocomplete="current-password" autofocus>' +
    (baru ? '<input type="password" id="pw2" placeholder="Ulangi password" autocomplete="new-password">' : '') +
    '<label class="c"><input type="checkbox" id="ingat" checked> Ingat di perangkat ini</label>' +
    '<button id="b" type="submit">' + (baru ? 'Simpan &amp; masuk' : 'Masuk') + '</button><div class="e" id="e"></div></form></div><script>' +
    '(function(){var V=' + JSON.stringify(versi) + ',f=document.getElementById("f"),b=document.getElementById("b"),e=document.getElementById("e");' +
    'f.onsubmit=function(ev){ev.preventDefault();var pw=document.getElementById("pw").value,p2=document.getElementById("pw2");' +
    'if(!pw){e.textContent="Isi password dulu.";return;}if(p2&&p2.value!==pw){e.textContent="Ulangi password belum sama.";return;}' +
    'b.disabled=true;e.textContent="";b.textContent="Memeriksa...";' +
    'google.script.run.withSuccessHandler(function(t){try{if(document.getElementById("ingat").checked)localStorage.setItem("tokenAdmin",t);else{localStorage.removeItem("tokenAdmin");sessionStorage.setItem("tokenAdmin",t);}localStorage.setItem("versiAdmin",V);}catch(x){}' +
    'b.textContent="Membuka...";google.script.run.withSuccessHandler(function(h){document.open();document.write(h);document.close();}).withFailureHandler(function(x){b.disabled=false;b.textContent="Masuk";e.textContent=String(x&&x.message||x);}).getHalamanAdmin(V,t);})' +
    '.withFailureHandler(function(x){b.disabled=false;b.textContent=' + JSON.stringify(baru ? 'Simpan & masuk' : 'Masuk') + ';e.textContent=String(x&&x.message||x);}).masukAdmin(pw);};})();' +
    '</script></body></html>';
}

/** Alamat web app, untuk tombol pindah versi HP / laptop. */
function getUrlAplikasi() {
  return ScriptApp.getService().getUrl();
}

// Fungsi Helper untuk Mengurutkan Array secara Abjad (Case-insensitive)
function sortAlphabetically(arr) {
  if (!arr || !Array.isArray(arr)) return [];
  return arr.sort(function(a, b) {
    var strA = (a !== null && a !== undefined) ? a.toString().trim().toLowerCase() : "";
    var strB = (b !== null && b !== undefined) ? b.toString().trim().toLowerCase() : "";
    return strA.localeCompare(strB, 'id', { numeric: true });
  });
}

// Fungsi Mengambil Semua Master Data (Diurutkan Abjad)
function getAllMasterData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  function getColumnData(sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];
    var data = sheet.getDataRange().getValues();
    var list = [];
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] !== "") {
        list.push(data[i][0]);
      }
    }
    return sortAlphabetically(list);
  }

  return {
    kelompok: getColumnData('Kelompok'),
    kategori: getColumnData('Kategori'),
    klasifikasi: getColumnData('Klasifikasi'),
    acaraWajib: getColumnData('AcaraWajib'),
    kepalaKeluarga: getColumnData('KepalaKeluarga')
  };
}

function deleteMasterData(sheetName, value) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return 'Sheet tidak ditemukan';
  
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0].toString().trim() === value.toString().trim()) {
      sheet.deleteRow(i + 1);
      return 'Berhasil';
    }
  }
  return 'Data tidak ditemukan';
}

// Mengubah nama item master dan memperbarui sel lain yang nilainya sama persis.
function renameMasterData(sheetName, oldValue, newValue) {
  var allowedSheets = ['Kelompok', 'Kategori', 'Klasifikasi', 'AcaraWajib'];
  oldValue = String(oldValue == null ? '' : oldValue).trim();
  newValue = String(newValue == null ? '' : newValue).trim();
  if (allowedSheets.indexOf(sheetName) === -1) throw new Error('Jenis master data tidak diizinkan.');
  if (!oldValue || !newValue) throw new Error('Nama lama dan nama baru wajib diisi.');
  if (oldValue === newValue) return 'Tidak ada perubahan';

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var masterSheet = ss.getSheetByName(sheetName);
  if (!masterSheet) throw new Error('Sheet master data tidak ditemukan: ' + sheetName);
  var lastRow = masterSheet.getLastRow();
  if (lastRow < 2) throw new Error('Data master tidak ditemukan.');
  var values = masterSheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  var oldRow = -1;
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === oldValue) { oldRow = i + 2; break; }
  }
  if (oldRow === -1) throw new Error('Nama master lama tidak ditemukan.');
  for (var j = 0; j < values.length; j++) {
    if (j + 2 !== oldRow && String(values[j][0]).trim().toLowerCase() === newValue.toLowerCase()) {
      throw new Error('Nama baru sudah ada di daftar master.');
    }
  }

  // Ubah item pada sheet master.
  masterSheet.getRange(oldRow, 1).setValue(newValue);

  // Perbarui referensi/nilai yang sama persis pada sheet lain agar data terkait tidak tertinggal.
  ss.getSheets().forEach(function(sh) {
    if (sh.getName() === sheetName) return;
    var lr = sh.getLastRow();
    var lc = sh.getLastColumn();
    if (lr < 1 || lc < 1) return;
    var range = sh.getRange(1, 1, lr, lc);
    var grid = range.getValues();
    for (var r = 0; r < grid.length; r++) {
      for (var col = 0; col < grid[r].length; col++) {
        if (typeof grid[r][col] === 'string' && grid[r][col].trim() === oldValue) {
          sh.getRange(r + 1, col + 1).setValue(newValue);
        }
      }
    }
  });
  return 'Berhasil';
}

// Fungsi Menambah Master Data
function addMasterData(sheetName, value) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(['Nama']);
  }
  sheet.appendRow([value]);
  return 'Berhasil';
}

// Fitur Foto Jamaah: foto diunggah ke Google Drive dan URL dicatat di kolom ke-12.
// Folder dibuat otomatis pada Drive pemilik/deployment aplikasi.
function uploadFotoJamaah(dataUrl, namaFile, mimeType) {
  if (!dataUrl || typeof dataUrl !== 'string') throw new Error('File foto belum dipilih.');
  var match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([\s\S]+)$/i);
  if (!match) throw new Error('Format foto harus JPG, PNG, WEBP, atau GIF.');
  var bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > 5 * 1024 * 1024) throw new Error('Ukuran foto maksimal 5 MB.');
  var type = match[1].toLowerCase();
  var ext = type.indexOf('jpeg') !== -1 ? 'jpg' : type.split('/')[1];
  var safeName = String(namaFile || 'foto-jamaah').replace(/[^a-zA-Z0-9._-]/g, '_');
  var blob = Utilities.newBlob(bytes, type, safeName || ('foto-jamaah.' + ext));
  var folderName = 'Foto Jamaah Desa Candi Badut';
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  var file = folder.createFile(blob);
  // Link berbagi diperlukan agar foto dapat ditampilkan pada halaman aplikasi dan ID card.
  // Siapa pun yang memiliki tautan dapat melihat file foto ini.
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { url: 'https://drive.google.com/uc?export=view&id=' + file.getId(), fileId: file.getId() };
}

// Fungsi Menyimpan Data Jamaah
function saveDataJamaah(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Jamaah');
  
  if (!sheet) {
    sheet = ss.insertSheet('Jamaah');
    sheet.appendRow(['Nama Lengkap', 'Panggilan', 'Kelompok', 'Kategori', 'Gender', 'Kepala Keluarga', 'Status', 'Tempat Lahir', 'Tanggal Lahir', 'Klasifikasi', 'Acara Wajib', 'Foto URL']);
  }
  
  if (sheet.getLastColumn() < 12) sheet.getRange(1, 12).setValue('Foto URL');
  var fotoLama = '';
  if (data.rowIndex && !data.fotoUrl) fotoLama = sheet.getRange(parseInt(data.rowIndex, 10), 12).getValue() || '';
  var rowData = [
    data.nama || '', 
    data.panggilan || '', 
    data.kelompok || '', 
    data.kategori || '', 
    data.gender || '', 
    data.kepalaKeluarga || '', 
    data.status || '', 
    data.tempatLahir || '', 
    data.tanggalLahir || '', 
    data.klasifikasi || '', 
    data.acaraWajib || '',
    data.fotoUrl || fotoLama || ''
  ];

  if (data.rowIndex && data.rowIndex !== "") {
    var rIndex = parseInt(data.rowIndex);
    sheet.getRange(rIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }

  if (data.isKepalaKeluarga && data.nama) {
    var kkSheet = ss.getSheetByName('KepalaKeluarga');
    if (!kkSheet) {
      kkSheet = ss.insertSheet('KepalaKeluarga');
      kkSheet.appendRow(['Nama']);
    }
    var existingData = kkSheet.getDataRange().getValues();
    var exists = false;
    for (var i = 1; i < existingData.length; i++) {
      if (existingData[i][0].toString().trim().toLowerCase() === data.nama.toString().trim().toLowerCase()) {
        exists = true;
        break;
      }
    }
    if (!exists) {
      kkSheet.appendRow([data.nama]);
    }
  }

  return 'Berhasil';
}

// Fungsi Mengambil Daftar Jamaah (Diurutkan Abjad Berdasarkan Nama Lengkap)
function getJamaahList() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Jamaah');
  if (!sheet) return [];
  
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2) return []; 
  
  var rows = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  var list = [];
  
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (row.length > 0 && row[0]) {
      var tglLahir = row[8];
      if (tglLahir instanceof Date) {
        tglLahir = Utilities.formatDate(tglLahir, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }

      list.push({
        // Nomor baris fisik spreadsheet diperlukan agar tombol Edit menimpa data lama.
        rowIndex: i + 2,
        nama: row[0] || '',
        panggilan: row[1] || '',
        kelompok: row[2] || '',
        kategori: row[3] || '',
        gender: row[4] || '',
        kepalaKeluarga: row[5] || '',
        status: row[6] || '',
        tempatLahir: row[7] || '',
        tanggalLahir: tglLahir || '',
        klasifikasi: row[9] || '',
        acaraWajib: row[10] || '',
        fotoUrl: row[11] || '',
        idJamaah: row[12] || ''
      });
    }
  }

  // Urutkan list jamaah berdasarkan nama abjad
  list.sort(function(a, b) {
    return (a.nama || "").toString().trim().toLowerCase().localeCompare((b.nama || "").toString().trim().toLowerCase(), 'id', { numeric: true });
  });

  return list;
}

// Fungsi Menghapus Data Jamaah
// Menerima nama (versi HP) atau {rowIndex, nama} (versi PC).
// Nomor baris hanya dipakai bila nama di baris itu cocok, supaya tidak salah hapus.
function hapusDataJamaah(arg) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Jamaah');
  if (!sheet) throw new Error('Sheet Jamaah tidak ditemukan.');

  var nama = (arg && typeof arg === 'object') ? arg.nama : arg;
  var rowHint = (arg && typeof arg === 'object') ? parseInt(arg.rowIndex, 10) : NaN;
  var rapi = function (v) { return (v || '').toString().replace(/\s+/g, ' ').trim().toLowerCase(); };
  var target = rapi(nama);
  if (!target) throw new Error('Nama jamaah tidak ditemukan.');

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) throw new Error('Data jamaah tidak ditemukan.');

  if (rowHint >= 2 && rowHint <= lastRow && rapi(sheet.getRange(rowHint, 1).getValue()) === target) {
    sheet.deleteRow(rowHint);
    return 'Berhasil';
  }

  var names = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < names.length; i++) {
    if (rapi(names[i][0]) === target) {
      sheet.deleteRow(i + 2);
      return 'Berhasil';
    }
  }

  throw new Error('Data jamaah "' + nama + '" tidak ditemukan. Muat ulang halaman lalu coba lagi.');
}

// Fungsi Menyimpan Jadwal Acara (kompatibel dengan kolom lama)
function saveDataJadwal(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('JadwalAcara');
  var headers = ['ID Acara', 'Acuan', 'Nama Acara', 'Tanggal', 'Waktu', 'Tempat', 'Materi', 'Petugas', 'Keterangan', 'Hari', 'Minggu Ke', 'MC', 'Mubalegh', 'N. Pengisian 1', 'N. Pengisian 2', 'Nasehat Akhir', 'Mode Data'];
  if (!sheet) {
    sheet = ss.insertSheet('JadwalAcara');
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    // Tambahkan header baru di kolom kosong paling kanan; kolom lama A:I tidak digeser.
    var existingCols = Math.max(sheet.getLastColumn(), 9);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    } else {
      var currentHeaders = sheet.getRange(1, 1, 1, Math.max(existingCols, 16)).getDisplayValues()[0];
      for (var hi = 9; hi < headers.length; hi++) {
        if (!currentHeaders[hi]) sheet.getRange(1, hi + 1).setValue(headers[hi]);
      }
    }
  }

  var rowData = [
    data.idAcara || 'ACR-' + new Date().getTime(),
    data.acuan || '',
    data.namaAcara || '',
    data.tanggal || '',
    data.waktu || '',
    data.tempat || '',
    data.materi || '',
    data.petugas || '',
    data.keterangan || '',
    data.hari || '',
    data.mingguKe || '',
    data.mc || '',
    data.mubalegh || '',
    data.pengisian1 || '',
    data.pengisian2 || '',
    data.nasehatAkhir || '',
    data.modeData || 'MANUAL'
  ];

  if (data.rowIndex && data.rowIndex !== '') {
    var row = parseInt(data.rowIndex, 10);
    sheet.getRange(row, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
  // Acara khusus = satu tempat & satu waktu -> otomatis Terpusat (kecuali admin sudah mengatur jenisnya).
  if (/^KHUSUS-/.test(String(rowData[0])) && sesiTeks_(rowData[2]) && !_jenisMap_()[sesiTeks_(rowData[2]).toLowerCase()]) {
    try { setJenisAcara(rowData[2], SESI_TERPUSAT); } catch (e) {}
  }
  return 'Berhasil';
}

// Fungsi Mengambil Daftar Jadwal Acara
/** Membentuk List Sebulan dari Acuan Acara + Petugas. Data yang sudah ada dipertahankan sebagai revisi manual. */
function getJadwalListSiklus(bulanNomor, tahun) { return _jadwalSiklus_(bulanNomor, tahun, true); }
/** simpan = false: hanya menghitung, lembar JadwalAcara tidak ditulis (dipakai kalender umum, gas/Kalender.gs). */
function _jadwalSiklus_(bulanNomor, tahun, simpan) {
  var bi = Number(bulanNomor) - 1, th = Number(tahun);
  if (bi < 0 || bi > 11 || !th) throw new Error('Bulan/tahun tidak valid.');
  var bulan = BULAN_ID_[bi];
  var acuan = getAcuanAcaraList();
  var awal = _awalMingguPertama_(th, bi);
  var awalBerikut = _awalMingguPertama_(th, bi + 1);
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('JadwalAcara');
  var lama = sh && sh.getLastRow() > 1 ? getJadwalList() : [];
  var hasilIds = {}, _idDipakai_ = {}, _diganti_ = {}, _hitungan_ = [];
  acuan.forEach(function(a) {
    if (!_acuanBerlakuBulan_(a, bi)) return;
    var t = _tanggalDariAcuan_(th, bi, a.mingguKe, a.hari);
    if (!t || t < awal || t >= awalBerikut) return;
    var tanggal = Utilities.formatDate(t, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
    var id = 'AUTO-' + String(a.id || a.rowIndex) + '-' + th + ('0' + (bi + 1)).slice(-2);
    hasilIds[id] = true;
    // Cari baris lama: utamakan ID yang persis sama. Cadangan nama+tanggal hanya untuk baris
    // yang bukan milik acuan lain, agar acara 2 sesi di hari yang sama (mis. Daerahan Daerah
    // 08.30 & Maghrib) tidak saling menimpa satu baris dan berakhir ber-ID sama.
    var existente = lama.find(function(x) { return String(x.idAcara || '') === id; });
    if (!existente) {
      var namaKey = String(a.namaAcara || '').trim().toLowerCase();
      var calon = lama.filter(function(x) {
        var xid = String(x.idAcara || '');
        return String(x.tanggal || '') === tanggal && String(x.namaAcara || '').trim().toLowerCase() === namaKey &&
          !_idDipakai_[xid] && !(/^AUTO-ACU-/.test(xid) && xid !== id);
      });
      existente = calon.filter(function(x) { return sesiJamKey_(x.waktu) === sesiJamKey_(a.jam); })[0] || calon[0];
    }
    if (existente && existente.idAcara) _idDipakai_[String(existente.idAcara)] = true;
    if (existente && String(existente.modeData || '').toUpperCase() !== 'AUTO') {
      if (existente.idAcara) hasilIds[existente.idAcara] = true;
      return; // Revisi manual (atau data lama) tidak pernah ditimpa.
    }
    var p = getPetugasUntukJadwal(tanggal, a.namaAcara, a.jam, bulan, th, !simpan) || {};
    var pengisian = p.pengisian1 || p.pengisian2 || '';
    var data = {
      rowIndex: existente ? existente.rowIndex : '',
      idAcara:id, acuan:a.mingguKe, namaAcara:a.namaAcara, tanggal:tanggal,
      waktu:a.jam, tempat:a.tempat, materi:a.materi, hari:a.hari,
      mingguKe:String(a.mingguKe || '').match(/[1-5]/) ? String(a.mingguKe).match(/[1-5]/)[0] : '',
      mc:p.mc || '', mubalegh:p.mubalegh || '', pengisian1:pengisian, pengisian2:'', nasehatAkhir:p.nasehatAkhir || '',
      petugas:'', keterangan:existente ? (existente.keterangan || '') : '', modeData:'AUTO'
    };
    data.petugas = [data.mc ? 'MC: '+data.mc : '', data.mubalegh ? 'Mubalegh: '+data.mubalegh : '', pengisian ? 'Nasehat Pengisian: '+pengisian : '', data.nasehatAkhir ? 'Nasehat Akhir: '+data.nasehatAkhir : ''].filter(Boolean).join(' | ');
    if (simpan) saveDataJadwal(data);
    else { if (existente) _diganti_[existente.rowIndex] = true; _hitungan_.push(data); }
    hasilIds[id] = true;
  });
  var semua = simpan ? getJadwalList() : lama.filter(function(x) { return !_diganti_[x.rowIndex]; }).concat(_hitungan_);
  // Acara khusus (sekali jalan, ditambah admin lewat tombol "Tambah Acara Khusus") ikut tampil
  // bila tanggalnya masuk siklus bulan ini.
  var _tz_ = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var _sAwal_ = Utilities.formatDate(awal, _tz_, 'yyyy-MM-dd'), _sAkhir_ = Utilities.formatDate(awalBerikut, _tz_, 'yyyy-MM-dd');
  semua.forEach(function(x) {
    var tg = String(x.tanggal || '');
    if (/^KHUSUS-/.test(String(x.idAcara || '')) && tg >= _sAwal_ && tg < _sAkhir_) hasilIds[x.idAcara] = true;
  });
  return semua.filter(function(x) { return !!hasilIds[x.idAcara]; }).sort(function(a,b){ return String(a.tanggal).localeCompare(String(b.tanggal)) || String(a.waktu).localeCompare(String(b.waktu)); });
}

function getJadwalList() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('JadwalAcara');
  if (!sheet) return [];
  var data = sheet.getDataRange().getValues();
  var result = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (row[0] !== '') {
      var tglAcara = row[3];
      if (tglAcara instanceof Date) {
        tglAcara = Utilities.formatDate(tglAcara, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      var mingguKe = row[10] || '';
      if (!mingguKe && row[1]) {
        var matchMinggu = String(row[1]).match(/[1-5]/);
        mingguKe = matchMinggu ? matchMinggu[0] : '';
      }
      result.push({
        rowIndex: i + 1,
        idAcara: row[0],
        acuan: row[1] || '',
        namaAcara: row[2] || '',
        tanggal: tglAcara || '',
        waktu: row[4] || '',
        tempat: row[5] || '',
        materi: row[6] || '',
        petugas: row[7] || '',
        keterangan: row[8] || '',
        hari: row[9] || '',
        mingguKe: mingguKe,
        mc: row[11] || '',
        mubalegh: row[12] || '',
        pengisian1: row[13] || row[14] || '',
        pengisian2: '',
        nasehatAkhir: row[15] || '',
        modeData: row[16] || ''
      });
    }
  }

  result.sort(function(a, b) {
    var dateA = a.tanggal || '';
    var dateB = b.tanggal || '';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return (a.namaAcara || '').toString().trim().toLowerCase().localeCompare((b.namaAcara || '').toString().trim().toLowerCase(), 'id', { numeric: true });
  });
  return result;
}

// Daftar pilihan MC: hanya jamaah dengan Klasifikasi "4s Desa".


/** Hapus satu acara khusus (ID berawalan KHUSUS-) berdasarkan ID, bukan nomor baris. */
function hapusAcaraKhusus(idAcara) {
  idAcara = String(idAcara || '');
  if (!/^KHUSUS-/.test(idAcara)) throw new Error('Hanya acara khusus yang bisa dihapus dari sini.');
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('JadwalAcara');
  if (!sheet || sheet.getLastRow() < 2) throw new Error('Acara tidak ditemukan.');
  var ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === idAcara) { sheet.deleteRow(i + 2); return 'Berhasil'; }
  }
  throw new Error('Acara tidak ditemukan.');
}

function deleteJadwal(rowIndex) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('JadwalAcara');
  if (sheet && rowIndex > 1) {
    sheet.deleteRow(rowIndex);
    return 'Berhasil';
  }
  return 'Gagal';
}

// ==========================================
// FUNGSI UNTUK PRESENSI ONLINE & INFAQ
// ==========================================
function getJamaahForPresensi(acaraWajib, kelompok, gender) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Jamaah');
  if (!sheet) return [];
  
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2) return []; 
  
  // Kolom Dapukan pada tabel Presensi Online mengambil data dari kolom Klasifikasi.
  // Header dicari secara toleran terhadap spasi dan perbedaan huruf besar/kecil.
  var header = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var indeksKlasifikasi = -1;
  for (var h = 0; h < header.length; h++) {
    var headerNorm = String(header[h] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (headerNorm.indexOf('klasifikasi') !== -1 || headerNorm.indexOf('dapukan') !== -1) {
      indeksKlasifikasi = h;
      break;
    }
  }

  // Pakai nilai tampilan agar isi Klasifikasi sama dengan yang terlihat di Google Sheets.
  var rows = sheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
  var list = [];
  var acaraFilter = (acaraWajib || '').toString().trim().toLowerCase();
  
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var namaJamaah = row[0];
    var kelompokJamaah = row[2];
    var kategoriJamaah = row[3] || '';
    var genderJamaah = row[4];
    var acaraJamaah = row[10];
    var dapukanJamaah = indeksKlasifikasi >= 0 ? row[indeksKlasifikasi] : '';
    
    if (namaJamaah) {
      // FILTER UTAMA: hanya jamaah yang mempunyai Acara Wajib terpilih.
      // Satu jamaah dapat memiliki beberapa Acara Wajib yang dipisahkan koma.
      if (acaraFilter) {
        var daftarAcara = (acaraJamaah || '').toString()
          .split(',')
          .map(function(item) { return item.trim().toLowerCase(); })
          .filter(function(item) { return item !== ''; });
        if (daftarAcara.indexOf(acaraFilter) === -1) continue;
      }

      if (kelompok && kelompok !== "" && kelompokJamaah !== kelompok) continue;
      if (gender && gender !== "" && genderJamaah !== gender) continue;

      list.push({
        nama: namaJamaah,
        dapukan: dapukanJamaah || '-',
        kelompok: kelompokJamaah || '-',
        kategori: kategoriJamaah || '',
        gender: genderJamaah || '',
        acaraWajib: acaraJamaah || ''
      });
    }
  }

  // Urutkan daftar presensi berdasarkan nama abjad
  list.sort(function(a, b) {
    return (a.nama || "").toString().trim().toLowerCase().localeCompare((b.nama || "").toString().trim().toLowerCase(), 'id', { numeric: true });
  });

  return list;
}

/**
 * Membaca status presensi yang sudah tersimpan untuk acara + tanggal.
 * Jika belum ada data, semua jamaah akan tetap memakai status Alpha.
 */


// Fungsi Mengambil Data Laporan Presensi & Infaq Berdasarkan Acara Wajib


/**
 * ==========================================
 * APP OPERATOR DATA JAMAAH & PRESENSI
 * ==========================================
 *
 * Tambahkan fungsi-fungsi ini ke Code.gs/Kode.gs aplikasi utama.
 * Jangan menghapus fungsi lama.
 *
 * doGet utama dapat diarahkan ke:
 *   .../exec?mode=operator
 *
 * Tampilan operator ada pada file:
 *   Index_Operator.html
 */

/**
 * Halaman operator.
 * Jika doGet sudah ada, gabungkan kondisi mode=operator
 * ke doGet yang lama, jangan membuat doGet kedua.
 */


/**
 * DATA JAMAAH OPERATOR
 * Mengambil data jamaah + nomor baris spreadsheet.
 */
function getJamaahOperator() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Jamaah');

  if (!sheet || sheet.getLastRow() < 2) return [];

  var lastCol = Math.max(sheet.getLastColumn(), 11);
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();

  var list = [];

  rows.forEach(function(row, i) {
    if (!row[0]) return;

    var tgl = row[8];
    if (tgl instanceof Date) {
      tgl = Utilities.formatDate(
        tgl,
        Session.getScriptTimeZone() || 'Asia/Jakarta',
        'yyyy-MM-dd'
      );
    }

    list.push({
      rowIndex: i + 2,
      nama: row[0] || '',
      panggilan: row[1] || '',
      kelompok: row[2] || '',
      kategori: row[3] || '',
      gender: row[4] || '',
      kepalaKeluarga: row[5] || '',
      status: row[6] || '',
      tempatLahir: row[7] || '',
      tanggalLahir: tgl || '',
      klasifikasi: row[9] || '',
      acaraWajib: row[10] || '',
      fotoUrl: row[11] || ''
    });
  });

  list.sort(function(a, b) {
    return (a.nama || '').toString().trim().toLowerCase()
      .localeCompare(
        (b.nama || '').toString().trim().toLowerCase(),
        'id',
        {numeric: true}
      );
  });

  return list;
}


/**
 * Menghapus data jamaah dari aplikasi operator.
 */


/**
 * Menyimpan / mengedit data jamaah.
 * Menggunakan fungsi utama yang sudah ada agar struktur database tetap sama.
 */
function saveDataJamaahOperator(data) {
  if (!data || !data.nama) {
    throw new Error('Nama lengkap wajib diisi.');
  }

  // Pastikan field sesuai struktur Jamaah yang sekarang.
  var payload = {
    rowIndex: data.rowIndex || '',
    nama: data.nama || '',
    panggilan: data.panggilan || '',
    kelompok: data.kelompok || '',
    kategori: data.kategori || '',
    gender: data.gender || '',
    kepalaKeluarga: data.kepalaKeluarga || '',
    status: data.status || '',
    tempatLahir: data.tempatLahir || '',
    tanggalLahir: data.tanggalLahir || '',
    klasifikasi: data.klasifikasi || '',
    acaraWajib: data.acaraWajib || '',
    isKepalaKeluarga: !!data.isKepalaKeluarga
  };

  return saveDataJamaah(payload);
}


/**
 * Mengambil master data yang diperlukan operator.
 * Operator TIDAK mengelola master; hanya menggunakan master yang sudah dibuat admin.
 */
function getMasterOperator() {
  var data = getAllMasterData();

  return {
    kelompok: data.kelompok || [],
    kategori: data.kategori || [],
    klasifikasi: data.klasifikasi || [],
    acaraWajib: data.acaraWajib || [],
    acaraOperator: getOpsiLaporanOperator().acara,   // pilihan acara di halaman operator
    status: data.status || []
  };
}


/**
 * Mengambil daftar jamaah berdasarkan Acara Wajib.
 * Bisa difilter Kelompok dan Gender.
 */
function getJamaahOperatorPresensi(acaraWajib, kelompok, gender) {
  return getJamaahForPresensi(acaraWajib || '', kelompok || '', gender || '');
}


/**
 * Membaca status presensi yang sudah ada untuk acara + tanggal.
 *
 * Hasil:
 * {
 *   "nama jamaah": "Hadir"
 * }
 */
function getStatusPresensiOperator(acara, tanggal) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Presensi');

  if (!sheet || sheet.getLastRow() < 2) return {};

  var lastCol = Math.max(sheet.getLastColumn(), 9);
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();

  var targetAcara = (acara || '').toString().trim().toLowerCase();
  var targetTanggal = normalisasiTanggalOperator_(tanggal);
  var hasil = {};
  var keteranganHasil = {};
  var infaq1 = 0;
  var infaq2 = 0;
  var sesiInfaqDitemukan = false;

  rows.forEach(function(row) {
    var acaraRow = (row[1] || '').toString().trim().toLowerCase();
    var tanggalRow = normalisasiTanggalOperator_(row[3]);

    if (acaraRow !== targetAcara || tanggalRow !== targetTanggal) return;

    var nama = (row[4] || '').toString().trim();
    if (!nama) return;

    hasil[nama.toLowerCase()] = row[6] || 'Alpha';
    keteranganHasil[nama.toLowerCase()] = String(row[11] || '').trim();

    // Infaq dicatat pada sesi/acara-tanggal yang sama.
    // Ambil nilai pertama yang tersedia agar tidak dikalikan jumlah jamaah.
    if (!sesiInfaqDitemukan) {
      infaq1 = parseFloat(row[7]) || 0;
      infaq2 = parseFloat(row[8]) || 0;
      sesiInfaqDitemukan = true;
    }
  });

  return {
    status: hasil,
    keterangan: keteranganHasil,
    infaq1: infaq1,
    infaq2: infaq2
  };
}


/**
 * Simpan presensi operator.
 *
 * Jika acara + tanggal + nama sudah ada, data diperbarui.
 * Jika belum ada, dibuat baru.
 *
 * Ini mencegah duplikasi ketika operator menekan Simpan lagi
 * pada acara/tanggal yang sama.
 */


function simpanPresensiOperatorJamaah(payload) {
  if (!payload || !payload.acara || !payload.tanggal) {
    throw new Error('Acara dan tanggal presensi wajib diisi.');
  }

  if (!payload.data || !payload.data.length) {
    throw new Error('Tidak ada data presensi.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Presensi');

    if (!sheet) {
      sheet = ss.insertSheet('Presensi');
      sheet.getRange(1, 1, 1, 12).setValues([[
        'Timestamp', 'Acara Wajib', 'Hari', 'Tanggal',
        'Nama Jamaah', 'Kelompok', 'Kehadiran',
        'Infaq Pertama', 'Infaq Kedua', 'Jam',
        'Tempat', 'Keterangan Ijin'
      ]]);
    }

    if (!sheet.getRange(1, 10).getValue()) {
      sheet.getRange(1, 10).setValue('Jam');
    }
    if (!sheet.getRange(1, 11).getValue()) {
      sheet.getRange(1, 11).setValue('Tempat');
    }
    if (!sheet.getRange(1, 12).getValue()) {
      sheet.getRange(1, 12).setValue('Keterangan Ijin');
    }

    var acaraTarget = String(payload.acara).trim().toLowerCase();
    var tanggalTarget = normalisasiTanggalOperator_(payload.tanggal);
    var jamTarget = normalisasiJamPresensi_(payload.waktu || payload.jam);
    var tempatTarget = String(payload.tempat || '').trim().toLowerCase();

    var lastRow = sheet.getLastRow();
    var lastCol = Math.max(sheet.getLastColumn(), 12);
    var rows = lastRow >= 2
      ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues()
      : [];

    // Indeks data berdasarkan identitas sesi dan jamaah.
    var index = {};

    rows.forEach(function(row, i) {
      var acara = String(row[1] || '').trim().toLowerCase();
      var tanggal = normalisasiTanggalOperator_(row[3]);
      var nama = String(row[4] || '').trim().toLowerCase();
      var jam = normalisasiJamPresensi_(row[9]);
      var tempat = String(row[10] || '').trim().toLowerCase();

      if (!acara || !tanggal || !nama) return;

      var key = [
        acara, tanggal, jam, tempat, nama
      ].join('|');

      // Simpan nomor baris terakhir jika data lama sudah duplikat.
      index[key] = i + 2;
    });

    var timestamp = new Date();
    var infaqDitulis = false;

    payload.data.forEach(function(item) {
      if (!item || !item.nama) return;

      var nama = String(item.nama).trim();
      var key = [
        acaraTarget,
        tanggalTarget,
        jamTarget,
        tempatTarget,
        nama.toLowerCase()
      ].join('|');

      var rowNumber = index[key];
      var status = String(item.status || 'Alpha').trim() || 'Alpha';
      var keterangan = status.toLowerCase() === 'ijin'
        ? String(item.keterangan || '').trim()
        : '';

      if (status.toLowerCase() === 'ijin' && !keterangan) {
        throw new Error(
          'Keterangan Ijin wajib diisi untuk jamaah: ' + nama
        );
      }

      var rowData = [
        timestamp,
        payload.acara,
        payload.hari || '',
        payload.tanggal,
        nama,
        item.kelompok || '',
        status,
        infaqDitulis ? 0 : (parseFloat(payload.infaq1) || 0),
        infaqDitulis ? 0 : (parseFloat(payload.infaq2) || 0),
        jamTarget,
        String(payload.tempat || '').trim()
      ];

      if (rowNumber) {
        sheet.getRange(rowNumber, 1, 1, 11).setValues([rowData]);
        sheet.getRange(rowNumber, 12).setValue(keterangan);
      } else {
        rowNumber = sheet.getLastRow() + 1;
        sheet.getRange(rowNumber, 1, 1, 11).setValues([rowData]);
        sheet.getRange(rowNumber, 12).setValue(keterangan);
        index[key] = rowNumber;
      }

      infaqDitulis = true;
    });

    return 'Presensi berhasil disimpan.';
  } finally {
    lock.releaseLock();
  }
}


/**
 * Normalisasi tanggal agar tanggal dari input HTML,
 * Date Google Sheets, dan string tetap bisa dibandingkan.
 */
function normalisasiTanggalOperator_(value) {
  if (!value) return '';

  if (Object.prototype.toString.call(value) === '[object Date]') {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone() || 'Asia/Jakarta',
      'yyyy-MM-dd'
    );
  }

  var str = value.toString().trim();
  if (!str) return '';

  // Format yyyy-MM-dd
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // Format dd/MM/yyyy
  var m = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return m[3] + '-' +
      ('0' + m[2]).slice(-2) + '-' +
      ('0' + m[1]).slice(-2);
  }

  var d = new Date(str);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(
      d,
      Session.getScriptTimeZone() || 'Asia/Jakarta',
      'yyyy-MM-dd'
    );
  }

  return str;
}

/**
 * LAPORAN PRESENSI & INFAQ - FILTER LENGKAP
 * Berdasarkan:
 * 1. Acara Wajib
 * 2. Kelompok
 * 3. Personal Jamaah
 * 4. Gender
 * 5. Kategori
 * 6. Bulan
 * 7. Tahun
 *
 * Persentase status dihitung dari seluruh catatan presensi
 * yang masuk dalam filter laporan.
 */
function getLaporanFilterOptions() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var master = getAllMasterData();
  var jamaah = [];
  var sheetJamaah = ss.getSheetByName('Jamaah');

  if (sheetJamaah && sheetJamaah.getLastRow() >= 2) {
    var values = sheetJamaah.getRange(2, 1, sheetJamaah.getLastRow() - 1, 11).getValues();
    values.forEach(function(row) {
      if (row[0]) jamaah.push(String(row[0]).trim());
    });
  }

  var tahunSet = {};
  var bulanSet = {};
  var tanggalSet = {};
  var sesiSet = {};
  var sheet = ss.getSheetByName('Presensi');

  if (sheet && sheet.getLastRow() >= 2) {
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, Math.max(sheet.getLastColumn(), 9)).getValues();
    rows.forEach(function(row) {
      var acara = String(row[1] || '').trim();
      var tanggalKey = normalisasiTanggalLaporan_(row[3]);
      var d = tanggalLaporanToDate_(row[3]);
      if (d && tanggalKey) {
        tahunSet[d.getFullYear()] = true;
        bulanSet[(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'))] = true;
        tanggalSet[tanggalKey] = true;
        if (acara) sesiSet[acara + '|' + tanggalKey] = true;
      }
    });
  }

  var bulanNama = [
    'Januari','Februari','Maret','April','Mei','Juni',
    'Juli','Agustus','September','Oktober','November','Desember'
  ];

  var bulan = Object.keys(bulanSet).sort().map(function(key) {
    var parts = key.split('-');
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    return {
      value: key,
      label: bulanNama[m - 1] + ' ' + y
    };
  });

  var tanggalNamaBulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  function labelTanggalLaporan_(key) {
    var p = String(key).split('-');
    return p.length === 3 ? (Number(p[2]) + ' ' + tanggalNamaBulan[Number(p[1]) - 1] + ' ' + p[0]) : key;
  }
  var tanggal = Object.keys(tanggalSet).sort().map(function(key) {
    return { value: key, label: labelTanggalLaporan_(key) };
  });
  var sesi = Object.keys(sesiSet).sort().map(function(key) {
    var p = key.split('|');
    return { value: key, label: p[0] + ' — ' + labelTanggalLaporan_(p.slice(1).join('|')) };
  });

  return {
    acaraWajib: sortAlphabetically(master.acaraWajib || []),
    kelompok: sortAlphabetically(master.kelompok || []),
    kategori: sortAlphabetically(master.kategori || []),
    jamaah: sortAlphabetically(jamaah),
    sesi: sesi,
    tanggal: tanggal,
    bulan: bulan,
    tahun: Object.keys(tahunSet).map(Number).sort(function(a,b){ return a-b; })
  };
}


function normalisasiStatusLaporan_(value) {
  var s = String(value || '').trim().toLowerCase();

  if (s === 'hadir') return 'Hadir';
  if (s === 'ijin' || s === 'izin') return 'Ijin';
  if (s === 'sakit') return 'Sakit';

  return 'Alpha';
}

function normalisasiTanggalLaporan_(value) {
  var d = tanggalLaporanToDate_(value);
  if (!d) return '';

  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function tanggalLaporanToDate_(value) {
  if (!value) return null;

  if (Object.prototype.toString.call(value) === '[object Date]') {
    if (isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  var s = String(value).trim();
  if (!s) return null;

  // yyyy-MM-dd
  var m = s.match(/^(\\d{4})-(\\d{1,2})-(\\d{1,2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  // dd/MM/yyyy atau dd-MM-yyyy
  m = s.match(/^(\\d{1,2})[\\/\\-](\\d{1,2})[\\/\\-](\\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

  var parsed = new Date(s);
  if (isNaN(parsed.getTime())) return null;

  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

/**
 * ==========================================
 * TAMBAHAN: LAPORAN MULTI-FILTER (MULTIPLE CHOICE)
 * ==========================================
 * Tempel di BAGIAN PALING BAWAH Code.gs. Jangan menghapus/mengubah fungsi lama.
 * Memakai fungsi bantu yang sudah ada:
 *   normalisasiStatusLaporan_, normalisasiTanggalLaporan_, tanggalLaporanToDate_
 *
 * params = {
 *   dims:    ['kelompok','gender','tahun'],      // dasar pengelompokan baris (boleh lebih dari satu)
 *   filters: { kelompok:['Dinoyo','Gasek'], gender:['Laki Laki'] }  // pilihan nilai (kosong = semua)
 * }
 * Dimensi: acara, kelompok, personal, gender, kategori, bulan, tahun
 */


/**
 * ==========================================
 * TAMBAHAN: SIMPAN INFAQ SESI (APP OPERATOR)
 * ==========================================
 * Infaq adalah nilai per SESI (Acara + Tanggal). Fungsi ini memastikan
 * hanya SATU baris pertama pada sesi tersebut yang menyimpan nilai infaq,
 * baris lain pada sesi yang sama diisi 0. Dengan begitu nilai infaq yang
 * diubah operator selalu menggantikan nilai lama (tidak tertinggal di baris lain).
 */
function simpanInfaqSesiOperator(acara, tanggal, infaq1, infaq2) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Presensi');
    if (!sheet || sheet.getLastRow() < 2) return 'Tidak ada data presensi.';

    var jumlah = sheet.getLastRow() - 1;
    var rows = sheet.getRange(2, 1, jumlah, Math.max(sheet.getLastColumn(), 9)).getValues();

    var targetAcara = (acara || '').toString().trim().toLowerCase();
    var targetTanggal = normalisasiTanggalOperator_(tanggal);
    var nilai1 = parseFloat(infaq1) || 0;
    var nilai2 = parseFloat(infaq2) || 0;

    var hasil = rows.map(function(row) { return [row[7], row[8]]; });
    var pertama = true;
    var ditemukan = 0;

    rows.forEach(function(row, i) {
      var acaraRow = (row[1] || '').toString().trim().toLowerCase();
      var tanggalRow = normalisasiTanggalOperator_(row[3]);
      if (acaraRow !== targetAcara || tanggalRow !== targetTanggal) return;

      ditemukan++;
      hasil[i] = pertama ? [nilai1, nilai2] : [0, 0];
      pertama = false;
    });

    if (!ditemukan) return 'Sesi tidak ditemukan.';

    sheet.getRange(2, 8, jumlah, 2).setValues(hasil);
    return 'Infaq tersimpan.';
  } finally {
    lock.releaseLock();
  }
}
// TAMBAHKAN FUNGSI INI DI Code.gs (cukup sekali, di bagian bawah file):

/**
 * Update data jamaah secara tegas berdasarkan nomor baris.
 * Dipanggil khusus dari tombol EDIT agar data lama ditimpa,
 * bukan membuat baris jamaah baru.
 */
function updateDataJamaah(data) {
  if (!data || !data.rowIndex) {
    throw new Error('Nomor baris data jamaah untuk edit tidak ditemukan.');
  }

  var rowIndex = parseInt(data.rowIndex, 10);
  if (isNaN(rowIndex) || rowIndex < 2) {
    throw new Error('Nomor baris data jamaah tidak valid.');
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Jamaah');
  if (!sheet) {
    throw new Error('Sheet Jamaah tidak ditemukan.');
  }

  var rowData = [
    data.nama || '',
    data.panggilan || '',
    data.kelompok || '',
    data.kategori || '',
    data.gender || '',
    data.kepalaKeluarga || '',
    data.status || '',
    data.tempatLahir || '',
    data.tanggalLahir || '',
    data.klasifikasi || '',
    data.acaraWajib || '',
    data.fotoUrl || (sheet.getLastColumn() >= 12 ? sheet.getRange(rowIndex, 12).getValue() : '') || ''
  ];

  if (sheet.getLastColumn() < 12) sheet.getRange(1, 12).setValue('Foto URL');
  sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);

  // Tetap perbarui master KepalaKeluarga bila yang diedit ditandai sebagai KK.
  if (data.isKepalaKeluarga && data.nama) {
    var kkSheet = ss.getSheetByName('KepalaKeluarga');
    if (!kkSheet) {
      kkSheet = ss.insertSheet('KepalaKeluarga');
      kkSheet.appendRow(['Nama']);
    }

    var existingData = kkSheet.getDataRange().getValues();
    var exists = false;

    for (var i = 1; i < existingData.length; i++) {
      if (String(existingData[i][0] || '').trim().toLowerCase() ===
          String(data.nama || '').trim().toLowerCase()) {
        exists = true;
        break;
      }
    }

    if (!exists) {
      kkSheet.appendRow([data.nama]);
    }
  }

  return 'Data jamaah berhasil diperbarui.';
}


/**
 * ==========================================
 * TAMBAHAN: LAPORAN MULTI-FILTER + DIMENSI "KLASIFIKASI"
 * ==========================================
 * Tempel di BAGIAN PALING BAWAH Code.gs. Jangan menghapus/mengubah fungsi lama.
 * Fungsi ini salinan getLaporanMulti dengan tambahan dimensi "klasifikasi".
 * Memakai fungsi bantu yang sudah ada:
 *   normalisasiStatusLaporan_, normalisasiTanggalLaporan_, tanggalLaporanToDate_
 */


/**
 * ==========================================
 * TAMBAHAN: PRESENSI ONLINE DENGAN JAM + STATUS "Bukan Giliran"
 * ==========================================
 * Tempel di BAGIAN PALING BAWAH Code.gs. Jangan menghapus/mengubah fungsi lama.
 * Sheet 'Presensi' mendapat kolom ke-10 "Jam" (format teks HH:mm).
 * Kunci data presensi = Acara + Tanggal + Jam + Nama Jamaah.
 * Memakai fungsi bantu yang sudah ada: normalisasiTanggalOperator_
 */
function normalisasiJamPresensi_(value) {
  if (value === null || value === undefined || value === '') return '';

  if (Object.prototype.toString.call(value) === '[object Date]') {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, Session.getScriptTimeZone() || 'Asia/Jakarta', 'HH:mm');
  }

  var str = String(value).trim();
  if (!str) return '';

  // Normalisasi waktu angka, misalnya 08.30 menjadi 08:30.
  var m = str.match(/^(\d{1,2})[:.](\d{2})$/);
  if (m) return ('0' + m[1]).slice(-2) + ':' + m[2];

  // Izinkan pilihan berbentuk label seperti Maghrib, Isya, atau isian custom.
  return str;
}

/**
 * Membaca presensi yang sudah tersimpan untuk Acara + Tanggal + Jam.
 * Hasil: { status: { 'nama huruf kecil': 'Hadir', ... }, infaq1, infaq2, jumlah }
 */
function getStatusPresensiJam(acara, tanggal, jam, tempat) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Presensi');
  var kosong = { status: {}, keterangan: {}, infaq1: 0, infaq2: 0, jumlah: 0 };

  if (!sheet || sheet.getLastRow() < 2) return kosong;

  var lastCol = Math.max(sheet.getLastColumn(), 11);
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
  var targetAcara = (acara || '').toString().trim().toLowerCase();
  var targetTanggal = normalisasiTanggalOperator_(tanggal);
  var targetJam = normalisasiJamPresensi_(jam);
  var targetTempat = String(tempat || '').trim().toLowerCase();
  var hasil = kosong;
  var infaqDiambil = false;

  rows.forEach(function(row) {
    var acaraRow = (row[1] || '').toString().trim().toLowerCase();
    var tanggalRow = normalisasiTanggalOperator_(row[3]);
    var jamRow = normalisasiJamPresensi_(row[9]);
    var tempatRow = String(row[10] || '').trim().toLowerCase();

    // Data lama yang belum memiliki kolom Tempat tetap bisa dipanggil.
    if (acaraRow !== targetAcara || tanggalRow !== targetTanggal || jamRow !== targetJam) return;
    if (tempatRow && targetTempat && tempatRow !== targetTempat) return;

    var nama = (row[4] || '').toString().trim();
    if (!nama) return;

    hasil.status[nama.toLowerCase()] = row[6] || 'Alpha';
    hasil.keterangan[nama.toLowerCase()] = String(row[11] || '').trim();
    hasil.jumlah++;

    if (!infaqDiambil) {
      hasil.infaq1 = parseFloat(row[7]) || 0;
      hasil.infaq2 = parseFloat(row[8]) || 0;
      infaqDiambil = true;
    }
  });

  return hasil;
}

/**
 * Simpan presensi per Acara + Tanggal + Jam + Nama.
 * Jika kombinasinya sudah ada, barisnya DITIMPA (edit); jika belum, baris baru ditambahkan.
 */
function simpanDataPresensiJam(formData) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Presensi');

    if (!sheet) {
      sheet = ss.insertSheet('Presensi');
      sheet.appendRow(['Timestamp', 'Acara Wajib', 'Hari', 'Tanggal', 'Nama Jamaah', 'Kelompok', 'Kehadiran', 'Infaq Pertama', 'Infaq Kedua', 'Jam', 'Tempat']);
    }

    // Pastikan judul kolom Jam tersedia. Nilai jam/label ditulis sebagai string;
    // jangan memformat seluruh kolom karena dapat memicu error pada kolom tabel/filter.
    if (!sheet.getRange(1, 10).getValue()) sheet.getRange(1, 10).setValue('Jam');
    if (!sheet.getRange(1, 11).getValue()) sheet.getRange(1, 11).setValue('Tempat');

    var timestamp = new Date();
    var acara = formData.acara;
    var hari = formData.hari;
    var tanggal = formData.tanggal;
    var jam = normalisasiJamPresensi_(formData.jam);
    var tempat = String(formData.tempat || '').trim();
    var infaq1 = parseFloat(formData.infaq1) || 0;
    var infaq2 = parseFloat(formData.infaq2) || 0;
    var dataPresensi = formData.data || [];

    if (!jam) throw new Error('Jam presensi wajib diisi.');

    var lastRow = sheet.getLastRow();
    var lastCol = Math.max(sheet.getLastColumn(), 11);
    var rows = lastRow >= 2
      ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues()
      : [];

    var targetAcara = (acara || '').toString().trim().toLowerCase();
    var targetTanggal = normalisasiTanggalOperator_(tanggal);
    var index = {};

    rows.forEach(function(row, i) {
      var acaraRow = (row[1] || '').toString().trim().toLowerCase();
      var tanggalRow = normalisasiTanggalOperator_(row[3]);
      var jamRow = normalisasiJamPresensi_(row[9]);
      var tempatRow = String(row[10] || '').trim().toLowerCase();
      var namaRow = (row[4] || '').toString().trim().toLowerCase();

      if (acaraRow && tanggalRow && namaRow) {
        index[acaraRow + '|' + tanggalRow + '|' + jamRow + '|' + tempatRow + '|' + namaRow] = i + 2;
        // Alias untuk baris lama yang belum memiliki Tempat.
        if (!tempatRow) index[acaraRow + '|' + tanggalRow + '|' + jamRow + '||' + namaRow] = i + 2;
      }
    });

    var baruRows = [];

    dataPresensi.forEach(function(item) {
      var nama = (item.nama || '').toString().trim();
      if (!nama) return;

      var key = targetAcara + '|' + targetTanggal + '|' + jam + '|' + tempat.toLowerCase() + '|' + nama.toLowerCase();
      var legacyKey = targetAcara + '|' + targetTanggal + '|' + jam + '||' + nama.toLowerCase();
      var rowNumber = index[key] || index[legacyKey];
      var statusItem = String(item.status || 'Alpha').trim() || 'Alpha';
      var keteranganItem = statusItem.toLowerCase() === 'ijin' ? String(item.keterangan || '').trim() : '';
      if (statusItem.toLowerCase() === 'ijin' && !keteranganItem) {
        throw new Error('Keterangan Ijin wajib diisi untuk jamaah: ' + nama);
      }
      var rowData = [timestamp, acara, hari, tanggal, nama, item.kelompok || '', statusItem, infaq1, infaq2, jam, tempat];

      if (rowNumber) {
        sheet.getRange(rowNumber, 1, 1, 11).setValues([rowData]);
        sheet.getRange(rowNumber, 12).setValue(keteranganItem);
      } else {
        baruRows.push({ data: rowData, keterangan: keteranganItem });
      }
    });

    if (baruRows.length) {
      var startRowBaru = sheet.getLastRow() + 1;
      sheet.getRange(startRowBaru, 1, baruRows.length, 11).setValues(baruRows.map(function(x) { return x.data; }));
      sheet.getRange(startRowBaru, 12, baruRows.length, 1).setValues(baruRows.map(function(x) { return [x.keterangan]; }));
    }

    return 'Berhasil';
  } finally {
    lock.releaseLock();
  }
}

/**
 * ==========================================
 * TAMBAHAN: LAPORAN DENGAN KOLOM "BUKAN GILIRAN"
 * ==========================================
 * Tempel di BAGIAN PALING BAWAH Code.gs. Jangan menghapus/mengubah fungsi lama.
 * Salinan getLaporanMultiKlasifikasi; status "Bukan Giliran" dihitung terpisah (tidak dihitung Alpha).
 */
function normalisasiStatusBukanGiliran_(value) {
  var s = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (s === 'bukan giliran') return 'Bukan Giliran';
  return normalisasiStatusLaporan_(value);
}

function getLaporanMultiBukanGiliran(params) {
  params = params || {};
  var valid = ['acara', 'kelompok', 'personal', 'gender', 'kategori', 'klasifikasi', 'sesi', 'tanggal', 'bulan', 'tahun'];
  var dims = (params.dims || []).filter(function(d) { return valid.indexOf(d) !== -1; });
  var filters = params.filters || {};
  var bulanNama = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

  var totalKosong = { labels: [], hadir: 0, ijin: 0, sakit: 0, alpha: 0, bukanGiliran: 0, infaq1: 0, infaq2: 0 };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Presensi');
  if (!sheet || sheet.getLastRow() < 2) return { dims: dims, rows: [], total: totalKosong };

  var maxCol = Math.max(sheet.getLastColumn(), 9);
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, maxCol).getValues();
  data = _presensiUnik_(data);   // catatan ganda pada sesi yang sama dihitung sekali (catatan terbaru)

  // Peta Jamaah: Kelompok, Kategori, Gender
  var jamaahMap = {};
  var sheetJamaah = ss.getSheetByName('Jamaah');
  if (sheetJamaah && sheetJamaah.getLastRow() >= 2) {
    var jRows = sheetJamaah.getRange(2, 1, sheetJamaah.getLastRow() - 1, 11).getValues();
    var kolIdJ = 0; try { kolIdJ = _kolomIdJamaah_(sheetJamaah); } catch (e) {}
    var idJ = kolIdJ ? sheetJamaah.getRange(2, kolIdJ, sheetJamaah.getLastRow() - 1, 1).getDisplayValues() : [];
    jRows.forEach(function(row, ix) {
      var nama = String(row[0] || '').trim();
      if (!nama) return;
      var info = {
        kelompok: String(row[2] || '-').trim() || '-',
        kategori: String(row[3] || '-').trim() || '-',
        gender: String(row[4] || '-').trim() || '-',
        klasifikasi: String(row[9] || '-').trim() || '-'
      };
      jamaahMap[nama.toLowerCase()] = info;
      jamaahMap['n:' + _lowNama_(nama)] = info;                 // nama dengan spasi ganda/aneh
      var idj = idJ[ix] ? String(idJ[ix][0] || '').trim() : '';
      if (idj) jamaahMap['id:' + idj] = info;                    // paling tepat: lewat ID Jamaah
    });
  }

  // Set filter (huruf kecil)
  var filterSet = {};
  valid.forEach(function(d) {
    var arr = filters[d];
    if (arr && arr.length) {
      var set = {};
      arr.forEach(function(v) { set[String(v).trim().toLowerCase()] = true; });
      filterSet[d] = set;
    }
  });

  var hariAcara = {};    // acara(kecil) -> {tanggal:1}
  var sessionInfaq = {}; // infaq per SESI (acara|tanggal), tidak dihitung per jamaah
  var groups = {};
  var total = { hadir: 0, ijin: 0, sakit: 0, alpha: 0, bukanGiliran: 0 };
  var totalRecords = 0;

  function tambahStatus(acc, status) {
    if (status === 'Hadir') acc.hadir++;
    else if (status === 'Ijin') acc.ijin++;
    else if (status === 'Sakit') acc.sakit++;
    else if (status === 'Bukan Giliran') acc.bukanGiliran++;
    else acc.alpha++;
  }

  // --- Satukan sesi dalam sehari (aturan sama dengan Rapor Kehadiran) ---
  // Satu jamaah + satu acara + satu tanggal = satu kehadiran. Hadir bila hadir di
  // SALAH SATU sesi (mis. Daerahan Pagi/Malam). Acara di ACARA_TIDAK_DIREKAP_
  // (mis. Sambung Kelompok, masih percobaan) tidak dihitung.
  var dikecualikan = (typeof ACARA_TIDAK_DIREKAP_ !== 'undefined') ? ACARA_TIDAK_DIREKAP_ : [];
  var gabungHari = {}, urutan = [], jenisInfaq = _jenisMap_();
  data.forEach(function(row) {
    var acara = String(row[1] || '').trim();
    var tanggalKey = normalisasiTanggalLaporan_(row[3]);
    if (!acara || !tanggalKey) return;
    if (dikecualikan.indexOf(acara.toLowerCase().replace(/\s+/g, ' ')) !== -1) return;
    var nama = String(row[4] || '').trim();
    var k = nama.toLowerCase() + '|' + acara.toLowerCase() + '|' + tanggalKey;
    var g = gabungHari[k];
    if (!g) { g = gabungHari[k] = { row: row, status: [], infaq: [] }; urutan.push(k); }
    g.status.push(normalisasiStatusBukanGiliran_(row[6]));
    // Acara Per Kelompok: infaq milik tiap kelompok, walau waktu & tempatnya tertulis sama.
    var kelInfaq = jenisInfaq[sesiTeks_(acara).toLowerCase()] === SESI_TERPUSAT ? '' : sesiKelKey_(row[5]);
    g.infaq.push({ key: [String(row[9] || '').trim().toLowerCase(), String(row[10] || '').trim().toLowerCase(), kelInfaq].join('|'),
      i1: parseFloat(row[7]) || 0, i2: parseFloat(row[8]) || 0 });
  });
  function statusHari(st) {
    if (st.indexOf('Hadir') !== -1) return 'Hadir';
    if (st.every(function(x) { return x === 'Bukan Giliran'; })) return 'Bukan Giliran';
    if (st.indexOf('Sakit') !== -1) return 'Sakit';
    if (st.indexOf('Ijin') !== -1) return 'Ijin';
    return 'Alpha';
  }

  urutan.forEach(function(kunciHari) {
    var gh = gabungHari[kunciHari];
    var row = gh.row;
    var acara = String(row[1] || '').trim();
    var tanggal = row[3];
    var tanggalKey = normalisasiTanggalLaporan_(tanggal);

    var nama = String(row[4] || '').trim();
    var kelompokRow = String(row[5] || '-').trim() || '-';
    var status = statusHari(gh.status);

    var idRow = row.length >= KOL_ID_PRESENSI_ ? String(row[KOL_ID_PRESENSI_ - 1] || '').trim() : '';
    var jm = (idRow && jamaahMap['id:' + idRow]) || jamaahMap[nama.toLowerCase()] || jamaahMap['n:' + _lowNama_(nama)] || { kelompok: kelompokRow, kategori: '-', gender: '-', klasifikasi: '-' };
    var kel = (jm.kelompok && jm.kelompok !== '-') ? jm.kelompok : kelompokRow;

    var d = tanggalLaporanToDate_(tanggal);
    var bulanKey = d ? (d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')) : '';
    var tahunKey = d ? String(d.getFullYear()) : '';

    var kategoriList = String(jm.kategori || '-').split(',')
      .map(function(x) { return x.trim(); })
      .filter(function(x) { return x !== ''; });
    if (!kategoriList.length) kategoriList = ['-'];

    // Klasifikasi bisa lebih dari satu (dipisah koma). Agar satu orang hanya tampil SATU kali,
    // hanya satu klasifikasi yang dipakai: yang pertama (atau yang pertama cocok dengan filter klasifikasi).
    var klasifikasiSemua = String(jm.klasifikasi || '-').split(',')
      .map(function(x) { return x.trim(); })
      .filter(function(x) { return x !== ''; });
    if (!klasifikasiSemua.length) klasifikasiSemua = ['-'];
    var klasifikasiPilih = klasifikasiSemua[0];
    if (filterSet.klasifikasi) {
      for (var ki = 0; ki < klasifikasiSemua.length; ki++) {
        if (filterSet.klasifikasi[klasifikasiSemua[ki].toLowerCase()]) { klasifikasiPilih = klasifikasiSemua[ki]; break; }
      }
    }
    var klasifikasiList = [klasifikasiPilih];

    var attrs = {
      acara: [acara],
      kelompok: [kel],
      personal: [nama || '-'],
      gender: [jm.gender || '-'],
      kategori: kategoriList,
      klasifikasi: klasifikasiList,
      sesi: [acara + '|' + tanggalKey],
      tanggal: [tanggalKey],
      bulan: [bulanKey],
      tahun: [tahunKey]
    };

    // Filter: setiap dimensi yang dipilih harus cocok (AND antar dimensi, OR antar nilai)
    for (var f in filterSet) {
      var cocok = attrs[f].some(function(v) { return filterSet[f][String(v).toLowerCase()]; });
      if (!cocok) return;
    }

    totalRecords++;
    tambahStatus(total, status);
    var hk = acara.toLowerCase();                       // tanggal acara yang berlangsung (untuk kelompok tanpa presensi)
    if (!hariAcara[hk]) hariAcara[hk] = {};
    hariAcara[hk][tanggalKey] = 1;

    // Infaq per SESI (acara + tanggal + waktu + tempat): ambil nilai non-zero pertama.
    // Pagi dan Malam (atau tiap kelompok) dihitung sebagai sesi terpisah.
    var sKeys = [];
    gh.infaq.forEach(function(x) {
      var sKey = acara.toLowerCase() + '|' + tanggalKey + '|' + x.key;
      if (sKeys.indexOf(sKey) === -1) sKeys.push(sKey);
      if (!sessionInfaq[sKey]) sessionInfaq[sKey] = { infaq1: 0, infaq2: 0 };
      if (!sessionInfaq[sKey].infaq1 && x.i1) sessionInfaq[sKey].infaq1 = x.i1;
      if (!sessionInfaq[sKey].infaq2 && x.i2) sessionInfaq[sKey].infaq2 = x.i2;
    });

    // Kombinasi grup (kategori ganda dipecah ke tiap kategori)
    var combos = [[]];
    dims.forEach(function(dim) {
      var vals = attrs[dim].filter(function(v) {
        return !filterSet[dim] || filterSet[dim][String(v).toLowerCase()];
      });
      var next = [];
      combos.forEach(function(c) {
        vals.forEach(function(v) { next.push(c.concat([v])); });
      });
      combos = next;
    });

    combos.forEach(function(combo) {
      var gKey = combo.join('||').toLowerCase();
      if (!groups[gKey]) {
        groups[gKey] = { vals: combo, hadir: 0, ijin: 0, sakit: 0, alpha: 0, bukanGiliran: 0, sessions: {} };
      }
      tambahStatus(groups[gKey], status);
      sKeys.forEach(function(sk) { groups[gKey].sessions[sk] = true; });
    });
  });

  if (!totalRecords) return { dims: dims, rows: [], total: totalKosong };

  function labelNilai(dim, v) {
    if (!v) return '-';
    if (dim === 'bulan') {
      var p = String(v).split('-');
      return (bulanNama[Number(p[1]) - 1] || v) + ' ' + p[0];
    }
    if (dim === 'tanggal') {
      var t = String(v).split('-');
      return t.length === 3 ? (Number(t[2]) + ' ' + (bulanNama[Number(t[1]) - 1] || t[1]) + ' ' + t[0]) : v;
    }
    if (dim === 'sesi') {
      var sesiParts = String(v).split('|');
      var tgl = sesiParts.slice(1).join('|').split('-');
      var labelTgl = tgl.length === 3 ? (Number(tgl[2]) + ' ' + (bulanNama[Number(tgl[1]) - 1] || tgl[1]) + ' ' + tgl[0]) : sesiParts.slice(1).join('|');
      return sesiParts[0] + ' — ' + labelTgl;
    }
    return v;
  }

  var rows = Object.keys(groups).map(function(k) {
    var g = groups[k];
    var inf1 = 0, inf2 = 0;
    Object.keys(g.sessions).forEach(function(s) {
      inf1 += sessionInfaq[s].infaq1;
      inf2 += sessionInfaq[s].infaq2;
    });
    return {
      raw: g.vals,
      labels: g.vals.map(function(v, i) { return labelNilai(dims[i], v); }),
      hadir: g.hadir, ijin: g.ijin, sakit: g.sakit, alpha: g.alpha, bukanGiliran: g.bukanGiliran,
      infaq1: inf1, infaq2: inf2
    };
  });

  rows.sort(function(a, b) {
    var sa = a.raw.join(' ').toLowerCase();
    var sb = b.raw.join(' ').toLowerCase();
    return sa.localeCompare(sb, 'id', { numeric: true });
  });
  rows.forEach(function(r) { delete r.raw; });

  var t1 = 0, t2 = 0;
  Object.keys(sessionInfaq).forEach(function(s) {
    t1 += sessionInfaq[s].infaq1;
    t2 += sessionInfaq[s].infaq2;
  });

  // Jumlah wajib hadir per kelompok bila TIDAK ada presensi tercatat sama sekali:
  // (jamaah yang acara wajibnya cocok) x (jumlah tanggal acara itu berlangsung di periode ini).
  var wajibKelompok = {};
  if (sheetJamaah && sheetJamaah.getLastRow() >= 2) {
    var jw = sheetJamaah.getRange(2, 1, sheetJamaah.getLastRow() - 1, 11).getDisplayValues();
    var kaPeta = _petaKeaktifan_();
    jw.forEach(function(row) {
      if (!String(row[0] || '').trim()) return;
      if (_tidakAktif_(kaPeta[_lowNama_(row[0])])) return;   // Jeda / Pindah tidak dihitung wajib hadir
      var kelJ = String(row[2] || '').trim().toLowerCase();
      if (!kelJ) return;
      if (filterSet.gender && !filterSet.gender[String(row[4] || '').trim().toLowerCase()]) return;
      String(row[10] || '').split(',').forEach(function(a) {
        a = a.trim().toLowerCase();
        if (!a || !hariAcara[a]) return;
        if (filterSet.acara && !filterSet.acara[a]) return;
        wajibKelompok[kelJ] = (wajibKelompok[kelJ] || 0) + Object.keys(hariAcara[a]).length;
      });
    });
  }

  return {
    dims: dims,
    rows: rows,
    wajibKelompok: wajibKelompok,
    total: {
      labels: [], hadir: total.hadir, ijin: total.ijin, sakit: total.sakit, alpha: total.alpha, bukanGiliran: total.bukanGiliran,
      infaq1: t1, infaq2: t2
    }
  };
}


/** Rekap presensi per jamaah dan per sesi acara untuk ID Card. */


/**
 * Histori presensi untuk submenu Laporan.
 * Mengelompokkan rekaman berdasarkan Acara + Tanggal + Jam + Tempat,
 * lalu mengembalikan kolom yang sama dengan Presensi Online.
 */
function getHistoriPresensiByAcara(acara) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Presensi');
  var hasil = { sessions: [] };
  var targetAcara = String(acara || '').trim().toLowerCase();
  if (!targetAcara || !sheet || sheet.getLastRow() < 2) return hasil;

  var maxCol = Math.max(sheet.getLastColumn(), 12);
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, maxCol).getValues();

  // Peta Dapukan (Klasifikasi) dari master Jamaah, sama dengan kolom Dapukan di Presensi Online.
  var petaDapukan = {};
  var petaGender = {};
  var petaKategori = {};
  var shJ = ss.getSheetByName('Jamaah');
  if (shJ && shJ.getLastRow() >= 2) {
    var jLastCol = shJ.getLastColumn();
    var headers = shJ.getRange(1, 1, 1, jLastCol).getDisplayValues()[0];
    var idxKlasifikasi = -1;
    for (var h = 0; h < headers.length; h++) {
      var hn = String(headers[h] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (hn.indexOf('klasifikasi') !== -1 || hn.indexOf('dapukan') !== -1) { idxKlasifikasi = h; break; }
    }
    var jRows = shJ.getRange(2, 1, shJ.getLastRow() - 1, jLastCol).getDisplayValues();
    jRows.forEach(function(r) {
      var nm = String(r[0] || '').trim().toLowerCase();
      if (nm) {
        petaDapukan[nm] = idxKlasifikasi >= 0 ? (r[idxKlasifikasi] || '-') : '-';
        petaGender[nm] = String(r[4] || '').trim(); // Kolom Gender pada sheet Jamaah
        petaKategori[nm] = String(r[3] || '').trim(); // Kolom Kategori pada sheet Jamaah
      }
    });
  }

  var groups = {}, infaqKel = {}, perKelompok = _jenisAcara_(acara) !== SESI_TERPUSAT;
  data.forEach(function(row) {
    var acaraRow = String(row[1] || '').trim();
    if (acaraRow.toLowerCase() !== targetAcara) return;
    var tanggalRaw = row[3];
    var tanggalKey = normalisasiTanggalOperator_(tanggalRaw);
    var tanggalLabel = '';
    if (Object.prototype.toString.call(tanggalRaw) === '[object Date]' && !isNaN(tanggalRaw.getTime())) {
      tanggalLabel = Utilities.formatDate(tanggalRaw, Session.getScriptTimeZone() || 'Asia/Jakarta', 'dd/MM/yyyy');
    } else {
      tanggalLabel = String(tanggalRaw || tanggalKey || '-');
    }
    var jam = normalisasiJamPresensi_(row[9]);
    var tempat = String(row[10] || '').trim();
    var key = [acaraRow.toLowerCase(), tanggalKey, jam, tempat.toLowerCase()].join('|');
    if (!groups[key]) {
      groups[key] = {
        acara: acaraRow, tanggal: tanggalKey, tanggalLabel: tanggalLabel,
        jam: jam, tempat: tempat,
        timestamp: row[0] instanceof Date ? row[0].getTime() : 0,
        infaq1: parseFloat(row[7]) || 0,
        infaq2: parseFloat(row[8]) || 0,
        rows: []
      };
      infaqKel[key] = {};
    }
    if (perKelompok) {   // Per Kelompok: jumlahkan infaq tiap kelompok (nilai non-nol pertama)
      var ik = sesiKelKey_(row[5]), m = infaqKel[key];
      if (!m[ik]) m[ik] = [0, 0];
      if (!m[ik][0]) m[ik][0] = parseFloat(row[7]) || 0;
      if (!m[ik][1]) m[ik][1] = parseFloat(row[8]) || 0;
      groups[key].infaq1 = Object.keys(m).reduce(function(t, k) { return t + m[k][0]; }, 0);
      groups[key].infaq2 = Object.keys(m).reduce(function(t, k) { return t + m[k][1]; }, 0);
    }
    var nama = String(row[4] || '').trim();
    if (!nama) return;
    groups[key].rows.push({
      nama: nama,
      dapukan: petaDapukan[nama.toLowerCase()] || '-',
      kelompok: String(row[5] || '').trim() || '-',
      gender: petaGender[nama.toLowerCase()] || '',
      kategori: petaKategori[nama.toLowerCase()] || '',
      status: String(row[6] || 'Alpha').trim() || 'Alpha',
      waktu: jam || String(row[9] || '').trim(),
      keterangan: String(row[11] || '').trim()
    });
    if (row[0] instanceof Date) groups[key].timestamp = Math.max(groups[key].timestamp, row[0].getTime());
  });

  hasil.sessions = Object.keys(groups).map(function(key) {
    var s = groups[key];
    s.rows.sort(function(a,b){ return a.nama.localeCompare(b.nama, 'id', {numeric:true, sensitivity:'base'}); });
    s.jumlah = s.rows.length;
    s.label = s.tanggalLabel + (s.jam ? ' • ' + s.jam : '') + (s.tempat ? ' • ' + s.tempat : '');
    return s;
  }).sort(function(a,b) {
    if (a.tanggal !== b.tanggal) return String(b.tanggal).localeCompare(String(a.tanggal));
    return (b.timestamp || 0) - (a.timestamp || 0);
  });
  return hasil;
}


// =========================================================
// TAMBAHAN: ACUAN ACARA BERULANG (terpisah dari JadwalAcara)
// Sheet dibuat otomatis tanpa mengubah struktur sheet lain.
// =========================================================
function _pastikanSheetAcuanAcara_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('AcuanAcara');
  if (!sheet) {
    sheet = ss.insertSheet('AcuanAcara');
    sheet.appendRow(['ID', 'Minggu Ke', 'Hari', 'Nama Acara', 'Jam', 'Tempat', 'Materi', 'Bulan']);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID', 'Minggu Ke', 'Hari', 'Nama Acara', 'Jam', 'Tempat', 'Materi', 'Bulan']);
  } else {
    if (sheet.getLastColumn() < 7) sheet.getRange(1, 7).setValue('Materi');
    if (sheet.getLastColumn() < 8 || !String(sheet.getRange(1, 8).getValue()).trim()) sheet.getRange(1, 8).setValue('Bulan');
  }
  return sheet;
}

// Kolom "Bulan" acuan: Setiap Bulan (kosong) | Bulan Ganjil | Bulan Genap.
function _normPeriodeAcuan_(v) {
  v = String(v || '').toLowerCase();
  return v.indexOf('ganjil') >= 0 ? 'Bulan Ganjil' : v.indexOf('genap') >= 0 ? 'Bulan Genap' : 'Setiap Bulan';
}
/** true bila acuan berlaku di bulan (0-11). */
function _acuanBerlakuBulan_(item, bln0) {
  var p = _normPeriodeAcuan_(item && item.periode), ganjil = (bln0 + 1) % 2 === 1;
  return p === 'Setiap Bulan' || (p === 'Bulan Ganjil' ? ganjil : !ganjil);
}

function getAcuanAcaraList() {
  var sheet = _pastikanSheetAcuanAcara_();
  if (sheet.getLastRow() < 2) return [];
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getDisplayValues();
  return data.map(function(r, i) {
    return { rowIndex: i + 2, id: r[0] || '', mingguKe: r[1] || '', hari: r[2] || '', namaAcara: r[3] || '', jam: r[4] || '', tempat: r[5] || '', materi: r[6] || '', periode: _normPeriodeAcuan_(r[7]) };
  }).filter(function(r) { return r.mingguKe || r.hari || r.namaAcara || r.jam || r.tempat || r.materi; })
    .sort(function(a, b) {
      var matchA = String(a.mingguKe || '').match(/[1-5]/);
      var matchB = String(b.mingguKe || '').match(/[1-5]/);
      var ma = matchA ? Number(matchA[0]) : 99;
      var mb = matchB ? Number(matchB[0]) : 99;
      if (ma !== mb) return ma - mb;
      // Urutan hari dimulai dari Minggu, bukan Senin.
      var dayOrder = { 'Minggu':0, 'Senin':1, 'Selasa':2, 'Rabu':3, 'Kamis':4, 'Jumat':5, 'Sabtu':6 };
      var ha = Object.prototype.hasOwnProperty.call(dayOrder, a.hari) ? dayOrder[a.hari] : 99;
      var hb = Object.prototype.hasOwnProperty.call(dayOrder, b.hari) ? dayOrder[b.hari] : 99;
      return ha - hb || String(a.namaAcara).localeCompare(String(b.namaAcara), 'id', {numeric:true});
    });
}

function simpanAcuanAcara(data) {
  if (!data) throw new Error('Data acuan acara kosong.');
  var mingguKe = String(data.mingguKe || '').trim();
  var hari = String(data.hari || '').trim();
  var namaAcara = String(data.namaAcara || '').trim();
  var jam = String(data.jam || '').trim();
  var tempat = String(data.tempat || '').trim();
  var materi = String(data.materi || '').trim();
  if (!mingguKe || !hari || !namaAcara || !jam || !tempat) throw new Error('Semua field wajib diisi.');
  var sheet = _pastikanSheetAcuanAcara_();
  var periode = _normPeriodeAcuan_(data.periode);
  var rowData = [data.id || ('ACU-' + new Date().getTime()), mingguKe, hari, namaAcara, jam, tempat, materi, periode === 'Setiap Bulan' ? '' : periode];
  if (data.rowIndex) {
    var row = parseInt(data.rowIndex, 10);
    if (!row || row < 2 || row > sheet.getLastRow()) throw new Error('Baris acuan acara tidak valid.');
    rowData[0] = sheet.getRange(row, 1).getValue() || rowData[0];
    sheet.getRange(row, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
  return 'Berhasil';
}

function hapusAcuanAcara(rowIndex) {
  var sheet = _pastikanSheetAcuanAcara_();
  var row = parseInt(rowIndex, 10);
  if (!row || row < 2 || row > sheet.getLastRow()) throw new Error('Baris acuan acara tidak valid.');
  sheet.deleteRow(row);
  return 'Berhasil';
}


// ==========================================
// PETUGAS ACARA: FORM, PILIHAN JAMAAH, DAN TABEL
// ==========================================
function _pastikanSheetPetugas_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Petugas');
  var headers = ['ID', 'Bulan', 'Tahun', 'Nama Acara', 'Nama Job', 'Nama Personal', 'Tanggal Simpan'];
  if (!sh) {
    sh = ss.insertSheet('Petugas');
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    var oldHeaders = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), headers.length)).getDisplayValues()[0];
    headers.forEach(function(h, i) { if (!oldHeaders[i]) sh.getRange(1, i + 1).setValue(h); });
  }
  return sh;
}

function getPetugasDropdownData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var master = ss.getSheetByName('AcaraWajib');
  var acara = [];
  if (master && master.getLastRow() > 1) {
    acara = master.getRange(2, 1, master.getLastRow() - 1, 1).getDisplayValues().map(function(r) { return String(r[0] || '').trim(); }).filter(Boolean);
  }
  acara = sortAlphabetically(acara.filter(function(v, i, a) { return a.map(function(x){return x.toLowerCase();}).indexOf(v.toLowerCase()) === i; }));

  var sh = ss.getSheetByName('Jamaah');
  var byClass = { penerobos: [], pengurus: [], keimaman: [] };
  if (sh && sh.getLastRow() > 1) {
    var vals = sh.getDataRange().getDisplayValues();
    var headers = vals[0].map(function(v) { return String(v || '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''); });
    var ixNama = headers.indexOf('namalengkap'); if (ixNama < 0) ixNama = headers.indexOf('nama'); if (ixNama < 0) ixNama = 0;
    var ixKlas = headers.indexOf('klasifikasi'); if (ixKlas < 0) ixKlas = headers.indexOf('dapukan'); if (ixKlas < 0) ixKlas = 9;
    vals.slice(1).forEach(function(row) {
      var nama = String(row[ixNama] || '').trim();
      var klas = String(row[ixKlas] || '').toLowerCase();
      if (!nama) return;
      if (klas.indexOf('penerobos desa') !== -1) byClass.penerobos.push(nama);
      if (klas.indexOf('pengurus desa') !== -1) byClass.pengurus.push(nama);
      if (klas.indexOf('keimaman desa') !== -1) byClass.keimaman.push(nama);
    });
  }
  Object.keys(byClass).forEach(function(k) {
    byClass[k] = sortAlphabetically(byClass[k].filter(function(v, i, a) { return a.map(function(x){return x.toLowerCase();}).indexOf(v.toLowerCase()) === i; }));
  });
  return { acaraWajib: acara, penerobos: byClass.penerobos, pengurus: byClass.pengurus, keimaman: byClass.keimaman };
}

// Semua acara musyawarah tidak memakai petugas nasehat (N. Pengisian & Nasehat Akhir).
function _jobDilarang_(acara, job) {
  return /musyawarah/i.test(String(acara || '')) && /pengisian|nasehat/i.test(String(job || ''));
}

function simpanPetugasAcara(data, editKey) {
  if (!data) throw new Error('Data petugas belum diisi.');
  var bulan = String(data.bulan || '').trim();
  var tahun = String(data.tahun || '').trim();
  var acara = String(data.namaAcara || '').trim();
  if (!bulan || !tahun || !acara) throw new Error('Bulan, tahun, dan nama acara wajib dipilih.');
  var jobs = Array.isArray(data.jobs) ? data.jobs : [];
  var entries = jobs.map(function(j) {
    return { job: String(j.job || '').trim(), personal: String(j.personal || '').trim() };
  }).filter(function(j) { return j.job && j.personal && !_jobDilarang_(acara, j.job); });
  if (!entries.length) throw new Error('Pilih atau isi minimal satu nama petugas.');
  var sh = _pastikanSheetPetugas_();
  // Saat mode edit, hapus data lama untuk kunci acara lama sebelum menyimpan versi baru.
  if (editKey && editKey.bulan !== undefined) {
    var valsLama = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues() : [];
    var hapusRows = [];
    valsLama.forEach(function(r, i) {
      if (String(r[1] || '').trim() === String(editKey.bulan || '').trim() &&
          String(r[2] || '').trim() === String(editKey.tahun || '').trim() &&
          String(r[3] || '').trim() === String(editKey.namaAcara || '').trim()) hapusRows.push(i + 2);
    });
    hapusRows.reverse().forEach(function(row) { sh.deleteRow(row); });
  }
  var now = new Date();
  var rows = entries.map(function(j) {
    return ['PTG-' + now.getTime() + '-' + Math.floor(Math.random() * 1000000), bulan, tahun, acara, j.job, j.personal, now];
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  _sinkronkanRekapPetugas_();
  return editKey ? 'Berhasil memperbarui ' + rows.length + ' petugas.' : 'Berhasil menyimpan ' + rows.length + ' petugas.';
}

// Membuat tabel ringkasan lebar seperti contoh: satu baris per acara.
// Sheet Petugas tetap menjadi penyimpanan data per job agar fitur daftar/hapus tetap kompatibel.
function _sinkronkanRekapPetugas_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sumber = _pastikanSheetPetugas_();
  var namaRekap = 'Rekap Petugas';
  var rekap = ss.getSheetByName(namaRekap) || ss.insertSheet(namaRekap);
  var headers = ['No', 'Bulan Tahun', 'Nama Acara', 'MC', 'Mubalegh', 'Nasehat Pengisian', 'Nasehat Akhir'];
  // Bersihkan petugas nasehat yang terlanjur tersimpan untuk acara musyawarah.
  if (sumber.getLastRow() > 1) {
    var mentah = sumber.getRange(2, 1, sumber.getLastRow() - 1, 7).getValues();
    var bersih = mentah.filter(function(r) { return !_jobDilarang_(r[3], r[4]); });
    if (bersih.length !== mentah.length) {
      sumber.getRange(2, 1, mentah.length, 7).clearContent();
      if (bersih.length) sumber.getRange(2, 1, bersih.length, 7).setValues(bersih);
    }
  }
  var data = sumber.getLastRow() > 1 ? sumber.getRange(2, 1, sumber.getLastRow() - 1, 7).getDisplayValues() : [];
  var map = {};
  var urutan = [];
  data.forEach(function(r) {
    var bulan = String(r[1] || '').trim(), tahun = String(r[2] || '').trim();
    var acara = String(r[3] || '').trim(), job = String(r[4] || '').trim(), personal = String(r[5] || '').trim();
    if (!acara) return;
    var key = [tahun, bulan, acara].join('||');
    if (!map[key]) {
      map[key] = {bulan: bulan, tahun: tahun, acara: acara, MC: '', Mubalegh: '', 'Nasehat Pengisian': '', 'Nasehat Akhir': ''};
      urutan.push(key);
    }
    if (personal && (job === 'N. Pengisian 1' || job === 'N. Pengisian 2')) { if (!map[key]['Nasehat Pengisian']) map[key]['Nasehat Pengisian'] = personal; }
    else if (personal && Object.prototype.hasOwnProperty.call(map[key], job)) map[key][job] = personal;
  });
  var idxBulan = {'Januari':1,'Februari':2,'Maret':3,'April':4,'Mei':5,'Juni':6,'Juli':7,'Agustus':8,'September':9,'Oktober':10,'November':11,'Desember':12};
  urutan.sort(function(a,b) {
    var x=map[a], y=map[b];
    return (Number(x.tahun)-Number(y.tahun)) || ((idxBulan[x.bulan]||0)-(idxBulan[y.bulan]||0)) || x.acara.localeCompare(y.acara,'id',{sensitivity:'base'});
  });
  var out = [headers].concat(urutan.map(function(key,i) {
    var x=map[key];
    return [i+1, (x.bulan ? x.bulan.substring(0,3) : '') + (x.tahun ? ' ' + x.tahun : ''), x.acara, x.MC, x.Mubalegh, x['Nasehat Pengisian'], x['Nasehat Akhir']];
  }));
  rekap.clearContents();
  rekap.getRange(1,1,out.length,headers.length).setValues(out);
  rekap.getRange(1,1,1,headers.length).setFontWeight('bold').setBackground('#176747').setFontColor('#ffffff');
  rekap.setFrozenRows(1);
  rekap.autoResizeColumns(1, headers.length);
  if (out.length > 1) rekap.getRange(2,1,out.length-1,1).setNumberFormat('0');
  return rekap;
}

// Mengambil petugas berdasarkan bulan/tahun dari tanggal jadwal dan nama acara.
// Data Petugas saat ini disimpan per bulan+tahun+acara, bukan tanggal lengkap.
function getPetugasUntukJadwal(tanggal, namaAcara, waktu, bulanSiklus, tahunSiklus, hanyaBaca) {
  // Pastikan aturan tetap Sambung Desa juga berlaku pada data lama yang sebelumnya kosong.
  if (!hanyaBaca && /^sambung desa$/i.test(String(namaAcara || '').trim())) _pastikanNasehatSambungDesa_();
  tanggal = String(tanggal || '').trim();
  namaAcara = String(namaAcara || '').trim();
  if (!tanggal || !namaAcara) return null;
  var bagian = tanggal.split('-');
  if (bagian.length !== 3) return null;
  var tahun = bagian[0];
  var nomorBulan = parseInt(bagian[1], 10);
  var daftarBulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var bulan = String(bulanSiklus || daftarBulan[nomorBulan - 1] || '');
  if (tahunSiklus) tahun = String(tahunSiklus);
  if (!bulan || daftarBulan.indexOf(bulan) < 0) return null;

  var sh = _pastikanSheetPetugas_();
  if (sh.getLastRow() < 2) return null;
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues();
  var hasil = {mc:'', mubalegh:'', pengisian1:'', pengisian2:'', nasehatAkhir:''};
  var ditemukan = false;
  rows.forEach(function(r) {
    if (String(r[1] || '').trim().toLowerCase() !== bulan.toLowerCase() ||
        String(r[2] || '').trim() !== tahun ||
        String(r[3] || '').trim().toLowerCase() !== namaAcara.toLowerCase()) return;
    ditemukan = true;
    if (_jobDilarang_(r[3], r[4])) return;
    var job = String(r[4] || '').trim().toLowerCase();
    var personal = String(r[5] || '').trim();
    if (job === 'mc') hasil.mc = personal;
    else if (job === 'mubalegh') hasil.mubalegh = personal;
    else if (job === 'n. pengisian 1' || job === 'nasehat pengisian') hasil.pengisian1 = personal;
    else if (job === 'n. pengisian 2' && !hasil.pengisian1) hasil.pengisian1 = personal;
    else if (job === 'nasehat akhir') hasil.nasehatAkhir = personal;
  });
  if (!ditemukan && /^daerahan daerah$/i.test(namaAcara)) {
    var malam = /maghrib|magrib|isya|19|20/i.test(String(waktu || ''));
    return getPetugasUntukJadwal(tanggal, 'Daerahan Daerah ' + (malam ? 'Malam' : 'Pagi'), waktu, bulanSiklus, tahunSiklus, hanyaBaca);
  }
  // Daerahan Daerah: selain MC, petugasnya Pengurus Daerah (juga bila belum ada susunan tersimpan).
  if (/^daerahan daerah( pagi| malam)?$/i.test(namaAcara)) {
    if (!hasil.mubalegh) hasil.mubalegh = PETUGAS_PENGURUS_DAERAH_;
    if (!hasil.pengisian1) hasil.pengisian1 = PETUGAS_PENGURUS_DAERAH_;
    if (!hasil.nasehatAkhir) hasil.nasehatAkhir = PETUGAS_PENGURUS_DAERAH_;
    return hasil;
  }
  // Pengaman terakhir: Sambung Desa selalu memakai P. Setiyono untuk Nasehat Akhir.
  if (/^sambung desa$/i.test(namaAcara) && !String(hasil.nasehatAkhir || '').trim()) {
    hasil.nasehatAkhir = NASEHAT_AKHIR_SAMBUNG_DESA_;
  }
  return ditemukan || /^sambung desa$/i.test(namaAcara) ? hasil : null;
}

function getPetugasAcaraList() {
  // Perbaiki data Sambung Desa lama agar tabel rekap juga menampilkan penugasan tetap.
  _pastikanNasehatSambungDesa_();
  var sh = _pastikanSheetPetugas_();
  if (sh.getLastRow() < 2) return [];
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues();
  return vals.map(function(r, i) {
    return { rowIndex: i + 2, id: r[0] || '', bulan: r[1] || '', tahun: r[2] || '', namaAcara: r[3] || '', namaJob: r[4] || '', namaPersonal: r[5] || '' };
  }).filter(function(x) { return (x.namaAcara || x.namaPersonal) && !_jobDilarang_(x.namaAcara, x.namaJob); });
}


// ==========================================
// SUSUNAN PETUGAS OTOMATIS (giliran per bulan)
// Peran: MC, Pemateri (disimpan sebagai job "Mubalegh"), N. Pengisian 1/2, Nasehat Akhir.
// ==========================================
var KEIMAMAN_DESA_ = ['P. Setiyono', 'P. Agung Setiawan', 'P. Ali Agung'];
// Aturan petugas disetujui Pak Agung 12 Des 2026:
// - Nasehat Pengisian Sambung Desa hanya Wakil Imam Desa, bergiliran.
// - Nasehat Pengisian Pengurus Total Desa: Tim 7 Desa tanpa P. Azhar (sudah jadi pemateri), ditambah P. Royan Nur dan Topan Dullah (Pak Agung 24 Des 2026).
// - Nasehat Pengisian Donatur Desa: P. Pujiyanto, P. Suwono, P. Topan Hariyudi.
// - Muda Mudi Desa: Nasehat Pengisian Ketua Muda Mudi Desa; Nasehat Akhir Keimaman Desa + P. Firdo Maulana.
// - Ibu Ibu Sedesa: Nasehat Akhir Keimaman Desa bergantian; tiap Imam Kelompok 1x setahun saat kelompoknya
//   ketempatan (tempat dibaca dari Jadwal Acara); Imam Dinoyo (tidak ketempatan) 1x saat acara di Candi Badut.
var PENGISIAN_SAMBUNG_DESA_ = ['P. Agung Setiawan', 'P. Ali Agung'];
var PENGISIAN_PENGURUS_TOTAL_ = ['P. Alim Muslimin', 'P. Yusuf Wahyudi', 'P. Pujiyanto', 'P. Topan Hariyudi', 'P. Suwono', 'P. Royan Nur', 'Topan Dullah'];
var PENGISIAN_DONATUR_ = ['P. Pujiyanto', 'P. Suwono', 'P. Topan Hariyudi'];
var PENGISIAN_MUDA_MUDI_ = ['Podang Bin Nurhadi'];
var AKHIR_MUDA_MUDI_TAMBAHAN_ = ['P. Firdo Maulana'];
// Aturan tambahan Pak Agung 24 Des 2026:
// - MC: Penerobos Desa dalam SATU giliran urut waktu untuk semua acara (bukan lagi per jenis acara).
// - Pemateri Ibu Ibu Sedesa: Tim Keilmuan Ibu Ibu Desa (susunan Proker Ibu-Ibu 2027), bergiliran.
//   Petugas yang sudah ditulis di Jadwal Acara (jadwal khusus Proker) tetap didahulukan.
// Petugas yang sedang ijin (tanggal awal & akhir ikut dihitung): dilewati dalam giliran otomatis, urutan yang lain tetap.
var IJIN_PETUGAS_ = [
  { nama: 'Ryan Ardhita', dari: '2026-12-24', sampai: '2027-02-28' }   // Pak Agung 24 Des 2026
];
var KEILMUAN_IBU_ = ['B. Winda Fibriani', 'B. Yesi Firdo', 'B. Intan Aan', 'B. Kiki Yusuf', 'B. Fanny Ubaid', 'B. Azalia Rohman', 'B. Imelda Fauzan', 'B. Winny Wetta', 'B. Rani Irianto'];
var IMAM_KELOMPOK_ = { 'Candi Badut': 'P. Abdul Salam', 'Gasek': 'P. Soetamto', 'Dinoyo': 'P. Khairul Anam', 'Landungsari': 'P. Pujiyanto' };
var IMAM_KELOMPOK_TANPA_TEMPAT_ = { 'Dinoyo': 'Candi Badut' };   // kelompok yang tidak ketempatan -> mendapat jatah di kelompok ini
var NASEHAT_AKHIR_SAMBUNG_DESA_ = 'P. Setiyono';

// Memastikan setiap grup Sambung Desa yang sudah tercatat memiliki Nasehat Akhir tetap.
// Fungsi ini sekaligus memperbaiki data lama yang sebelumnya tersimpan kosong.
function _pastikanNasehatSambungDesa_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = _pastikanSheetPetugas_();
    if (sh.getLastRow() < 2) return 0;
    var data = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues();
    var grup = {};
    data.forEach(function(r, i) {
      if (!/^sambung desa$/i.test(String(r[3] || '').trim())) return;
      var key = String(r[1] || '').trim() + '|' + String(r[2] || '').trim();
      if (!grup[key]) grup[key] = { bulan: String(r[1] || '').trim(), tahun: String(r[2] || '').trim(), barisAkhir: 0, personal: '' };
      if (String(r[4] || '').trim().toLowerCase() === 'nasehat akhir') {
        grup[key].barisAkhir = i + 2;
        grup[key].personal = String(r[5] || '').trim();
      }
    });
    var now = new Date(), tambah = [];
    Object.keys(grup).forEach(function(key) {
      var g = grup[key];
      if (g.personal) return;
      if (g.barisAkhir) {
        sh.getRange(g.barisAkhir, 6).setValue(NASEHAT_AKHIR_SAMBUNG_DESA_);
      } else {
        tambah.push(['PTG-' + now.getTime() + '-' + Math.floor(Math.random() * 1e6), g.bulan, g.tahun, 'Sambung Desa', 'Nasehat Akhir', NASEHAT_AKHIR_SAMBUNG_DESA_, now]);
      }
    });
    if (tambah.length) sh.getRange(sh.getLastRow() + 1, 1, tambah.length, 7).setValues(tambah);
    if (Object.keys(grup).length) _sinkronkanRekapPetugas_();
    return tambah.length;
  } finally {
    lock.releaseLock();
  }
}
// Acara musyawarah (apa pun) tidak memakai petugas.
function _acaraTanpaPetugas_(nama) { return /musyawarah/i.test(String(nama || '')); }
// mc: true = Penerobos Desa, satu giliran urut waktu untuk semua acara.
// pemateri: true = Mubalegh Desa, 'tugasan' = Mubalegh Tugasan (laki-laki), 'keilmuan' = Tim Keilmuan Ibu Ibu.
// pengisian: 'wakil' (Wakil Imam Desa) | 'tim7' | 'donatur' | 'mumi' | 'pengurus' | 'agniyak' | 'manual' | ''.
// akhir: true = digilir Keimaman Desa, 'tetap' = P. Setiyono, 'mumi' = Keimaman + P. Firdo, 'ibu' = Keimaman + Imam Kelompok 1x/thn.
// Giliran selain MC dihitung per jenis acara: tiap acara punya urutan petugasnya sendiri.
var SUSUNAN_PETUGAS_ACARA_ = [
  { acara: 'Daerahan Daerah Pagi',  acuan: 'Daerahan Daerah', sesi: 'pagi',  mc: true, pemateri: false, pengisian: '',         akhir: false, daerah: true },
  { acara: 'Daerahan Daerah Malam', acuan: 'Daerahan Daerah', sesi: 'malam', mc: true, pemateri: false, pengisian: '',         akhir: false, daerah: true },
  { acara: 'Mubalegh Sedesa',       acuan: 'Mubalegh Sedesa',                mc: true, pemateri: true,  pengisian: '',         akhir: true },
  { acara: 'Pengurus Total Desa',   acuan: 'Pengurus Total Desa',            mc: true, pemateri: true,  pengisian: 'tim7',     akhir: true },
  { acara: 'Sambung Desa',          acuan: 'Sambung Desa',                   mc: true, pemateri: true,  pengisian: 'wakil',    akhir: 'tetap' },
  { acara: 'Muda Mudi Desa',        acuan: 'Muda Mudi Desa',                 mc: true, pemateri: 'tugasan', pengisian: 'mumi', akhir: 'mumi' },
  { acara: 'Donatur Desa',          acuan: 'Donatur Desa',                   mc: true, pemateri: true,  pengisian: 'donatur',  akhir: true },
  { acara: 'Ibu Ibu Sedesa',        acuan: 'Ibu Ibu Sedesa',                 mc: false, pemateri: 'keilmuan', pengisian: '',   akhir: 'ibu' }
];
var PETUGAS_PENGURUS_DAERAH_ = 'Pengurus Daerah';
var BULAN_ID_ = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

function _normNama_(s) { return String(s || '').toLowerCase().replace(/^\s*(p|bp|bpk|pak|bapak|h|ust|ustadz)\.?\s+/, '').replace(/[^a-z0-9]/g, ''); }

// Cocokkan nama tetap (mis. "P. Ali Agung") dengan nama di data jamaah bila ada.
function _cocokkanNamaJamaah_(namaTetap, semuaNama) {
  var kunci = _normNama_(namaTetap);
  for (var i = 0; i < semuaNama.length; i++) if (_normNama_(semuaNama[i]) === kunci) return semuaNama[i];
  for (var j = 0; j < semuaNama.length; j++) { var n = _normNama_(semuaNama[j]); if (n && (n.indexOf(kunci) >= 0 || kunci.indexOf(n) >= 0) && Math.min(n.length, kunci.length) >= 6) return semuaNama[j]; }
  return namaTetap;
}

function _poolPetugasDesa_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  var pool = { penerobos: [], mubalegh: [], tugasan: [], tugasanPutra: [], pengurusAll: [], agniyak: [], keimamanKlas: [], semua: [], jamaah: [] };
  if (sh && sh.getLastRow() > 1) {
    var vals = sh.getDataRange().getDisplayValues();
    var h = vals[0].map(function (v) { return String(v || '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''); });
    var ixNama = h.indexOf('namalengkap'); if (ixNama < 0) ixNama = h.indexOf('nama'); if (ixNama < 0) ixNama = 0;
    var ixKlas = h.indexOf('klasifikasi'); if (ixKlas < 0) ixKlas = h.indexOf('dapukan'); if (ixKlas < 0) ixKlas = 9;
    var ixGender = h.indexOf('gender'); if (ixGender < 0) ixGender = h.indexOf('jeniskelamin');
    vals.slice(1).forEach(function (r) {
      var nama = String(r[ixNama] || '').trim(), k = String(r[ixKlas] || '').toLowerCase();
      if (!nama) return;
      pool.jamaah.push(nama);
      if (k.indexOf('mubalegh tugasan') >= 0 && !(ixGender >= 0 && /perempuan|wanita/i.test(String(r[ixGender] || '')))) pool.tugasanPutra.push(nama);
      if (k.indexOf('penerobos desa') >= 0) pool.penerobos.push(nama);
      if (k.indexOf('mubalegh desa') >= 0) pool.mubalegh.push(nama);
      if (k.indexOf('mubalegh tugasan') >= 0) pool.tugasan.push(nama);
      if (k.indexOf('pengurus desa') >= 0) pool.pengurusAll.push(nama);
      if (/agniya'?k desa/.test(k)) pool.agniyak.push(nama);
      if (k.indexOf('keimaman desa') >= 0) pool.keimamanKlas.push(nama);
      if (k.indexOf('desa') >= 0) pool.semua.push(nama);
    });
  }
  var uniq = function (a) { var s = {}; return sortAlphabetically(a.filter(function (x) { var k = x.toLowerCase(); if (s[k]) return false; s[k] = 1; return true; })); };
  Object.keys(pool).forEach(function (k) { pool[k] = uniq(pool[k]); });
  var namaJamaah = pool.semua.concat(pool.keimamanKlas, pool.jamaah);
  var cocok = function (daftar) { return daftar.map(function (n) { return _cocokkanNamaJamaah_(n, namaJamaah); }); };
  pool.keimaman = cocok(KEIMAMAN_DESA_);
  pool.pengisianSambung = cocok(PENGISIAN_SAMBUNG_DESA_);
  pool.pengisianTim7 = cocok(PENGISIAN_PENGURUS_TOTAL_);
  pool.pengisianDonatur = cocok(PENGISIAN_DONATUR_);
  pool.pengisianMumi = cocok(PENGISIAN_MUDA_MUDI_);
  pool.keilmuanIbu = cocok(KEILMUAN_IBU_);
  pool.akhirMumi = pool.keimaman.concat(cocok(AKHIR_MUDA_MUDI_TAMBAHAN_));
  pool.imamKelompok = {};
  Object.keys(IMAM_KELOMPOK_).forEach(function (k) { pool.imamKelompok[k] = _cocokkanNamaJamaah_(IMAM_KELOMPOK_[k], namaJamaah); });
  pool.akhirSambung = _cocokkanNamaJamaah_(NASEHAT_AKHIR_SAMBUNG_DESA_, namaJamaah);
  delete pool.jamaah;
  var kecuali = {};
  pool.penerobos.concat(pool.keimaman, pool.keimamanKlas).forEach(function (n) { kecuali[_normNama_(n)] = 1; });
  pool.pengurus = pool.pengurusAll.filter(function (n) { return !kecuali[_normNama_(n)]; });
  pool.semua = uniq(pool.semua.concat(pool.keimaman));
  return pool;
}

// Aturan "Minggu Ke" desa: Minggu Ke-1 dimulai hari Minggu pertama dalam bulan;
// bila hari Minggu pertama jatuh tanggal 1, Minggu Ke-1 dimulai tanggal 8.
function _awalMingguPertama_(tahun, bln0) {
  var d1 = new Date(tahun, bln0, 1), tgl = 1 + (7 - d1.getDay()) % 7;
  if (tgl === 1) tgl = 8;
  return new Date(tahun, bln0, tgl);
}
// Tanggal dari Minggu Ke-n + hari. Bisa jatuh di awal bulan berikutnya (sebelum Minggu Ke-1 bulan itu).
function _tanggalDariAcuan_(tahun, bln0, mingguKe, hari) {
  var hariIdx = ['minggu','senin','selasa','rabu','kamis','jumat','sabtu'].indexOf(String(hari || '').trim().toLowerCase().replace("jum'at", 'jumat'));
  var n = Number((String(mingguKe || '').match(/[1-5]/) || [0])[0]);
  if (hariIdx < 0 || !n) return null;
  var awal = _awalMingguPertama_(tahun, bln0);
  var t = new Date(awal.getFullYear(), awal.getMonth(), awal.getDate() + (n - 1) * 7 + hariIdx);
  if (t >= _awalMingguPertama_(tahun, bln0 + 1)) return null;
  return t;
}
/** Minggu Ke berapa (1-5) sebuah tanggal, beserta bulan siklusnya. */
function getMingguKeDariTanggal(tanggal) {
  var p = String(tanggal || '').split('-'); if (p.length < 3) return null;
  var t = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  var awal = _awalMingguPertama_(t.getFullYear(), t.getMonth());
  if (t < awal) awal = _awalMingguPertama_(t.getFullYear(), t.getMonth() - 1);
  return { mingguKe: Math.floor((t - awal) / 864e5 / 7) + 1, bulan: BULAN_ID_[awal.getMonth()], tahun: awal.getFullYear() };
}

// Riwayat tugas: kunci job|nama -> {terakhir: yyyymm, jumlah}. lewati(bulanIdx0, tahun) -> true untuk bulan yang diabaikan.
function _riwayatPetugas_(lewati) {
  var sh = _pastikanSheetPetugas_(), hasil = {}, urutan = {};
  if (sh.getLastRow() < 2) return hasil;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues().forEach(function (r) {
    var bi = BULAN_ID_.indexOf(String(r[1]).trim()), th = Number(r[2]);
    if (bi < 0 || !th || (lewati && lewati(bi, th))) return;
    var ym = th * 100 + bi + 1; urutan[ym] = (urutan[ym] || 0) + 1;   // urutan baris = urutan tanggal dalam bulan
    _catatRiwayat_(hasil, ym * 1000 + urutan[ym], String(r[4]).trim(), r[5], r[3]);
  });
  return hasil;
}
function _catatRiwayat_(riwayat, ym, job, nama, acara) {
  if (!String(nama || '').trim()) return;
  nama = String(nama).replace(/^\s*(bu|ibu)\.?\s+/i, 'B. ');   // "Bu Yesi Firdo" = "B. Yesi Firdo"
  job = String(job).trim().toLowerCase().replace(/n\. pengisian \d/, 'pengisian').replace(/^nasehat pengisian$/, 'pengisian');
  var keys = [job + '|' + _normNama_(nama)];
  if (acara) keys.push(job + '@' + String(acara).trim().toLowerCase() + '|' + _normNama_(nama));
  keys.forEach(function (k) {
    if (!riwayat[k]) riwayat[k] = { terakhir: 0, jumlah: 0 };
    riwayat[k].jumlah++; if (ym > riwayat[k].terakhir) riwayat[k].terakhir = ym;
  });
}

function _pilihGiliran_(pool, job, riwayat, terpakaiBulan, hindari, salt, acara) {
  var jobAcara = job + '@' + String(acara || '').trim().toLowerCase();
  var kand = pool.filter(function (n) { return !hindari[_normNama_(n)]; });
  if (!kand.length) return '';
  kand.sort(function (a, b) {
    var ka = job + '|' + _normNama_(a), kb = job + '|' + _normNama_(b);
    var ta = terpakaiBulan[ka] || 0, tb = terpakaiBulan[kb] || 0;
    if (ta !== tb) return ta - tb;
    // Giliran per jenis acara: yang paling lama tidak memegang tugas ini DI ACARA INI didahulukan.
    var xa = (riwayat[jobAcara + '|' + _normNama_(a)] || {}).terakhir || 0, xb = (riwayat[jobAcara + '|' + _normNama_(b)] || {}).terakhir || 0;
    if (xa !== xb) return xa - xb;
    var la = (riwayat[ka] || {}).terakhir || 0, lb = (riwayat[kb] || {}).terakhir || 0;
    var ma = Math.floor(la / 1000), mb = Math.floor(lb / 1000);
    if (ma !== mb) return ma - mb;               // lalu yang lebih lama tidak bertugas (per bulan)
    var ra = riwayat[ka] || { terakhir: 0, jumlah: 0 }, rb = riwayat[kb] || { terakhir: 0, jumlah: 0 };
    if (ra.terakhir !== rb.terakhir) return ra.terakhir - rb.terakhir;
    if (ra.jumlah !== rb.jumlah) return ra.jumlah - rb.jumlah;
    return ((pool.indexOf(a) + salt) % pool.length) - ((pool.indexOf(b) + salt) % pool.length);
  });
  var pilih = kand[0], kunci = job + '|' + _normNama_(pilih);
  terpakaiBulan[kunci] = (terpakaiBulan[kunci] || 0) + 1;
  hindari[_normNama_(pilih)] = 1;
  return pilih;
}

// MC: satu giliran bersama urut waktu. Yang paling lama tidak menjadi MC (di acara apa pun) didahulukan.
// Penerobos yang sedang ijin dilewati saat tiba gilirannya, lalu giliran berlanjut ke urutan berikutnya.
function _pilihMcUrutWaktu_(pool, riwayat, hindari, salt, ijin, ym) {
  var kand = pool.filter(function (n) { return !hindari[_normNama_(n)]; });
  if (!kand.length) return '';
  var akhir = function (n) { return (riwayat['mc|' + _normNama_(n)] || {}).terakhir || 0; };
  kand.sort(function (a, b) {
    return akhir(a) - akhir(b) || ((pool.indexOf(a) + salt) % pool.length) - ((pool.indexOf(b) + salt) % pool.length);
  });
  while (kand.length && ijin[_normNama_(kand[0])]) {
    _catatRiwayat_(riwayat, ym - 1, 'MC', kand[0]);   // gilirannya dianggap lewat
    kand.shift();
  }
  if (!kand.length) return '';
  hindari[_normNama_(kand[0])] = 1;
  return kand[0];
}

function _petugasIjin_(tanggal) {
  var hasil = {};
  if (!tanggal) return hasil;
  var p = function (n) { return ('0' + n).slice(-2); };
  var t = tanggal.getFullYear() + '-' + p(tanggal.getMonth() + 1) + '-' + p(tanggal.getDate());
  IJIN_PETUGAS_.forEach(function (x) { if (t >= x.dari && t <= x.sampai) hasil[_normNama_(x.nama)] = 1; });
  return hasil;
}

function _jadwalSusunanBulan_(bulan, tahun, acuan) {
  var bi = BULAN_ID_.indexOf(bulan);
  acuan = acuan || getAcuanAcaraList();
  return SUSUNAN_PETUGAS_ACARA_.filter(function (cfg) { return !_acaraTanpaPetugas_(cfg.acara); }).map(function (cfg, urut) {
    var cocok = acuan.filter(function (a) { return String(a.namaAcara).trim().toLowerCase() === cfg.acuan.toLowerCase() && _acuanBerlakuBulan_(a, bi); });
    if (cfg.sesi) {
      cocok = cocok.filter(function (a) { var malam = /maghrib|magrib|isya|19|20/i.test(a.jam); return cfg.sesi === 'malam' ? malam : !malam; });
    }
    var a = cocok[0] || null, t = a ? _tanggalDariAcuan_(tahun, bi, a.mingguKe, a.hari) : null, tempat = '', khusus = null;
    if (cfg.akhir === 'ibu') {
      var jd = _jadwalTersimpanSiklus_(cfg.acuan, bulan, tahun);
      if (jd) { t = jd.tanggal; tempat = jd.tempat; khusus = jd; }
    }
    return { cfg: cfg, urut: urut, acuan: a, tanggal: t, tempat: tempat, khusus: khusus };
  }).sort(function (x, y) {
    var tx = x.tanggal ? x.tanggal.getTime() : 9e15, ty = y.tanggal ? y.tanggal.getTime() : 9e15;
    return tx - ty || x.urut - y.urut;
  });
}

function _bacaPetugasTersimpan_(bulan, tahun) {
  var sh = _pastikanSheetPetugas_(), m = {};
  if (sh.getLastRow() < 2) return m;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues().forEach(function (r) {
    if (String(r[1]).trim() !== bulan || String(r[2]).trim() !== String(tahun)) return;
    var a = String(r[3]).trim(); if (!m[a]) m[a] = {};
    m[a][String(r[4]).trim()] = String(r[5]).trim();
  });
  return m;
}

// Jadwal Acara tersimpan untuk satu acara dalam satu bulan siklus -> {tanggal: Date, tempat}.
// Dipakai Ibu Ibu Sedesa: tanggal & tempatnya mengikuti jadwal khusus Proker yang dimasukkan ke Jadwal Acara.
var _cacheJadwalSiklus_ = null;
function _jadwalTersimpanSiklus_(namaAcara, bulan, tahun) {
  if (!_cacheJadwalSiklus_) {
    _cacheJadwalSiklus_ = {};
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('JadwalAcara');
    if (sh && sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, 14).getDisplayValues().forEach(function (r) {
        var tgl = String(r[3] || '').trim(), m = tgl.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return;
        var sik = getMingguKeDariTanggal(tgl); if (!sik) return;
        var key = String(r[2] || '').trim().toLowerCase() + '|' + sik.bulan + '|' + sik.tahun;
        var lama = _cacheJadwalSiklus_[key];
        var baru = { tanggal: new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])), tempat: String(r[5] || '').trim(), materi: String(r[6] || '').trim(),
                     mc: String(r[11] || '').trim(), pemateri: String(r[12] || '').trim(), pengisian: String(r[13] || '').trim(), auto: /^AUTO-/.test(String(r[0] || '')) };
        // Jadwal yang diisi manual (bukan AUTO) lebih diutamakan.
        if (!lama || (lama.auto && !baru.auto)) _cacheJadwalSiklus_[key] = baru;
      });
    }
  }
  return _cacheJadwalSiklus_[String(namaAcara).trim().toLowerCase() + '|' + bulan + '|' + tahun] || null;
}
function _kelompokDariTempat_(tempat) {
  var t = String(tempat || '').toLowerCase(), hasil = '';
  Object.keys(IMAM_KELOMPOK_).forEach(function (k) { if (!hasil && t.indexOf(k.toLowerCase()) >= 0) hasil = k; });
  return hasil;
}
// Nasehat Akhir Ibu Ibu Sedesa: Imam Kelompok tuan rumah bila belum dapat jatah tahun ini;
// Imam kelompok yang tidak ketempatan mendapat jatah di kelompok penggantinya; selain itu Keimaman Desa bergantian.
function _akhirIbuIbu_(j, tahun, pool, riwayat, terpakai, hindari, salt, acara) {
  var klp = _kelompokDariTempat_(j.tempat || (j.acuan && j.acuan.tempat));
  var sudahTahunIni = function (nama) {
    var r = riwayat['nasehat akhir@' + String(acara).toLowerCase() + '|' + _normNama_(nama)];
    return r && Math.floor(r.terakhir / 100000) === Number(tahun);
  };
  var calon = [];
  if (klp && pool.imamKelompok[klp]) calon.push(pool.imamKelompok[klp]);
  Object.keys(IMAM_KELOMPOK_TANPA_TEMPAT_).forEach(function (k) { if (IMAM_KELOMPOK_TANPA_TEMPAT_[k] === klp && pool.imamKelompok[k]) calon.push(pool.imamKelompok[k]); });
  for (var i = 0; i < calon.length; i++) {
    if (!sudahTahunIni(calon[i]) && !hindari[_normNama_(calon[i])]) { hindari[_normNama_(calon[i])] = 1; return calon[i]; }
  }
  return _pilihGiliran_(pool.keimaman, 'nasehat akhir', riwayat, terpakai, hindari, salt, acara);
}

// Menyusun satu bulan. riwayat dipakai & diperbarui (agar giliran bulan berikutnya bersambung).
function _susunBulan_(bulan, tahun, pool, riwayat, tersimpan, pakaiDraf, acuan) {
  var bi = BULAN_ID_.indexOf(bulan);
  var jadwal = _jadwalSusunanBulan_(bulan, tahun, acuan);
  var terpakai = {}, salt = tahun * 12 + bi, urutPemateri = 0;
  var hariN = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  function isiBaris(j, i) {
    var c = j.cfg, s = tersimpan[c.acara] || {}, b;
    if (!pakaiDraf) {
      b = { mc: s['MC'] || '', pemateri: s['Mubalegh'] || '', pengisian1: s['Nasehat Pengisian'] || s['N. Pengisian 1'] || s['N. Pengisian 2'] || '', pengisian2: '', akhir: s['Nasehat Akhir'] || '' };
      // Jangan biarkan data tersimpan lama yang kosong mengalahkan aturan tetap Sambung Desa.
      if (c.acara === 'Sambung Desa' && c.akhir === 'tetap' && !b.akhir) b.akhir = pool.akhirSambung || NASEHAT_AKHIR_SAMBUNG_DESA_;
    } else {
      var hindari = {};
      b = { mc: '', pemateri: '', pengisian1: '', pengisian2: '', akhir: '' };
      if (c.pengisian === 'tetap') { b.pengisian1 = pool.pengisianSambung[0] || ''; hindari[_normNama_(b.pengisian1)] = 1; }
      if (c.akhir === 'tetap') { b.akhir = pool.akhirSambung; hindari[_normNama_(b.akhir)] = 1; }
      if (c.mc) b.mc = _pilihMcUrutWaktu_(pool.penerobos, riwayat, hindari, salt, _petugasIjin_(j.tanggal), (tahun * 100 + bi + 1) * 1000 + (i + 1) * 5);
      if (c.pemateri === 'keilmuan') {
        var kh = j.khusus || {};
        b.mc = kh.mc || ''; b.pemateri = kh.pemateri || ''; b.pengisian1 = kh.pengisian || '';
        // Acara keakraban tidak memakai pemateri.
        if (!b.pemateri && !/keakraban/i.test(kh.materi || '')) b.pemateri = _pilihGiliran_(pool.keilmuanIbu, 'mubalegh', riwayat, {}, hindari, salt, c.acara);
      } else if (c.pemateri === 'tugasan') {
        b.pemateri = _pilihGiliran_(pool.tugasanPutra.length ? pool.tugasanPutra : pool.tugasan, 'mubalegh', riwayat, {}, hindari, salt, c.acara);
      } else if (c.pemateri) {
        // Pemateri acara desa: Mubalegh Desa (boleh lebih dari satu acara per bulan).
        // Bila belum ada Mubalegh Desa sama sekali, pakai Mubalegh Tugasan.
        b.pemateri = _pilihGiliran_(pool.mubalegh.length ? pool.mubalegh : pool.tugasan, 'mubalegh', riwayat, {}, hindari, salt, c.acara);
      }
      var poolIsi = { wakil: pool.pengisianSambung, tim7: pool.pengisianTim7, donatur: pool.pengisianDonatur, mumi: pool.pengisianMumi,
                      agniyak: pool.agniyak, pengurus: pool.pengurus }[c.pengisian];
      if (poolIsi) {
        // terpakai {} khusus: giliran pengisian dihitung per acara, bukan dibatasi sekali sebulan.
        b.pengisian1 = _pilihGiliran_(poolIsi, 'pengisian', riwayat, {}, hindari, salt, c.acara);
        b.pengisian2 = '';
      }
      if (c.akhir === true) b.akhir = _pilihGiliran_(pool.keimaman, 'nasehat akhir', riwayat, terpakai, hindari, salt, c.acara);
      if (c.akhir === 'mumi') b.akhir = _pilihGiliran_(pool.akhirMumi, 'nasehat akhir', riwayat, {}, hindari, salt, c.acara);   // giliran murni per acara
      if (c.akhir === 'ibu') b.akhir = _akhirIbuIbu_(j, tahun, pool, riwayat, {}, hindari, salt, c.acara);
    }
    // Daerahan Daerah: Pemateri, Nasehat Pengisian & Nasehat Akhir dari Pengurus Daerah (MC tetap giliran desa)
    if (c.daerah) {
      if (!b.pemateri) b.pemateri = PETUGAS_PENGURUS_DAERAH_;
      if (!b.pengisian1) b.pengisian1 = PETUGAS_PENGURUS_DAERAH_;
      if (!b.akhir) b.akhir = PETUGAS_PENGURUS_DAERAH_;
    }
    var t = j.tanggal;
    b.bulan = bulan;
    b.acara = c.acara;
    b.aturan = { mc: c.mc, pemateri: c.pemateri, pengisian: c.pengisian, akhir: c.akhir, daerah: !!c.daerah };
    b.tanggal = t ? Utilities.formatDate(t, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd') : '';
    b.hari = t ? hariN[t.getDay()] : (j.acuan ? j.acuan.hari : '');
    b.tglLabel = t ? (t.getDate() + ' ' + BULAN_ID_[t.getMonth()]) : '';
    b.jam = j.acuan ? j.acuan.jam : '';
    b.tempat = j.tempat || (j.acuan ? j.acuan.tempat : '');
    return b;
  }
  var hasilMap = {};
  jadwal.forEach(function (j, i) {   // urut tanggal
    var b = hasilMap[j.cfg.acara] = isiBaris(j, i);
    _catatRiwayat_(riwayat, (tahun * 100 + bi + 1) * 1000 + (i + 1) * 5, 'MC', b.mc, b.acara);   // MC: langsung dicatat, giliran lintas acara
  });
  var baris = jadwal.map(function (j) { return hasilMap[j.cfg.acara]; });
  baris.forEach(function (b, i) {
    var ym = (tahun * 100 + bi + 1) * 1000 + (i + 1) * 5;
    _catatRiwayat_(riwayat, ym, 'Mubalegh', b.pemateri, b.acara);
    _catatRiwayat_(riwayat, ym, 'N. Pengisian 1', b.pengisian1, b.acara); _catatRiwayat_(riwayat, ym, 'N. Pengisian 2', b.pengisian2, b.acara);
    _catatRiwayat_(riwayat, ym, 'Nasehat Akhir', b.akhir, b.acara);
  });
  return baris;
}

function _peringatanPool_(pool) {
  return [
    !pool.penerobos.length ? 'Belum ada jamaah berklasifikasi "Penerobos Desa".' : '',
    !pool.mubalegh.length && !pool.tugasan.length ? 'Belum ada jamaah berklasifikasi "Mubalegh Desa" atau "Mubalegh Tugasan".' : '',
    !pool.pengurus.length ? 'Belum ada "Pengurus Desa" selain Penerobos & Keimaman.' : '',
    !pool.agniyak.length ? 'Belum ada jamaah berklasifikasi "Agniyak Desa" (untuk Nasehat Pengisian Donatur Desa).' : ''
  ].filter(Boolean);
}
function _poolUntukKlien_(pool) {
  var desa = {}; pool.mubalegh.forEach(function (n) { desa[_normNama_(n)] = 1; });
  var imamKlp = Object.keys(pool.imamKelompok || {}).map(function (k) { return pool.imamKelompok[k]; });
  return { penerobos: pool.penerobos, mubalegh: pool.mubalegh, tugasan: pool.tugasan.filter(function (n) { return !desa[_normNama_(n)]; }),
    pengurus: pool.pengurus, agniyak: pool.agniyak, keimaman: pool.keimaman,
    wakil: pool.pengisianSambung, tim7: pool.pengisianTim7, donatur: pool.pengisianDonatur, mumi: pool.pengisianMumi,
    akhirMumi: pool.akhirMumi, keilmuanIbu: pool.keilmuanIbu, imamKelompok: imamKlp };
}

/**
 * Susunan petugas. bulan = 'Januari'..'Desember' untuk sebulan, atau 'SETAHUN' untuk 12 bulan.
 * buatBaru=true -> buat ulang draf giliran (belum disimpan).
 */
function getSusunanPetugas(bulan, tahun, buatBaru) {
  bulan = String(bulan || '').trim(); tahun = Number(tahun);
  var setahun = bulan.toUpperCase() === 'SETAHUN';
  if ((!setahun && BULAN_ID_.indexOf(bulan) < 0) || !tahun) throw new Error('Pilih bulan dan tahun.');
  var daftarBulan = setahun ? BULAN_ID_.slice() : [bulan];
  var pool = _poolPetugasDesa_(), acuan = getAcuanAcaraList();
  var riwayat = _riwayatPetugas_(function (bi, th) {
    if (setahun) return th >= tahun;               // susun ulang setahun: pakai riwayat sebelum tahun ini
    var ymNow = tahun * 100 + BULAN_ID_.indexOf(bulan) + 1, ym = th * 100 + bi + 1;
    return ym >= ymNow;                            // sebulan: pakai riwayat sebelum bulan ini
  });
  var semuaBaris = [], adaTersimpanSemua = true, adaTersimpanSatu = false;
  daftarBulan.forEach(function (bln) {
    var tersimpan = _bacaPetugasTersimpan_(bln, tahun);
    var ada = SUSUNAN_PETUGAS_ACARA_.some(function (c) { return !!tersimpan[c.acara]; });
    if (ada) adaTersimpanSatu = true; else adaTersimpanSemua = false;
    semuaBaris = semuaBaris.concat(_susunBulan_(bln, tahun, pool, riwayat, tersimpan, buatBaru || !ada, acuan));
  });
  return {
    bulan: setahun ? 'SETAHUN' : bulan, tahun: tahun, setahun: setahun,
    tersimpan: !buatBaru && adaTersimpanSemua, sebagian: !buatBaru && adaTersimpanSatu && !adaTersimpanSemua,
    baris: semuaBaris, pool: _poolUntukKlien_(pool), peringatan: _peringatanPool_(pool)
  };
}

function simpanSusunanPetugas(bulan, tahun, baris) {
  bulan = String(bulan || '').trim(); tahun = String(tahun || '').trim();
  if (!tahun) throw new Error('Tahun tidak valid.');
  if (!Array.isArray(baris) || !baris.length) throw new Error('Susunan kosong.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = _pastikanSheetPetugas_();
    var kunciSet = {};
    baris.forEach(function (b) {
      b.bulan = String(b.bulan || bulan).trim();
      if (BULAN_ID_.indexOf(b.bulan) < 0) throw new Error('Bulan tidak valid: ' + b.bulan);
      if (String(b.acara || '').trim() === 'Sambung Desa' && !String(b.akhir || '').trim()) {
        b.akhir = NASEHAT_AKHIR_SAMBUNG_DESA_;
      }
      kunciSet[b.bulan + '|' + String(b.acara || '').trim()] = 1;
    });
    var lama = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues() : [];
    var sisa = lama.filter(function (r) { return !(String(r[2]).trim() === tahun && kunciSet[String(r[1]).trim() + '|' + String(r[3]).trim()]); });
    var now = new Date(), baru = [];
    baris.forEach(function (b) {
      [['MC', b.mc], ['Mubalegh', b.pemateri], ['Nasehat Pengisian', b.pengisian1], ['Nasehat Akhir', b.akhir]].forEach(function (p) {
        var nama = String(p[1] || '').trim();
        if (nama) baru.push(['PTG-' + now.getTime() + '-' + Math.floor(Math.random() * 1e6), b.bulan, tahun, String(b.acara).trim(), p[0], nama, now]);
      });
    });
    var semua = sisa.concat(baru);
    if (lama.length) sh.getRange(2, 1, lama.length, 7).clearContent();
    if (semua.length) sh.getRange(2, 1, semua.length, 7).setValues(semua);
    _sinkronkanRekapPetugas_();
    var label = bulan.toUpperCase() === 'SETAHUN' ? 'tahun ' + tahun : bulan + ' ' + tahun;
    return 'Susunan petugas ' + label + ' tersimpan (' + baru.length + ' tugas).';
  } finally { lock.releaseLock(); }
}

function hapusGrupPetugasAcara(bulan, tahun, namaAcara) {
  var sh = _pastikanSheetPetugas_();
  if (sh.getLastRow() < 2) return 'Tidak ada data petugas.';
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues();
  var rowsToDelete = [];
  vals.forEach(function(r, i) {
    if (String(r[1] || '').trim() === String(bulan || '').trim() &&
        String(r[2] || '').trim() === String(tahun || '').trim() &&
        String(r[3] || '').trim() === String(namaAcara || '').trim()) rowsToDelete.push(i + 2);
  });
  rowsToDelete.reverse().forEach(function(row) { sh.deleteRow(row); });
  _sinkronkanRekapPetugas_();
  return 'Berhasil menghapus data petugas acara.';
}

/**
 * Menghapus hanya satu sesi presensi berdasarkan Acara + Tanggal + Jam + Tempat.
 * Penghapusan dilakukan dari baris terbawah agar nomor baris tidak bergeser.
 * Pembacaan data dilakukan sekali supaya sesi besar (ratusan jamaah) tetap efisien.
 */
function hapusSesiHistoriPresensi(acara, tanggal, jam, tempat) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Presensi');
    if (!sheet) throw new Error('Sheet Presensi tidak ditemukan.');
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { success: true, message: 'Tidak ada data presensi untuk dihapus.' };

    var targetAcara = String(acara || '').trim().toLowerCase();
    var targetTanggal = normalisasiTanggalOperator_(tanggal);
    var targetJam = normalisasiJamPresensi_(jam);
    var targetTempat = String(tempat || '').trim().toLowerCase();
    if (!targetAcara || !targetTanggal) throw new Error('Identitas sesi tidak lengkap. Sesi tidak dihapus.');

    var lastCol = Math.max(sheet.getLastColumn(), 12);
    var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    var rowsToDelete = [];
    data.forEach(function(row, i) {
      var acaraRow = String(row[1] || '').trim().toLowerCase();
      var tanggalRow = normalisasiTanggalOperator_(row[3]);
      var jamRow = normalisasiJamPresensi_(row[9]);
      var tempatRow = String(row[10] || '').trim().toLowerCase();
      if (acaraRow !== targetAcara || tanggalRow !== targetTanggal || jamRow !== targetJam) return;
      // Jika tempat dikirim dari antarmuka, cocokkan secara spesifik.
      // Untuk sesi lama yang tidak memiliki tempat, tempat kosong juga cocok bila target kosong.
      if (tempatRow !== targetTempat) return;
      rowsToDelete.push(i + 2);
    });

    if (!rowsToDelete.length) {
      return { success: true, message: 'Data sesi tidak ditemukan. Tidak ada baris yang dihapus.' };
    }

    // Hapus blok berurutan dari bawah ke atas agar tidak menggeser indeks baris berikutnya.
    var blok = [];
    var mulai = rowsToDelete[rowsToDelete.length - 1];
    var akhir = mulai;
    for (var i = rowsToDelete.length - 2; i >= 0; i--) {
      var r = rowsToDelete[i];
      if (r === mulai - 1) {
        mulai = r;
      } else {
        blok.push({ start: mulai, count: akhir - mulai + 1 });
        mulai = r;
        akhir = r;
      }
    }
    blok.push({ start: mulai, count: akhir - mulai + 1 });
    blok.forEach(function(b) { sheet.deleteRows(b.start, b.count); });
    SpreadsheetApp.flush();
    return { success: true, message: 'Sesi berhasil dihapus. Jumlah catatan yang dihapus: ' + rowsToDelete.length + '.' };
  } finally {
    lock.releaseLock();
  }
}


// =====================================================================
// TAMBAHAN: SESI PRESENSI (Terpusat & Per Kelompok), BUKA/TUTUP SESI,
//           SIMPAN OTOMATIS, LINK ADMIN, LAPORAN GABUNGAN
//
// Dua jenis acara (diatur admin, disimpan di sheet "JenisAcara"):
//  - Terpusat      : admin menentukan acara, tanggal, waktu, tempat lalu "membuka sesi".
//                    Operator otomatis mengikuti sesi itu; semua kelompok mengisi sesi yang sama.
//  - Per Kelompok  : (default) operator membuat identitas sesinya sendiri seperti biasa.
//                    Satu sesi = Acara + Tanggal + Waktu + Kelompok. Sesi antar kelompok terpisah.
//
// Laporan (tab Laporan > Rekap Acara) menggabungkan semua sesi menjadi satu acara
// berdasarkan Acara + Tanggal + Waktu. Admin dapat menutup/membuka sesi mana pun.
//
// Semua fungsi di bawah ini BARU. Fungsi lama tidak diubah sedikit pun.
// Tempel di BAGIAN PALING BAWAH Code.gs.
// =====================================================================

var SESI_TERPUSAT = 'Terpusat';
var SESI_PER_KELOMPOK = 'Per Kelompok';

function sesiTeks_(v) {
  return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
}

function sesiJamKey_(v) {
  return sesiTeks_(normalisasiJamPresensi_(v)).toLowerCase();
}

function sesiKelKey_(v) {
  return sesiTeks_(v).toLowerCase();
}

function sesiKunci_(acara, tanggal, jamKey, kelKey) {
  return [sesiTeks_(acara).toLowerCase(), normalisasiTanggalOperator_(tanggal), jamKey || '', kelKey || ''].join('|');
}

// ---------- Sheet bantu ----------
function _sesiSheetBantu_(nama, header, kolomTeks) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    if (kolomTeks) sh.getRange(kolomTeks).setNumberFormat('@');
    sh.setFrozenRows(1);
  }
  return sh;
}

// ---------- Jenis acara ----------
function _jenisMap_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('JenisAcara');
  var map = {};
  if (!sh || sh.getLastRow() < 2) return map;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function(r) {
    var a = sesiTeks_(r[0]).toLowerCase();
    if (a) map[a] = sesiTeks_(r[1]) === SESI_TERPUSAT ? SESI_TERPUSAT : SESI_PER_KELOMPOK;
  });
  return map;
}

function _jenisAcara_(acara) {
  return _jenisMap_()[sesiTeks_(acara).toLowerCase()] === SESI_TERPUSAT ? SESI_TERPUSAT : SESI_PER_KELOMPOK;
}

/**
 * Acara Per Kelompok yang sesinya tetap dibuka otomatis (kolom C "Sesi Otomatis" = Ya di sheet JenisAcara).
 * Satu link dipakai semua kelompok, tetapi presensi & infaq tetap terpisah per kelompok.
 */
function _otomatisPerKelompokMap_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('JenisAcara');
  var map = {};
  if (!sh || sh.getLastRow() < 2 || sh.getLastColumn() < 3) return map;
  sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function(r) {
    var a = sesiTeks_(r[0]).toLowerCase();
    if (a && sesiTeks_(r[1]) !== SESI_TERPUSAT && sesiTeks_(r[2]).toLowerCase() === 'ya') map[a] = true;
  });
  return map;
}

/** Jenis sesi yang dibuka lewat link: Terpusat, kecuali acara Per Kelompok yang sesinya otomatis. */
function _jenisLink_(acara) {
  return _otomatisPerKelompokMap_()[sesiTeks_(acara).toLowerCase()] ? SESI_PER_KELOMPOK : SESI_TERPUSAT;
}

function getJenisAcara(acara) {
  return _jenisAcara_(acara);
}

function setJenisAcara(acara, jenis) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var a = sesiTeks_(acara);
    if (!a) throw new Error('Acara wajib dipilih.');
    var j = sesiTeks_(jenis) === SESI_TERPUSAT ? SESI_TERPUSAT : SESI_PER_KELOMPOK;
    var sh = _sesiSheetBantu_('JenisAcara', ['Acara', 'Jenis']);
    var ada = false;
    if (sh.getLastRow() >= 2) {
      var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
      for (var i = 0; i < vals.length; i++) {
        if (sesiTeks_(vals[i][0]).toLowerCase() === a.toLowerCase()) {
          sh.getRange(i + 2, 2).setValue(j);
          ada = true;
          break;
        }
      }
    }
    if (!ada) sh.appendRow([a, j]);
    return { acara: a, jenis: j };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Status buka/tutup sesi ----------
function _statusMap_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SesiStatus');
  var map = {};
  if (!sh || sh.getLastRow() < 2) return map;
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues();
  vals.forEach(function(r) { if (r[0]) map[r[0]] = sesiTeks_(r[5]); });
  return map;
}

/**
 * Admin: tutup / buka sesi.
 * kelompok: nama kelompok untuk acara Per Kelompok; kosongkan untuk acara Terpusat.
 */
function setStatusSesiPresensi(acara, tanggal, jam, kelompok, status) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var a = sesiTeks_(acara);
    var tgl = normalisasiTanggalOperator_(tanggal);
    var j = sesiTeks_(normalisasiJamPresensi_(jam));
    if (!a || !tgl) throw new Error('Acara dan tanggal wajib diisi.');
    var terpusat = _jenisAcara_(a) === SESI_TERPUSAT;
    var kel = terpusat ? '' : sesiTeks_(kelompok);
    var st = sesiTeks_(status) === 'Tutup' ? 'Tutup' : 'Buka';
    var kunci = sesiKunci_(a, tgl, j.toLowerCase(), sesiKelKey_(kel));

    var sh = _sesiSheetBantu_('SesiStatus', ['Kunci', 'Acara', 'Tanggal', 'Waktu', 'Kelompok', 'Status', 'Diubah'], 'A:E');
    var baris = 0;
    if (sh.getLastRow() >= 2) {
      var ks = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var i = 0; i < ks.length; i++) { if (ks[i][0] === kunci) { baris = i + 2; break; } }
    }
    if (baris) {
      sh.getRange(baris, 6, 1, 2).setValues([[st, new Date()]]);
    } else {
      sh.appendRow([kunci, a, tgl, j, kel, st, new Date()]);
    }
    _sesiTandai_(a, tgl);
    return { success: true, status: st };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Membaca data presensi ----------
function _sesiBaca_(acara, tanggal) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
  var out = { sheet: sheet, items: [] };
  if (!sheet || sheet.getLastRow() < 2) return out;

  var lastCol = Math.max(sheet.getLastColumn(), 12);
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
  var targetAcara = sesiTeks_(acara).toLowerCase();
  var targetTanggal = normalisasiTanggalOperator_(tanggal);

  rows.forEach(function(row, i) {
    if (sesiTeks_(row[1]).toLowerCase() !== targetAcara) return;
    if (normalisasiTanggalOperator_(row[3]) !== targetTanggal) return;
    out.items.push({
      r: i + 2,
      row: row,
      jam: sesiTeks_(normalisasiJamPresensi_(row[9])),
      jamKey: sesiJamKey_(row[9]),
      tempat: sesiTeks_(row[10]),
      nama: sesiTeks_(row[4]),
      kelompok: sesiTeks_(row[5]),
      kelKey: sesiKelKey_(row[5])
    });
  });
  return out;
}

/** Baris yang termasuk satu sesi: Terpusat = semua kelompok; Per Kelompok = kelompok yang sama. */
function _sesiGrup_(items, jamKey, jenis, kelKey) {
  return items.filter(function(it) {
    return it.jamKey === jamKey && (jenis === SESI_TERPUSAT || it.kelKey === kelKey);
  });
}

/** Tempat resmi sebuah sesi = tempat yang paling banyak dipakai (seri: yang paling bawah). */
function _sesiTempatKanonik_(items) {
  var jumlah = {};
  var terakhir = {};
  items.forEach(function(it) {
    if (!it.tempat) return;
    var k = it.tempat.toLowerCase();
    jumlah[k] = (jumlah[k] || 0) + 1;
    terakhir[k] = it;
  });
  var terbaik = null;
  Object.keys(jumlah).forEach(function(k) {
    if (terbaik === null ||
        jumlah[k] > jumlah[terbaik] ||
        (jumlah[k] === jumlah[terbaik] && terakhir[k].r > terakhir[terbaik].r)) {
      terbaik = k;
    }
  });
  return terbaik === null ? '' : terakhir[terbaik].tempat;
}

/** Sesi yang dibuka admin (Terpusat) untuk acara + tanggal + waktu. */
function _sesiAdminCari_(acara, tgl, jamKey) {
  var a = sesiTeks_(acara).toLowerCase();
  var t = normalisasiTanggalOperator_(tgl);
  return _linkBaca_().filter(function(l) {
    return l.aktif && l.acara.toLowerCase() === a && l.tanggal === t && sesiJamKey_(l.jam) === jamKey;
  })[0] || null;
}

/**
 * Aturan untuk operator (admin bebas):
 *  - sesi yang ditutup tidak bisa diubah
 *  - Terpusat   : hanya boleh mengisi sesi yang dibuka admin
 *  - Per Kelompok: boleh membuat sesi sendiri, tetapi satu kelompok hanya satu waktu per tanggal
 */
function _sesiAturanOperator_(o) {
  if (!(o.operator || o.token)) return;

  var st = _statusMap_();
  if (st[sesiKunci_(o.acara, o.tanggal, o.jamKey, o.kelKey)] === 'Tutup') {
    throw new Error('Sesi ini sudah ditutup oleh admin. Perubahan tidak dapat disimpan.');
  }
  if (o.token) return;

  if (o.jenis === SESI_TERPUSAT) {
    if (!_sesiAdminCari_(o.acara, o.tanggal, o.jamKey)) {
      throw new Error('Belum ada sesi yang dibuka admin untuk acara ini. Hubungi admin.');
    }
    return;
  }

  if (!o.grup.length) {
    var adaLain = o.items.some(function(it) { return it.kelKey === o.kelKey && it.jamKey !== o.jamKey; });
    if (adaLain) {
      throw new Error('Kelompok ini sudah punya sesi lain pada tanggal ini. Operator tidak dapat membuat sesi baru; ' +
        'pilih sesi yang sudah ada atau hubungi admin.');
    }
  }
}

/**
 * Periksa sesi: Acara + Tanggal + Waktu (+ Kelompok untuk acara Per Kelompok).
 * Hasil: { jenis, ada, adaAdmin, jam, tempat, kunciTempat, tutup, jumlah, status, keterangan,
 *          infaq1, infaq2, sesi: [{jam, tempat, jumlah}], adminSesi: [{jam, tempat, tutup}] }
 */
function getSesiPresensi(acara, tanggal, jam, kelompok, token) {
  var tokenLink = sesiTeks_(token);
  var jenis;
  if (tokenLink) {
    try {
      var L = _sesiResolveToken_(tokenLink);
      acara = L.acara; tanggal = L.tanggal; jam = L.jam;
    } catch (e) {}
    jenis = _jenisLink_(acara);
  } else {
    jenis = _jenisAcara_(acara);
  }
  var terpusat = jenis === SESI_TERPUSAT;
  var kelKey = terpusat ? '' : sesiKelKey_(kelompok);
  var tgl = normalisasiTanggalOperator_(tanggal);
  var jamKey = sesiJamKey_(jam);
  var b = _sesiBaca_(acara, tanggal);
  var st = _statusMap_();

  var hasil = {
    jenis: jenis,
    ada: false,
    adaAdmin: false,
    jam: sesiTeks_(normalisasiJamPresensi_(jam)),
    tempat: '',
    kunciTempat: false,
    tutup: false,
    jumlah: 0,
    status: {},
    keterangan: {},
    infaq1: 0,
    infaq2: 0,
    sesi: [],
    adminSesi: []
  };

  var adminMatch = null;
  if (terpusat) {
    var aLow = sesiTeks_(acara).toLowerCase();
    _linkBaca_().forEach(function(l) {
      if (!l.aktif || l.acara.toLowerCase() !== aLow || l.tanggal !== tgl) return;
      var jk = sesiJamKey_(l.jam);
      hasil.adminSesi.push({ jam: l.jam, tempat: l.tempat, tutup: st[sesiKunci_(acara, tgl, jk, '')] === 'Tutup' });
      if (jamKey && jk === jamKey) adminMatch = l;
    });
  }

  var grup = [];
  var lain = {};
  var urut = [];
  b.items.forEach(function(it) {
    var cocokKel = terpusat || !kelKey || it.kelKey === kelKey;
    if (!cocokKel) return;
    if (jamKey && it.jamKey === jamKey) { grup.push(it); return; }
    if (!lain[it.jamKey]) { lain[it.jamKey] = { jam: it.jam, tempat: '', jumlah: 0, _i: [] }; urut.push(it.jamKey); }
    lain[it.jamKey].jumlah++;
    lain[it.jamKey]._i.push(it);
  });
  urut.forEach(function(k) {
    var s = lain[k];
    s.tempat = _sesiTempatKanonik_(s._i);
    delete s._i;
    hasil.sesi.push(s);
  });

  hasil.adaAdmin = !!adminMatch;
  var satuSesi = terpusat || !!kelKey;

  if (grup.length) {
    hasil.ada = true;
    var unik = {};
    var infaqAda = false;
    grup.forEach(function(it) {
      if (!it.nama) return;
      var k = it.nama.toLowerCase();
      hasil.status[k] = it.row[6] || 'Alpha';
      hasil.keterangan[k] = sesiTeks_(it.row[11]);
      unik[k] = true;
      if (satuSesi && !infaqAda) {
        var a1 = parseFloat(it.row[7]) || 0;
        var a2 = parseFloat(it.row[8]) || 0;
        if (a1 || a2) { hasil.infaq1 = a1; hasil.infaq2 = a2; infaqAda = true; }
      }
    });
    hasil.jumlah = Object.keys(unik).length;
  }

  if (satuSesi) {
    hasil.tempat = (adminMatch && adminMatch.tempat) || _sesiTempatKanonik_(grup);
    hasil.kunciTempat = !!(hasil.tempat && (grup.length || adminMatch));
    if (jamKey) hasil.tutup = st[sesiKunci_(acara, tgl, jamKey, kelKey)] === 'Tutup';
  }

  return hasil;
}

function _sesiSiapkanSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Presensi');
  if (!sheet) {
    sheet = ss.insertSheet('Presensi');
    sheet.getRange(1, 1, 1, 12).setValues([[
      'Timestamp', 'Acara Wajib', 'Hari', 'Tanggal', 'Nama Jamaah', 'Kelompok',
      'Kehadiran', 'Infaq Pertama', 'Infaq Kedua', 'Jam', 'Tempat', 'Keterangan Ijin'
    ]]);
  }
  if (!sheet.getRange(1, 10).getValue()) sheet.getRange(1, 10).setValue('Jam');
  if (!sheet.getRange(1, 11).getValue()) sheet.getRange(1, 11).setValue('Tempat');
  if (!sheet.getRange(1, 12).getValue()) sheet.getRange(1, 12).setValue('Keterangan Ijin');
  return sheet;
}

/**
 * Simpan status SATU jamaah (dipanggil otomatis saat tombol kehadiran diklik).
 * Hanya baris jamaah itu yang ditulis, sehingga beberapa operator tidak saling menimpa.
 */
function simpanStatusJamaahSesi(p) {
  p = p || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var tokenLink = sesiTeks_(p.token);
    var L = null;
    if (tokenLink) {
      L = _sesiResolveToken_(tokenLink);
      p.acara = L.acara; p.tanggal = L.tanggal; p.jam = L.jam; p.waktu = L.jam; p.hari = L.hari;
    }

    var acara = sesiTeks_(p.acara);
    var tanggal = p.tanggal;
    var tgl = normalisasiTanggalOperator_(tanggal);
    var jam = sesiTeks_(normalisasiJamPresensi_(p.jam || p.waktu));
    var nama = sesiTeks_(p.nama);
    var status = sesiTeks_(p.status) || 'Alpha';
    var keterangan = status.toLowerCase() === 'ijin' ? sesiTeks_(p.keterangan) : '';

    if (!acara) throw new Error('Acara wajib diisi.');
    if (!tgl) throw new Error('Tanggal presensi wajib diisi.');
    if (!jam) throw new Error('Waktu presensi wajib diisi.');
    if (!nama) throw new Error('Nama jamaah kosong.');
    if (status.toLowerCase() === 'ijin' && !keterangan) {
      throw new Error('Keterangan Ijin wajib diisi untuk jamaah: ' + nama);
    }

    var jenis = tokenLink ? _jenisLink_(acara) : _jenisAcara_(acara);
    var terpusat = jenis === SESI_TERPUSAT;
    if (p.sumber === 'operator') _cekKelompokOperator_(_authOperator_(p.tokenLogin), terpusat, [p.kelompok]);
    var kelKey = terpusat ? '' : sesiKelKey_(p.kelompok);
    if (!terpusat && !kelKey) throw new Error('Kelompok jamaah kosong, sesi kelompok tidak dapat ditentukan.');

    var sheet = _sesiSiapkanSheet_();
    var b = _sesiBaca_(acara, tanggal);
    var jamKey = jam.toLowerCase();
    var grup = _sesiGrup_(b.items, jamKey, jenis, kelKey);

    _sesiAturanOperator_({
      operator: p.sumber === 'operator', token: !!tokenLink, jenis: jenis, acara: acara, tanggal: tgl,
      jamKey: jamKey, kelKey: kelKey, grup: grup, items: b.items
    });

    var admin = terpusat ? _sesiAdminCari_(acara, tgl, jamKey) : null;
    var tempat = (L && L.tempat) || (admin && admin.tempat) || _sesiTempatKanonik_(grup) || sesiTeks_(p.tempat);
    if (!tempat) throw new Error('Tempat wajib diisi untuk sesi baru.');

    var tulisInfaq = terpusat || (!!kelKey && kelKey === sesiKelKey_(p.kelompokAktif));
    var kk = nama.toLowerCase();
    var milik = grup.filter(function(it) { return it.nama.toLowerCase() === kk; });
    var timestamp = new Date();
    var hari = p.hari || '';

    if (milik.length) {
      var r = milik[0].r;
      var inf = [parseFloat(milik[0].row[7]) || 0, parseFloat(milik[0].row[8]) || 0];
      if (!inf[0] && !inf[1]) {
        milik.slice(1).forEach(function(it) {
          if (inf[0] || inf[1]) return;
          inf = [parseFloat(it.row[7]) || 0, parseFloat(it.row[8]) || 0];
        });
      }
      sheet.getRange(r, 1, 1, 11).setValues([[
        timestamp, acara, hari, tanggal, nama, p.kelompok || '', status, inf[0], inf[1], jam, tempat
      ]]);
      sheet.getRange(r, 12).setValue(keterangan);
      milik.slice(1).map(function(it) { return it.r; })
        .sort(function(a, c) { return c - a; })
        .forEach(function(rr) { sheet.deleteRow(rr); });
    } else {
      var infBaru = (grup.length || !tulisInfaq) ? [0, 0] : [parseFloat(p.infaq1) || 0, parseFloat(p.infaq2) || 0];
      var baru = sheet.getLastRow() + 1;
      sheet.getRange(baru, 1, 1, 11).setValues([[
        timestamp, acara, hari, tanggal, nama, p.kelompok || '', status, infBaru[0], infBaru[1], jam, tempat
      ]]);
      sheet.getRange(baru, 12).setValue(keterangan);
    }

    SpreadsheetApp.flush();
    _sesiTandai_(acara, tanggal);
    return { success: true, sesiBaru: grup.length === 0, tempat: tempat, jam: jam, nama: nama,
             kunciTempat: tulisInfaq };
  } finally {
    lock.releaseLock();
  }
}

/** Menulis satu partisi (satu sesi) untuk simpan massal. Mengembalikan baris yang harus dihapus. */
function _sesiSimpanPartisi_(sheet, b, o) {
  var grup = _sesiGrup_(b.items, o.jamKey, o.jenis, o.kelKey);
  var admin = o.jenis === SESI_TERPUSAT ? _sesiAdminCari_(o.acara, o.tgl, o.jamKey) : null;
  var tempat = (o.tempatLink) || (admin && admin.tempat) || _sesiTempatKanonik_(grup) || sesiTeks_(o.tempat);
  if (!tempat) throw new Error('Tempat wajib diisi untuk sesi baru.');

  var diKirim = {};
  o.data.forEach(function(item) {
    var n = sesiTeks_(item && item.nama);
    if (n) diKirim[n.toLowerCase()] = true;
  });

  var barisNama = {};
  grup.forEach(function(it) {
    if (!it.nama) return;
    var k = it.nama.toLowerCase();
    if (!barisNama[k]) barisNama[k] = [];
    barisNama[k].push(it.r);
  });

  var hapus = [];
  var dipertahankan = [];
  Object.keys(barisNama).forEach(function(k) {
    var daftar = barisNama[k];
    if (diKirim[k]) {
      dipertahankan.push(daftar[0]);
      for (var i = 1; i < daftar.length; i++) hapus.push(daftar[i]);
    } else {
      daftar.forEach(function(r) { dipertahankan.push(r); });
    }
  });

  var barisInfaq = dipertahankan.length ? Math.min.apply(null, dipertahankan) : 0;

  grup.forEach(function(it) {
    if (!it.nama || diKirim[it.nama.toLowerCase()]) return;
    if (it.tempat !== tempat) sheet.getRange(it.r, 11).setValue(tempat);
    if (!o.tulisInfaq) return;
    if (it.r === barisInfaq) {
      sheet.getRange(it.r, 8, 1, 2).setValues([[o.infaq1, o.infaq2]]);
    } else if ((parseFloat(it.row[7]) || 0) || (parseFloat(it.row[8]) || 0)) {
      sheet.getRange(it.r, 8, 1, 2).setValues([[0, 0]]);
    }
  });

  var baru = [];
  var sudah = {};
  var infaqBaruTerpakai = false;

  o.data.forEach(function(item) {
    var nama = sesiTeks_(item && item.nama);
    if (!nama) return;
    var k = nama.toLowerCase();
    if (sudah[k]) return;
    sudah[k] = true;

    var status = sesiTeks_(item.status) || 'Alpha';
    var keterangan = status.toLowerCase() === 'ijin' ? sesiTeks_(item.keterangan) : '';
    var daftar = barisNama[k];

    if (daftar) {
      var r = daftar[0];
      var row = grup.filter(function(it) { return it.r === r; })[0].row;
      var inf = o.tulisInfaq
        ? ((r === barisInfaq) ? [o.infaq1, o.infaq2] : [0, 0])
        : [parseFloat(row[7]) || 0, parseFloat(row[8]) || 0];
      sheet.getRange(r, 1, 1, 11).setValues([[
        o.timestamp, o.acara, o.hari, o.tanggal, nama, item.kelompok || '', status, inf[0], inf[1], o.jam, tempat
      ]]);
      sheet.getRange(r, 12).setValue(keterangan);
    } else {
      var infBaru = [0, 0];
      if (o.tulisInfaq && !barisInfaq && !infaqBaruTerpakai) {
        infBaru = [o.infaq1, o.infaq2];
        infaqBaruTerpakai = true;
      }
      baru.push({
        data: [o.timestamp, o.acara, o.hari, o.tanggal, nama, item.kelompok || '', status, infBaru[0], infBaru[1], o.jam, tempat],
        keterangan: keterangan
      });
    }
  });

  if (baru.length) {
    var mulai = sheet.getLastRow() + 1;
    sheet.getRange(mulai, 1, baru.length, 11).setValues(baru.map(function(x) { return x.data; }));
    sheet.getRange(mulai, 12, baru.length, 1).setValues(baru.map(function(x) { return [x.keterangan]; }));
  }

  return { hapus: hapus, sesiBaru: grup.length === 0, tempat: tempat, jumlah: Object.keys(sudah).length };
}

/**
 * Simpan presensi banyak jamaah sekaligus (tombol Simpan / Semua Hadir / admin).
 * Acara Per Kelompok: data dipecah per kelompok jamaah, masing-masing menjadi sesi sendiri.
 */
function simpanDataPresensiSesi(formData) {
  formData = formData || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var tokenLink = sesiTeks_(formData.token);
    var L = null;
    if (tokenLink) {
      L = _sesiResolveToken_(tokenLink);
      formData.acara = L.acara; formData.tanggal = L.tanggal;
      formData.jam = L.jam; formData.waktu = L.jam;
      formData.hari = L.hari;
    }

    var acara = sesiTeks_(formData.acara);
    var tanggal = formData.tanggal;
    var tgl = normalisasiTanggalOperator_(tanggal);
    var jam = sesiTeks_(normalisasiJamPresensi_(formData.jam || formData.waktu));
    var data = formData.data || [];

    if (!acara) throw new Error('Acara wajib diisi.');
    if (!tgl) throw new Error('Tanggal presensi wajib diisi.');
    if (!jam) throw new Error('Waktu presensi wajib diisi.');
    if (!data.length) throw new Error('Tidak ada data presensi.');

    data.forEach(function(item) {
      var nama = sesiTeks_(item && item.nama);
      if (!nama) return;
      var st = sesiTeks_(item.status) || 'Alpha';
      if (st.toLowerCase() === 'ijin' && !sesiTeks_(item.keterangan)) {
        throw new Error('Keterangan Ijin wajib diisi untuk jamaah: ' + nama);
      }
    });

    var jenis = tokenLink ? _jenisLink_(acara) : _jenisAcara_(acara);
    if (formData.sumber === 'operator') {
      _cekKelompokOperator_(_authOperator_(formData.tokenLogin), jenis === SESI_TERPUSAT,
        (data || []).map(function(d) { return d && d.kelompok; }));
    }
    var terpusat = jenis === SESI_TERPUSAT;

    var partisi = {};
    var urutan = [];
    data.forEach(function(item) {
      var nama = sesiTeks_(item && item.nama);
      if (!nama) return;
      var kel = terpusat ? '' : sesiKelKey_(item.kelompok);
      if (!terpusat && !kel) throw new Error('Kelompok jamaah kosong: ' + nama);
      if (!partisi[kel]) { partisi[kel] = []; urutan.push(kel); }
      partisi[kel].push(item);
    });

    var sheet = _sesiSiapkanSheet_();
    var b = _sesiBaca_(acara, tanggal);
    var jamKey = jam.toLowerCase();

    // Validasi aturan untuk semua sesi dulu, sebelum menulis apa pun.
    urutan.forEach(function(kel) {
      _sesiAturanOperator_({
        operator: formData.sumber === 'operator', token: !!tokenLink, jenis: jenis, acara: acara, tanggal: tgl,
        jamKey: jamKey, kelKey: kel, grup: _sesiGrup_(b.items, jamKey, jenis, kel), items: b.items
      });
    });

    var timestamp = new Date();
    var infaq1 = parseFloat(formData.infaq1) || 0;
    var infaq2 = parseFloat(formData.infaq2) || 0;
    var kelAktif = sesiKelKey_(formData.kelompokAktif);

    var hapus = [];
    var sesiBaru = false;
    var jumlah = 0;
    var tempatHasil = '';

    urutan.forEach(function(kel) {
      var r = _sesiSimpanPartisi_(sheet, b, {
        acara: acara, tanggal: tanggal, tgl: tgl, hari: formData.hari || '', jam: jam, jamKey: jamKey,
        jenis: jenis, kelKey: kel, tempat: formData.tempat, tempatLink: L ? L.tempat : '',
        data: partisi[kel], timestamp: timestamp,
        tulisInfaq: terpusat || (!!kel && kel === kelAktif), infaq1: infaq1, infaq2: infaq2
      });
      hapus = hapus.concat(r.hapus);
      sesiBaru = sesiBaru || r.sesiBaru;
      jumlah += r.jumlah;
      tempatHasil = urutan.length === 1 ? r.tempat : '';
    });

    hapus.sort(function(a, c) { return c - a; }).forEach(function(r) { sheet.deleteRow(r); });
    SpreadsheetApp.flush();
    _sesiTandai_(acara, tanggal);

    return { success: true, sesiBaru: sesiBaru, tempat: tempatHasil, jumlah: jumlah, digabung: hapus.length,
             kunciTempat: terpusat || urutan.length === 1 && urutan[0] === kelAktif };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Simpan infaq sesi (satu kali per sesi, pada baris pertama sesi).
 * Acara Per Kelompok: infaq milik sesi kelompok yang dipilih. Sesi belum ada: tidak melakukan apa-apa.
 */
function simpanInfaqSesiPresensi(acara, tanggal, jam, infaq1, infaq2, kelompok, sumber, token) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var tokenLink = sesiTeks_(token);
    if (tokenLink) {
      var L = _sesiResolveToken_(tokenLink);
      acara = L.acara; tanggal = L.tanggal; jam = L.jam;
    }
    var jenis = tokenLink ? _jenisLink_(acara) : _jenisAcara_(acara);
    var kelKey = jenis === SESI_TERPUSAT ? '' : sesiKelKey_(kelompok);
    if (jenis !== SESI_TERPUSAT && !kelKey) return { ada: false, pesan: 'Pilih kelompok untuk mengisi infaq.' };

    var b = _sesiBaca_(acara, tanggal);
    var jamKey = sesiJamKey_(jam);
    var grup = jamKey ? _sesiGrup_(b.items, jamKey, jenis, kelKey) : [];
    if (!grup.length) return { ada: false };

    _sesiAturanOperator_({
      operator: sumber === 'operator', token: !!tokenLink, jenis: jenis, acara: acara,
      tanggal: normalisasiTanggalOperator_(tanggal), jamKey: jamKey, kelKey: kelKey, grup: grup, items: b.items
    });

    var nilai1 = parseFloat(infaq1) || 0;
    var nilai2 = parseFloat(infaq2) || 0;
    var pertama = grup.reduce(function(m, it) { return it.r < m.r ? it : m; }, grup[0]);

    grup.forEach(function(it) {
      if (it.r === pertama.r) {
        b.sheet.getRange(it.r, 8, 1, 2).setValues([[nilai1, nilai2]]);
      } else if ((parseFloat(it.row[7]) || 0) || (parseFloat(it.row[8]) || 0)) {
        b.sheet.getRange(it.r, 8, 1, 2).setValues([[0, 0]]);
      }
    });
    SpreadsheetApp.flush();
    _sesiTandai_(acara, tanggal);
    return { ada: true };
  } finally {
    lock.releaseLock();
  }
}

// =====================================================================
// Sinkron antar layar (penanda ringan yang dicek berkala oleh halaman)
// =====================================================================
function _sesiVersiKey_(acara, tanggal) {
  return 'sv|' + sesiTeks_(acara).toLowerCase() + '|' + normalisasiTanggalOperator_(tanggal);
}

function _sesiTandai_(acara, tanggal) {
  try {
    CacheService.getScriptCache().put(_sesiVersiKey_(acara, tanggal), Date.now() + '-' + Math.random().toString(36).slice(2, 6), 21600);
  } catch (e) {}
}

function getVersiSesiPresensi(acara, tanggal) {
  var v = '';
  try { v = CacheService.getScriptCache().get(_sesiVersiKey_(acara, tanggal)) || ''; } catch (e) {}
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
  return v + ':' + (sheet ? sheet.getLastRow() : 0);
}

// =====================================================================
// Link sesi untuk acara Terpusat (admin membuka sesi lalu membagikan link)
// =====================================================================
function _linkSheet_() {
  return _sesiSheetBantu_('LinkSesi', ['Token', 'Acara', 'Tanggal', 'Waktu', 'Tempat', 'Hari', 'Dibuat', 'Aktif'], 'C:D');
}

function _linkBaca_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('LinkSesi');
  if (!sh || sh.getLastRow() < 2) return [];
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 8).getDisplayValues();
  return vals.map(function(v, i) {
    return {
      r: i + 2,
      token: sesiTeks_(v[0]),
      acara: sesiTeks_(v[1]),
      tanggal: normalisasiTanggalOperator_(v[2]),
      jam: sesiTeks_(v[3]),
      tempat: sesiTeks_(v[4]),
      hari: sesiTeks_(v[5]),
      aktif: sesiTeks_(v[7]).toLowerCase() !== 'tidak'
    };
  }).filter(function(l) { return l.token; });
}

function _linkUrl_(token) {
  var base = '';
  try { base = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  if (!base) return '';
  return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'mode=operator&s=' + token;
}

function _linkNamaHari_(tgl) {
  var m = String(tgl || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  var h = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return h[new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay()];
}

function _sesiResolveToken_(token) {
  var t = sesiTeks_(token);
  var ada = _linkBaca_().filter(function(l) { return l.token === t && l.aktif; })[0];
  if (!ada) throw new Error('Link tidak valid atau sudah dinonaktifkan. Hubungi admin.');
  return {
    acara: ada.acara,
    tanggal: ada.tanggal,
    jam: ada.jam,
    tempat: ada.tempat,
    hari: ada.hari || _linkNamaHari_(ada.tanggal)
  };
}

/** Dipakai halaman operator saat dibuka lewat link. */
function getInfoLinkSesi(token) {
  try {
    var L = _sesiResolveToken_(token);
    var tutup = _statusMap_()[sesiKunci_(L.acara, L.tanggal, sesiJamKey_(L.jam), '')] === 'Tutup';
    return { valid: true, acara: L.acara, tanggal: L.tanggal, jam: L.jam, tempat: L.tempat, hari: L.hari, tutup: tutup };
  } catch (e) {
    return { valid: false, pesan: String(e && e.message ? e.message : e) };
  }
}

/**
 * Admin: BUKA SESI (acara Terpusat) dan buat/tampilkan linknya.
 * Hasil: { token, url, acara, tanggal, jam, tempat, lain: [{jam, tempat, token, url}] }
 */
function buatLinkSesi(acara, tanggal, jam, tempat, hari) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var a = sesiTeks_(acara);
    var tgl = normalisasiTanggalOperator_(tanggal);
    var j = sesiTeks_(normalisasiJamPresensi_(jam));
    if (!a) throw new Error('Acara wajib dipilih.');
    if (!tgl) throw new Error('Tanggal wajib diisi.');
    if (!j) throw new Error('Waktu wajib dipilih.');

    var b = _sesiBaca_(a, tgl);
    var grup = b.items.filter(function(it) { return it.jamKey === j.toLowerCase(); });
    var tp = _sesiTempatKanonik_(grup) || sesiTeks_(tempat);
    if (!tp) throw new Error('Tempat wajib dipilih.');

    var semua = _linkBaca_();
    var sama = function(l) {
      return l.aktif && l.acara.toLowerCase() === a.toLowerCase() && l.tanggal === tgl;
    };
    var ada = semua.filter(function(l) { return sama(l) && sesiJamKey_(l.jam) === j.toLowerCase(); })[0];

    if (!ada) {
      var token = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
      _linkSheet_().appendRow([token, a, tgl, j, tp, sesiTeks_(hari) || _linkNamaHari_(tgl), new Date(), 'Ya']);
      ada = { token: token, acara: a, tanggal: tgl, jam: j, tempat: tp };
    }
    _sesiTandai_(a, tgl);

    var lain = semua.filter(function(l) { return sama(l) && l.token !== ada.token; }).map(function(l) {
      return { jam: l.jam, tempat: l.tempat, token: l.token, url: _linkUrl_(l.token) };
    });

    return {
      token: ada.token,
      url: _linkUrl_(ada.token),
      acara: ada.acara,
      tanggal: ada.tanggal,
      jam: ada.jam,
      tempat: ada.tempat,
      lain: lain
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Untuk halaman operator (dibuka tanpa link sesi): daftar sesi Terpusat yang sedang dibuka admin,
 * mulai hari ini sampai 2 hari ke depan. Operator cukup mengetuk salah satu.
 */
function getSesiAktifOperator() {
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var kini = new Date(), hariIni = Utilities.formatDate(kini, tz, 'yyyy-MM-dd');
  var batas = Utilities.formatDate(new Date(kini.getTime() + 2 * 86400000), tz, 'yyyy-MM-dd');
  var besok = Utilities.formatDate(new Date(kini.getTime() + 86400000), tz, 'yyyy-MM-dd');
  var status = {};
  try { status = _statusMap_(); } catch (e) {}
  return _linkBaca_().filter(function (l) { return l.aktif && l.tanggal >= hariIni && l.tanggal <= batas; })
    .map(function (l) {
      var tutup = status[sesiKunci_(l.acara, l.tanggal, sesiJamKey_(l.jam), '')] === 'Tutup';
      return { token: l.token, acara: l.acara, tanggal: l.tanggal, jam: l.jam, tempat: l.tempat, hari: l.hari || _linkNamaHari_(l.tanggal),
        kapan: l.tanggal === hariIni ? 'Hari ini' : (l.tanggal === besok ? 'Besok' : ''), tutup: tutup };
    })
    .filter(function (l) { return !l.tutup; })
    .sort(function (a, b) { return (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam); });
}

function nonaktifkanLinkSesi(token) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var t = sesiTeks_(token);
    var ada = _linkBaca_().filter(function(l) { return l.token === t; })[0];
    if (!ada) throw new Error('Link tidak ditemukan.');
    _linkSheet_().getRange(ada.r, 8).setValue('Tidak');
    _sesiTandai_(ada.acara, ada.tanggal);
    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

// =====================================================================
// Perapian data & pemeriksaan (menu Aplikasi Jamaah di Google Sheets)
// =====================================================================
function _sesiRapikan_(dryRun) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
    var hasil = { sesi: 0, tempatDiseragamkan: 0, duplikatDihapus: 0, ganda: [] };
    if (!sheet || sheet.getLastRow() < 2) return hasil;

    var jenisMap = _jenisMap_();
    var lastCol = Math.max(sheet.getLastColumn(), 12);
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
    var grup = {};
    var perHari = {};

    rows.forEach(function(row, i) {
      var acara = sesiTeks_(row[1]);
      var tgl = normalisasiTanggalOperator_(row[3]);
      var nama = sesiTeks_(row[4]);
      if (!acara || !tgl || !nama) return;

      var terpusat = jenisMap[acara.toLowerCase()] === SESI_TERPUSAT;
      var jamKey = sesiJamKey_(row[9]);
      var it = {
        r: i + 2,
        row: row,
        nama: nama,
        tempat: sesiTeks_(row[10]),
        ts: (row[0] instanceof Date) ? row[0].getTime() : 0,
        jam: sesiTeks_(normalisasiJamPresensi_(row[9]))
      };
      var key = acara.toLowerCase() + '|' + tgl + '|' + jamKey + '|' + (terpusat ? '' : sesiKelKey_(row[5]));
      if (!grup[key]) grup[key] = [];
      grup[key].push(it);

      var hk = acara.toLowerCase() + '|' + tgl;
      if (!perHari[hk]) perHari[hk] = { acara: acara, tgl: tgl, jam: {} };
      perHari[hk].jam[jamKey] = it.jam || '(tanpa waktu)';
    });

    var hapusSet = {};
    var editTempat = [];
    var editInfaq = [];

    Object.keys(grup).forEach(function(key) {
      var items = grup[key];
      hasil.sesi++;
      var kanonik = _sesiTempatKanonik_(items);

      var infaqSesi = null;
      items.forEach(function(it) {
        if (infaqSesi) return;
        var a = parseFloat(it.row[7]) || 0;
        var c = parseFloat(it.row[8]) || 0;
        if (a || c) infaqSesi = [a, c];
      });

      var terlihat = {};
      items.slice().sort(function(a, c) { return (c.ts - a.ts) || (c.r - a.r); }).forEach(function(it) {
        var k = it.nama.toLowerCase();
        if (terlihat[k]) { hapusSet[it.r] = true; return; }
        terlihat[k] = true;
      });

      var kept = items.filter(function(it) { return !hapusSet[it.r]; });
      kept.forEach(function(it) {
        if (kanonik && it.tempat !== kanonik) editTempat.push({ r: it.r, t: kanonik });
      });

      if (infaqSesi && kept.length) {
        var pertama = kept.reduce(function(m, it) { return it.r < m.r ? it : m; }, kept[0]);
        var a0 = parseFloat(pertama.row[7]) || 0;
        var c0 = parseFloat(pertama.row[8]) || 0;
        if (!a0 && !c0) editInfaq.push({ r: pertama.r, v: infaqSesi });
      }
    });

    hasil.tempatDiseragamkan = editTempat.length;
    hasil.duplikatDihapus = Object.keys(hapusSet).length;

    Object.keys(perHari).forEach(function(hk) {
      var h = perHari[hk];
      var jamList = Object.keys(h.jam).map(function(k) { return h.jam[k]; });
      if (jamList.length > 1) {
        hasil.ganda.push(h.acara + ' • ' + h.tgl + ' → ' + jamList.join(', '));
      }
    });

    if (dryRun) return hasil;

    editTempat.forEach(function(e) { sheet.getRange(e.r, 11).setValue(e.t); });
    editInfaq.forEach(function(e) { sheet.getRange(e.r, 8, 1, 2).setValues([e.v]); });
    Object.keys(hapusSet).map(Number).sort(function(a, c) { return c - a; })
      .forEach(function(r) { sheet.deleteRow(r); });
    SpreadsheetApp.flush();
    return hasil;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Gabungkan dua sesi pada Acara + Tanggal yang sama: baris sesi sumber dipindah ke Waktu sesi tujuan.
 * Nama ganda: yang terbaru dipertahankan. Gunakan '-' untuk sesi lama tanpa waktu.
 */
function gabungkanSesiPresensi(acara, tanggal, jamSumber, jamTujuan) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    function jamInput(v) {
      var t = sesiTeks_(v);
      if (t === '-' || t.toLowerCase() === '(tanpa waktu)') return '';
      return sesiTeks_(normalisasiJamPresensi_(t));
    }

    var sumber = jamInput(jamSumber);
    var tujuan = jamInput(jamTujuan);
    if (!tujuan) throw new Error('Waktu sesi tujuan wajib diisi.');
    if (sumber.toLowerCase() === tujuan.toLowerCase()) throw new Error('Sesi sumber dan tujuan sama.');

    var terpusat = _jenisAcara_(acara) === SESI_TERPUSAT;
    var b = _sesiBaca_(acara, tanggal);
    var sheet = b.sheet;
    var sumberItems = b.items.filter(function(it) { return it.jamKey === sumber.toLowerCase(); });
    var tujuanItems = b.items.filter(function(it) { return it.jamKey === tujuan.toLowerCase(); });
    if (!sumberItems.length) throw new Error('Sesi sumber tidak ditemukan.');

    var semua = tujuanItems.concat(sumberItems);

    function tempatUntuk(it) {
      var tg = terpusat ? tujuanItems : tujuanItems.filter(function(x) { return x.kelKey === it.kelKey; });
      var sg = terpusat ? sumberItems : sumberItems.filter(function(x) { return x.kelKey === it.kelKey; });
      return _sesiTempatKanonik_(tg) || _sesiTempatKanonik_(sg) || it.tempat;
    }

    var infaqSesi = {};
    semua.forEach(function(it) {
      var kk = terpusat ? '' : it.kelKey;
      if (infaqSesi[kk]) return;
      var a = parseFloat(it.row[7]) || 0;
      var c = parseFloat(it.row[8]) || 0;
      if (a || c) infaqSesi[kk] = [a, c];
    });

    var pemenang = {};
    var hapus = [];
    semua.forEach(function(it) {
      if (!it.nama) return;
      var k = it.nama.toLowerCase();
      it._ts = (it.row[0] instanceof Date) ? it.row[0].getTime() : 0;
      var lama = pemenang[k];
      if (!lama) { pemenang[k] = it; return; }
      if (it._ts > lama._ts || (it._ts === lama._ts && it.r > lama.r)) {
        hapus.push(lama.r);
        pemenang[k] = it;
      } else {
        hapus.push(it.r);
      }
    });

    var kept = Object.keys(pemenang).map(function(k) { return pemenang[k]; });
    kept.forEach(function(it) {
      sheet.getRange(it.r, 10, 1, 2).setValues([[tujuan, tempatUntuk(it)]]);
    });

    var perSesi = {};
    kept.forEach(function(it) {
      var kk = terpusat ? '' : it.kelKey;
      if (!perSesi[kk] || it.r < perSesi[kk].r) perSesi[kk] = it;
    });
    Object.keys(perSesi).forEach(function(kk) {
      if (!infaqSesi[kk]) return;
      var a0 = parseFloat(perSesi[kk].row[7]) || 0;
      var c0 = parseFloat(perSesi[kk].row[8]) || 0;
      if (!a0 && !c0) sheet.getRange(perSesi[kk].r, 8, 1, 2).setValues([infaqSesi[kk]]);
    });

    hapus.sort(function(a, c) { return c - a; }).forEach(function(r) { sheet.deleteRow(r); });
    SpreadsheetApp.flush();
    _sesiTandai_(acara, tanggal);

    return { dipindah: sumberItems.length, duplikatDihapus: hapus.length, jam: tujuan };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Menu di Google Sheets (untuk admin) ----------
// Catatan: jika proyek sudah punya fungsi onOpen di file lain, gabungkan isinya.
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Aplikasi Jamaah')
    .addItem('Cek sesi presensi ganda', 'menuCekSesiGanda')
    .addItem('Rapikan tempat & duplikat sesi', 'menuRapikanSesi')
    .addItem('Gabungkan dua sesi presensi', 'menuGabungkanSesi')
    .addToUi();
}

function menuCekSesiGanda() {
  var ui = SpreadsheetApp.getUi();
  var h = _sesiRapikan_(true);
  var teks = 'Jumlah sesi: ' + h.sesi +
    '\nTempat yang akan diseragamkan: ' + h.tempatDiseragamkan +
    '\nNama ganda dalam sesi yang sama: ' + h.duplikatDihapus +
    '\n\nAcara dengan lebih dari satu waktu pada tanggal yang sama (' + h.ganda.length + '):\n' +
    (h.ganda.length ? h.ganda.slice(0, 40).join('\n') : '- tidak ada -') +
    (h.ganda.length > 40 ? '\n... dan ' + (h.ganda.length - 40) + ' lainnya' : '');
  ui.alert('Cek Sesi Presensi', teks, ui.ButtonSet.OK);
}

function menuRapikanSesi() {
  var ui = SpreadsheetApp.getUi();
  var cek = _sesiRapikan_(true);
  var tanya = ui.alert(
    'Rapikan Sesi Presensi',
    'Akan menyeragamkan tempat pada ' + cek.tempatDiseragamkan + ' baris dan menghapus ' +
    cek.duplikatDihapus + ' baris nama ganda dalam sesi yang sama. Lanjutkan?\n' +
    '(Disarankan salin dulu sheet Presensi sebagai cadangan.)',
    ui.ButtonSet.YES_NO
  );
  if (tanya !== ui.Button.YES) return;
  var h = _sesiRapikan_(false);
  ui.alert('Selesai', 'Tempat diseragamkan: ' + h.tempatDiseragamkan +
    '\nDuplikat dihapus: ' + h.duplikatDihapus, ui.ButtonSet.OK);
}

function menuGabungkanSesi() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt(
    'Gabungkan Sesi',
    'Isi dengan format:  Acara | yyyy-mm-dd | Waktu sumber | Waktu tujuan\n' +
    'Contoh:  Pertemuan Bulanan Oktober | 2026-10-25 | Sore | Malam\n' +
    '(gunakan - untuk sesi lama tanpa waktu)',
    ui.ButtonSet.OK_CANCEL
  );
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var p = r.getResponseText().split('|').map(function(x) { return x.trim(); });
  if (p.length !== 4) { ui.alert('Format salah. Harus 4 bagian dipisah tanda |'); return; }
  try {
    var h = gabungkanSesiPresensi(p[0], p[1], p[2], p[3]);
    ui.alert('Selesai', 'Baris dipindah: ' + h.dipindah +
      '\nDuplikat dihapus: ' + h.duplikatDihapus + '\nWaktu: ' + h.jam, ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('Gagal', String(e && e.message ? e.message : e), ui.ButtonSet.OK);
  }
}

// =====================================================================
// LAPORAN GABUNGAN: semua sesi digabung menjadi satu acara
// (berdasarkan Acara + Tanggal + Waktu), dengan rekap per kelompok.
// filter: { acara, dari: 'yyyy-mm-dd', sampai: 'yyyy-mm-dd' }  (semuanya opsional)
// =====================================================================
function getRekapAcaraGabungan(filter) {
  filter = filter || {};
  var acaraFilter = Array.isArray(filter.acara) ? filter.acara : (filter.acara ? [filter.acara] : []);
  var acaraSet = {};
  acaraFilter.forEach(function(a) { var v = sesiTeks_(a).toLowerCase(); if (v) acaraSet[v] = true; });
  var dari = normalisasiTanggalOperator_(filter.dari) || '';
  var sampai = normalisasiTanggalOperator_(filter.sampai) || '';

  var jenisMap = _jenisMap_();
  var st = _statusMap_();
  var groups = {};

  function ambilGrup(acara, tgl, jam) {
    var jk = sesiJamKey_(jam);
    var key = acara.toLowerCase() + '|' + tgl + '|' + jk;
    if (!groups[key]) {
      groups[key] = {
        acara: acara,
        terpusat: jenisMap[acara.toLowerCase()] === SESI_TERPUSAT,
        tanggal: tgl,
        hari: _linkNamaHari_(tgl),
        jam: sesiTeks_(normalisasiJamPresensi_(jam)),
        jamKey: jk,
        kel: {},
        infaqSesi: {}
      };
    }
    return groups[key];
  }

  function masuk(acara, tgl) {
    if (Object.keys(acaraSet).length && !acaraSet[acara.toLowerCase()]) return false;
    if (dari && tgl < dari) return false;
    if (sampai && tgl > sampai) return false;
    return true;
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
  if (sheet && sheet.getLastRow() >= 2) {
    var lastCol = Math.max(sheet.getLastColumn(), 12);
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
    rows = _presensiUnik_(rows);   // catatan ganda pada sesi yang sama dihitung sekali (catatan terbaru)
    var petaJG = _petaJamaahLaporan_();
    rows.forEach(function(row) {
      var acara = sesiTeks_(row[1]);
      var tgl = normalisasiTanggalOperator_(row[3]);
      var nama = sesiTeks_(row[4]);
      if (!acara || !tgl || !nama || !masuk(acara, tgl)) return;

      var g = ambilGrup(acara, tgl, row[9]);
      var namaKel = sesiTeks_(row[5]) || '(tanpa kelompok)';
      // Acara Terpusat: kelompok mengikuti master Jamaah (sama dengan Rekap Harian & Rapor).
      if (g.terpusat) {
        var mjG = petaJG.cari(row.length >= KOL_ID_PRESENSI_ ? sesiTeks_(row[KOL_ID_PRESENSI_ - 1]) : '', nama);
        if (mjG && mjG.kelompok && mjG.kelompok !== '-') namaKel = mjG.kelompok;
      }
      var kelKey = g.terpusat ? '' : sesiKelKey_(row[5]);
      var k = g.kel[namaKel];
      if (!k) {
        k = g.kel[namaKel] = { kelompok: namaKel, hadir: 0, ijin: 0, alpha: 0, bg: 0, lain: 0, total: 0, _t: {}, kelKey: kelKey };
      }
      var s = sesiTeks_(row[6]).toLowerCase();
      if (s === 'hadir') k.hadir++;
      else if (s === 'ijin') k.ijin++;
      else if (s === 'alpha') k.alpha++;
      else if (s === 'bukan giliran') k.bg++;
      else k.lain++;
      k.total++;

      var tp = sesiTeks_(row[10]);
      if (tp) k._t[tp] = (k._t[tp] || 0) + 1;

      if (!g.infaqSesi[kelKey]) g.infaqSesi[kelKey] = { i1: 0, i2: 0 };
      var a1 = parseFloat(row[7]) || 0;
      var a2 = parseFloat(row[8]) || 0;
      if (!g.infaqSesi[kelKey].i1 && a1) g.infaqSesi[kelKey].i1 = a1;
      if (!g.infaqSesi[kelKey].i2 && a2) g.infaqSesi[kelKey].i2 = a2;
    });
  }

  // Sesi yang sudah dibuka admin tetapi belum ada presensinya tetap ditampilkan (agar bisa ditutup/dibuka).
  _linkBaca_().forEach(function(l) {
    if (!l.aktif || !masuk(l.acara, l.tanggal)) return;
    var g = ambilGrup(l.acara, l.tanggal, l.jam);
    g.tempatAdmin = l.tempat;
  });

  var hasil = Object.keys(groups).map(function(key) {
    var g = groups[key];
    var baris = Object.keys(g.kel).map(function(n) {
      var k = g.kel[n];
      var tempat = '';
      var maks = 0;
      Object.keys(k._t).forEach(function(t) { if (k._t[t] > maks) { maks = k._t[t]; tempat = t; } });
      return {
        kelompok: k.kelompok,
        tempat: g.terpusat ? (g.tempatAdmin || tempat) : tempat,
        hadir: k.hadir, ijin: k.ijin, alpha: k.alpha, bg: k.bg, lain: k.lain, total: k.total,
        tutup: st[sesiKunci_(g.acara, g.tanggal, g.jamKey, g.terpusat ? '' : k.kelKey)] === 'Tutup'
      };
    }).sort(function(a, c) { return a.kelompok.localeCompare(c.kelompok); });

    var tot = { hadir: 0, ijin: 0, alpha: 0, bg: 0, lain: 0, total: 0 };
    baris.forEach(function(r) { Object.keys(tot).forEach(function(f) { tot[f] += r[f]; }); });

    var infaq1 = 0, infaq2 = 0;
    Object.keys(g.infaqSesi).forEach(function(k) { infaq1 += g.infaqSesi[k].i1; infaq2 += g.infaqSesi[k].i2; });

    var tempatGrup = g.terpusat ? (g.tempatAdmin || (baris[0] && baris[0].tempat) || '') : '';
    return {
      acara: g.acara,
      jenis: g.terpusat ? SESI_TERPUSAT : SESI_PER_KELOMPOK,
      tanggal: g.tanggal,
      hari: g.hari,
      jam: g.jam,
      tempat: tempatGrup,
      tutup: g.terpusat ? st[sesiKunci_(g.acara, g.tanggal, g.jamKey, '')] === 'Tutup' : false,
      kelompok: baris,
      total: tot,
      infaq1: infaq1,
      infaq2: infaq2
    };
  });

  hasil.sort(function(a, c) {
    if (a.tanggal !== c.tanggal) return a.tanggal < c.tanggal ? 1 : -1;
    return a.acara.localeCompare(c.acara) || a.jam.localeCompare(c.jam);
  });
  return hasil;
}

/**
 * Judul halaman untuk link sesi (dipakai doGet): nama acara pada link.
 * Judul ini yang tampil di pratinjau link WhatsApp / tab browser. Link tidak valid -> '' (pakai judul bawaan).
 */
function _judulLinkSesi_(token) {
  try {
    return _sesiResolveToken_(token).acara;
  } catch (e) {
    return '';
  }
}


/**
 * LAPORAN KEHADIRAN BERDASARKAN KELOMPOK + GENDER.
 * Mengikuti filter yang sedang dipilih pada tab Laporan.
 * Total Peserta dihitung dari Master Jamaah. Untuk filter beberapa tanggal/acara,
 * status yang dipakai adalah status terakhir setiap jamaah dalam cakupan filter,
 * sehingga satu jamaah tidak dihitung berulang kali.
 * Status Bukan Giliran tidak dimasukkan ke total peserta maupun tiga status laporan.
 */



// =====================================================================
// ASRAMA AL-QUR'AN — ATURAN PER PENYELENGGARAAN
// ---------------------------------------------------------------------
// Asrama diadakan beberapa kali setahun. Setiap penyelenggaraan bisa
// 1 hari atau lebih, jumlah sesinya bisa berbeda, dan jumlah sesi wajib
// tiap klasifikasi juga ditetapkan per penyelenggaraan.
// Aturan disimpan admin di sheet "AturanAsrama".
// Presensi Asrama dicocokkan ke penyelenggaraan berdasarkan TANGGAL.
// Jika ada presensi Asrama yang tanggalnya belum masuk aturan mana pun,
// sesi-sesi yang tanggalnya berdekatan (maks. 3 hari) dikelompokkan
// otomatis memakai aturan bawaan (ditandai "belum diatur").
// Status: Cukup (hadir = wajib), Lebih (hadir > wajib) = HADIR PENUH.
//         Kurang (hadir < wajib), Ijin / Alpha (tidak hadir sama sekali).
// =====================================================================
var ASRAMA_NAMA_ACARA_ = "Asrama Al-Qur'an";
var ASRAMA_SHEET_ATURAN_ = 'AturanAsrama';
var ASRAMA_HEADER_ATURAN_ = ['ID', 'Nama Penyelenggaraan', 'Tanggal Mulai', 'Tanggal Selesai', 'Jumlah Sesi',
  'Wajib Mubalegh Tugasan', 'Wajib Pengurus Desa', 'Wajib Pengurus Kelompok', 'Wajib Lainnya'];
var ASRAMA_KLASIFIKASI_ = [
  { key: 'mt', label: 'Mubalegh Tugasan', cocok: 'mubalegh tugasan', bawaan: 9 },
  { key: 'pd', label: 'Pengurus Desa', cocok: 'pengurus desa', bawaan: 4 },
  { key: 'pk', label: 'Pengurus Kelompok', cocok: 'pengurus kelompok', bawaan: 3 },
  { key: 'lain', label: 'Lainnya', cocok: '', bawaan: 2 }
];
var ASRAMA_JARAK_HARI_ = 3;

function asramaLow_(v) { return String(v == null ? '' : v).trim().toLocaleLowerCase('id').replace(/\s+/g, ' '); }
function asramaHari_(tgl) { var p = String(tgl).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000; }
function asramaNomorSesi_(v) {
  var m = String(v == null ? '' : v).trim().match(/^Sesi\s*(\d{1,2})$/i);
  return m ? Number(m[1]) : 0;
}
function asramaLabelTanggal_(mulai, selesai) {
  var B = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  function f(t) { var p = String(t).split('-'); return Number(p[2]) + ' ' + B[Number(p[1]) - 1] + ' ' + p[0]; }
  if (!mulai) return '';
  if (!selesai || selesai === mulai) return f(mulai);
  var a = mulai.split('-'), b = selesai.split('-');
  if (a[0] === b[0] && a[1] === b[1]) return Number(a[2]) + '–' + f(selesai);
  return f(mulai) + ' – ' + f(selesai);
}

/** Kategori kewajiban Asrama dari teks klasifikasi (ambil yang tertinggi). */
function asramaKategori_(klasifikasi) {
  var d = asramaLow_(klasifikasi).split(/[,;|\n\r]+/).map(function(x) { return x.trim(); });
  for (var i = 0; i < ASRAMA_KLASIFIKASI_.length - 1; i++) {
    if (d.indexOf(ASRAMA_KLASIFIKASI_[i].cocok) !== -1) return ASRAMA_KLASIFIKASI_[i];
  }
  return ASRAMA_KLASIFIKASI_[ASRAMA_KLASIFIKASI_.length - 1];
}

function asramaSheetAturan_(buatJikaTidakAda) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(ASRAMA_SHEET_ATURAN_);
  if (!sh && buatJikaTidakAda) {
    sh = ss.insertSheet(ASRAMA_SHEET_ATURAN_);
    sh.getRange(1, 1, 1, ASRAMA_HEADER_ATURAN_.length).setValues([ASRAMA_HEADER_ATURAN_]).setFontWeight('bold');
    sh.getRange('C:D').setNumberFormat('@');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Semua aturan penyelenggaraan yang dicatat admin. */
function asramaBacaAturan_() {
  var sh = asramaSheetAturan_(false);
  if (!sh || sh.getLastRow() < 2) return [];
  var data = sh.getRange(2, 1, sh.getLastRow() - 1, ASRAMA_HEADER_ATURAN_.length).getValues();
  var hasil = [];
  data.forEach(function(r, i) {
    var id = String(r[0] || '').trim();
    var mulai = normalisasiTanggalOperator_(r[2]);
    var selesai = normalisasiTanggalOperator_(r[3]) || mulai;
    if (!id || !mulai) return;
    var jumlahSesi = Math.max(1, Number(r[4]) || 1);
    var wajib = {};
    ASRAMA_KLASIFIKASI_.forEach(function(k, x) {
      var n = r[5 + x] === '' || r[5 + x] == null ? k.bawaan : Number(r[5 + x]);
      wajib[k.key] = Math.max(0, Math.min(jumlahSesi, isNaN(n) ? k.bawaan : n));
    });
    hasil.push({ id: id, baris: i + 2, nama: String(r[1] || '').trim() || ('Asrama ' + asramaLabelTanggal_(mulai, selesai)),
      mulai: mulai, selesai: selesai < mulai ? mulai : selesai, jumlahSesi: jumlahSesi, wajib: wajib, otomatis: false });
  });
  hasil.sort(function(a, b) { return a.mulai.localeCompare(b.mulai); });
  return hasil;
}

/**
 * Baca presensi Asrama sekali, lalu bentuk daftar penyelenggaraan
 * (aturan admin + kelompok otomatis untuk tanggal yang belum diatur).
 * Setiap penyelenggaraan memuat catatan per nama.
 */
function asramaKumpulkanPenyelenggaraan_(dataPresensi) {
  var aturan = asramaBacaAturan_();
  if (!dataPresensi) {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
    dataPresensi = sh && sh.getLastRow() >= 2
      ? sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), 12)).getValues() : [];
  }
  var target = asramaLow_(ASRAMA_NAMA_ACARA_);
  var catatan = [];
  dataPresensi.forEach(function(row) {
    if (asramaLow_(row[1]) !== target) return;
    var nama = String(row[4] || '').trim();
    var sesi = asramaNomorSesi_(row[9]);
    var tgl = normalisasiTanggalOperator_(row[3]);
    if (!nama || !sesi || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
    var st = asramaLow_(row[6] || 'alpha');
    if (st === 'izin') st = 'ijin';
    if (st.indexOf('bukan') === 0 || st === 'bg') st = 'bg';
    else if (st !== 'hadir' && st !== 'ijin' && st !== 'sakit') st = 'alpha';
    catatan.push({ nama: nama, kN: asramaLow_(nama), kelompok: String(row[5] || '').trim(), tgl: tgl, sesi: sesi,
      status: st, ket: String(row[11] || '').trim() });
  });

  // Catatan yang tidak masuk aturan mana pun -> dikelompokkan otomatis.
  function cariAturan(tgl) {
    for (var i = 0; i < aturan.length; i++) if (tgl >= aturan[i].mulai && tgl <= aturan[i].selesai) return aturan[i];
    return null;
  }
  var tanggalLepas = {};
  catatan.forEach(function(c) { c.p = cariAturan(c.tgl); if (!c.p) tanggalLepas[c.tgl] = true; });
  var otomatis = [];
  Object.keys(tanggalLepas).sort().forEach(function(t) {
    var akhir = otomatis[otomatis.length - 1];
    if (akhir && asramaHari_(t) - asramaHari_(akhir.selesai) <= ASRAMA_JARAK_HARI_) akhir.selesai = t;
    else otomatis.push({ id: 'auto-' + t, nama: '', mulai: t, selesai: t, jumlahSesi: 0, wajib: {}, otomatis: true });
  });
  catatan.forEach(function(c) {
    if (c.p) return;
    for (var i = 0; i < otomatis.length; i++) {
      if (c.tgl >= otomatis[i].mulai && c.tgl <= otomatis[i].selesai) { c.p = otomatis[i]; break; }
    }
  });
  otomatis.forEach(function(p) {
    p.nama = 'Asrama ' + asramaLabelTanggal_(p.mulai, p.selesai) + ' (belum diatur)';
  });

  var semua = aturan.concat(otomatis);
  semua.forEach(function(p) { p.orang = {}; p.sesiTercatat = {}; });
  catatan.forEach(function(c) {
    var p = c.p; if (!p) return;
    p.sesiTercatat[c.sesi] = true;
    if (!p.orang[c.kN]) p.orang[c.kN] = { nama: c.nama, kelompok: c.kelompok, sesi: {}, ket: {} };
    // Satu nama dihitung sekali per nomor sesi (catatan terakhir yang dipakai).
    p.orang[c.kN].sesi[c.sesi] = c.status;
    if (c.ket) p.orang[c.kN].ket[c.sesi] = c.ket;
  });
  semua.forEach(function(p) {
    var maks = Object.keys(p.sesiTercatat).reduce(function(m, s) { return Math.max(m, Number(s)); }, 0);
    if (p.otomatis) {
      p.jumlahSesi = Math.max(1, maks);
      ASRAMA_KLASIFIKASI_.forEach(function(k) { p.wajib[k.key] = Math.min(k.bawaan, p.jumlahSesi); });
    } else {
      p.jumlahSesi = Math.max(p.jumlahSesi, maks);
    }
    p.label = asramaLabelTanggal_(p.mulai, p.selesai);
  });
  semua.sort(function(a, b) { return a.mulai.localeCompare(b.mulai); });
  return semua;
}

/** Hitung kepatuhan satu orang pada satu penyelenggaraan. */
function asramaHitungOrang_(p, klasifikasi, kN) {
  var kat = asramaKategori_(klasifikasi);
  var wajib = p.wajib[kat.key];
  var o = p.orang[kN] || { sesi: {}, ket: {} };
  var sesi = [], hadir = 0, ijin = 0, ket = [];
  for (var i = 1; i <= p.jumlahSesi; i++) {
    var st = o.sesi[i];
    var kode = st === 'hadir' ? 'H' : (st === 'ijin' || st === 'sakit') ? 'I' : st === 'bg' ? '-' : st ? 'A' : '-';
    sesi.push(kode);
    if (kode === 'H') hadir++;
    if (kode === 'I') { ijin++; if (o.ket[i] && ket.length < 3) ket.push('S' + i + ': ' + o.ket[i]); }
  }
  var status = hadir === 0 ? (ijin ? 'Ijin' : 'Alpha') : (hadir > wajib ? 'Lebih' : (hadir === wajib ? 'Cukup' : 'Kurang'));
  if (wajib === 0) status = hadir > 0 ? 'Lebih' : 'Cukup';
  return { kategori: kat, wajib: wajib, hadir: hadir, ijin: ijin, sesi: sesi, keteranganIjin: ket, status: status,
    penuh: status === 'Cukup' || status === 'Lebih' };
}

function asramaRingkasPenyelenggaraan_(p) {
  var wajib = {};
  ASRAMA_KLASIFIKASI_.forEach(function(k) { wajib[k.label] = p.wajib[k.key]; });
  return { id: p.id, nama: p.nama, mulai: p.mulai, selesai: p.selesai, label: p.label, jumlahSesi: p.jumlahSesi,
    wajib: wajib, wajibKode: p.wajib, otomatis: !!p.otomatis,
    sesiTercatat: Object.keys(p.sesiTercatat).length };
}

// ---------------------------------------------------------------------
// Fungsi untuk halaman admin (Master aturan)
// ---------------------------------------------------------------------
function getDaftarAturanAsrama() {
  return asramaKumpulkanPenyelenggaraan_().map(asramaRingkasPenyelenggaraan_).reverse();
}

function simpanAturanAsrama(obj) {
  obj = obj || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var mulai = normalisasiTanggalOperator_(obj.mulai);
    var selesai = normalisasiTanggalOperator_(obj.selesai) || mulai;
    if (!mulai) throw new Error('Tanggal mulai wajib diisi.');
    if (selesai < mulai) throw new Error('Tanggal selesai tidak boleh sebelum tanggal mulai.');
    var jumlahSesi = Number(obj.jumlahSesi);
    if (!(jumlahSesi >= 1 && jumlahSesi <= 50)) throw new Error('Jumlah sesi harus antara 1 dan 50.');
    var wajib = ASRAMA_KLASIFIKASI_.map(function(k) {
      var n = Number(obj.wajib && obj.wajib[k.key]);
      if (isNaN(n) || n < 0) throw new Error('Jumlah sesi wajib ' + k.label + ' belum benar.');
      if (n > jumlahSesi) throw new Error('Wajib ' + k.label + ' (' + n + ') melebihi jumlah sesi (' + jumlahSesi + ').');
      return n;
    });
    var id = String(obj.id || '').trim();
    if (/^auto-/.test(id)) id = '';
    var lain = asramaBacaAturan_().filter(function(a) { return a.id !== id; });
    lain.forEach(function(a) {
      if (mulai <= a.selesai && selesai >= a.mulai) {
        throw new Error('Tanggalnya bertabrakan dengan "' + a.nama + '" (' + asramaLabelTanggal_(a.mulai, a.selesai) + ').');
      }
    });
    var nama = String(obj.nama || '').trim() || ('Asrama ' + asramaLabelTanggal_(mulai, selesai));
    var sh = asramaSheetAturan_(true);
    var baris = [id || Utilities.getUuid(), nama, mulai, selesai, jumlahSesi].concat(wajib);
    var target = 0;
    if (id && sh.getLastRow() >= 2) {
      var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === id) { target = i + 2; break; }
    }
    if (!target) target = sh.getLastRow() + 1;
    sh.getRange(target, 3, 1, 2).setNumberFormat('@');
    sh.getRange(target, 1, 1, baris.length).setValues([baris]);
    return { ok: true, id: baris[0], pesan: 'Aturan "' + nama + '" tersimpan.' };
  } finally {
    lock.releaseLock();
  }
}

function hapusAturanAsrama(id) {
  id = String(id || '').trim();
  var sh = asramaSheetAturan_(false);
  if (!id || !sh || sh.getLastRow() < 2) throw new Error('Aturan tidak ditemukan.');
  var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]).trim() === id) { sh.deleteRow(i + 2); return { ok: true }; }
  }
  throw new Error('Aturan tidak ditemukan.');
}

/** Pilih penyelenggaraan untuk sebuah tanggal (yang memuat tanggal itu, atau paling dekat). */
function asramaPilihUntukTanggal_(daftar, tanggal) {
  if (!daftar.length) return null;
  tanggal = normalisasiTanggalOperator_(tanggal);
  if (!tanggal) return daftar[daftar.length - 1];
  var terbaik = null, jarak = Infinity;
  daftar.forEach(function(p) {
    var d = tanggal < p.mulai ? asramaHari_(p.mulai) - asramaHari_(tanggal)
      : tanggal > p.selesai ? asramaHari_(tanggal) - asramaHari_(p.selesai) : 0;
    if (d < jarak) { jarak = d; terbaik = p; }
  });
  return jarak <= ASRAMA_JARAK_HARI_ ? terbaik : null;
}

/** Jumlah sesi Asrama untuk tanggal tertentu (dipakai pilihan "Sesi" di halaman presensi). */
function getInfoSesiAsrama(tanggal) {
  var p = asramaPilihUntukTanggal_(asramaKumpulkanPenyelenggaraan_(), tanggal);
  return p ? asramaRingkasPenyelenggaraan_(p) : null;
}

/**
 * Akumulasi kehadiran Asrama per nama untuk penyelenggaraan pada tanggal tsb.
 * Tanpa tanggal: penyelenggaraan terbaru.
 */
function getAkumulasiPresensiAsrama(tanggal) {
  var daftar = asramaKumpulkanPenyelenggaraan_();
  var p = tanggal ? asramaPilihUntukTanggal_(daftar, tanggal) : daftar[daftar.length - 1];
  var hasil = {};
  if (!p) return hasil;
  Object.keys(p.orang).forEach(function(kN) {
    var o = p.orang[kN];
    var hadir = Object.keys(o.sesi).filter(function(s) { return o.sesi[s] === 'hadir'; }).length;
    hasil[kN] = { nama: o.nama, hadir: hadir, total: p.jumlahSesi, penyelenggaraan: p.nama };
  });
  return hasil;
}

/**
 * Rekap kehadiran Asrama untuk SATU penyelenggaraan.
 * idPenyelenggaraan kosong = penyelenggaraan terbaru.
 */
function getRekapPresensiAsramaLengkap(idPenyelenggaraan) {
  var daftar = asramaKumpulkanPenyelenggaraan_();
  var daftarRingkas = daftar.map(asramaRingkasPenyelenggaraan_).reverse();
  var p = null;
  if (idPenyelenggaraan) p = daftar.filter(function(x) { return x.id === idPenyelenggaraan; })[0] || null;
  if (!p) p = daftar[daftar.length - 1] || null;
  if (!p) {
    return { rows: [], total: { peserta: 0, hadir: 0, wajib: 0, rataRata: 0, memenuhi: 0, belum: 0 },
      jumlahSesi: 0, penyelenggaraan: null, daftar: daftarRingkas };
  }

  var orang = {};
  (getJamaahForPresensi(ASRAMA_NAMA_ACARA_, '', '') || []).forEach(function(j) {
    var nama = String(j.nama || '').trim(); if (!nama) return;
    orang[asramaLow_(nama)] = { nama: nama, kelompok: j.kelompok || '-', kategori: j.kategori || '-', gender: j.gender || '-',
      klasifikasi: j.dapukan || j.klasifikasi || '' };
  });
  Object.keys(p.orang).forEach(function(kN) {
    if (!orang[kN]) orang[kN] = { nama: p.orang[kN].nama, kelompok: p.orang[kN].kelompok || '-', kategori: '-', gender: '-', klasifikasi: '' };
  });

  var rows = Object.keys(orang).map(function(kN) {
    var j = orang[kN];
    var h = asramaHitungOrang_(p, j.klasifikasi, kN);
    return { nama: j.nama, kelompok: j.kelompok, kategori: j.kategori, gender: j.gender,
      klasifikasi: h.kategori.label, kelompokKewajiban: h.kategori.label,
      hadir: h.hadir, total: p.jumlahSesi, wajib: h.wajib,
      persen: h.wajib ? Math.min(100, h.hadir / h.wajib * 100) : 100,
      kekurangan: Math.max(0, h.wajib - h.hadir), memenuhi: h.penuh, statusKepatuhan: h.status,
      sesi: h.sesi, keteranganIjin: h.keteranganIjin };
  });
  rows.sort(function(a, b) { return String(a.nama).localeCompare(String(b.nama), 'id', { numeric: true, sensitivity: 'base' }); });
  var totalHadir = rows.reduce(function(n, r) { return n + Math.min(r.hadir, r.wajib); }, 0);
  var totalWajib = rows.reduce(function(n, r) { return n + r.wajib; }, 0);
  var memenuhi = rows.filter(function(r) { return r.memenuhi; }).length;
  return { rows: rows,
    total: { peserta: rows.length, hadir: totalHadir, wajib: totalWajib,
      rataRata: totalWajib ? Math.min(100, totalHadir / totalWajib * 100) : 0, memenuhi: memenuhi, belum: rows.length - memenuhi },
    jumlahSesi: p.jumlahSesi, penyelenggaraan: asramaRingkasPenyelenggaraan_(p), daftar: daftarRingkas };
}

// =====================================================================
// API FLUTTER - PRESENSI ASRAMA AL-QUR'AN
// =====================================================================
// API ini menggunakan sheet dan fungsi yang SUDAH ADA. Tidak membuat
// database/sheet baru dan tidak mengubah alur aplikasi web lama.

function apiFlutterJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function apiFlutterDoGet_(e) {
  try {
    var p = (e && e.parameter) || {};
    var action = String(p.action || '').trim().toLowerCase();
    var acara = p.acara || "Asrama Al-Qur'an";

    if (action === 'roster') {
      var rows = getJamaahOperatorPresensi(
        acara, p.kelompok || '', p.gender || ''
      ) || [];
      return apiFlutterJson_({ ok: true, data: rows });
    }

    if (action === 'status') {
      var status = getStatusPresensiJam(
        acara, p.tanggal || '', p.sesi || p.jam || '', p.tempat || ''
      );
      return apiFlutterJson_({ ok: true, data: status });
    }

    if (action === 'rekap') {
      return apiFlutterJson_({ ok: true, data: getAkumulasiPresensiAsrama(p.tanggal || '') });
    }

    return apiFlutterJson_({ ok: false, message: 'Action API tidak dikenal.' });
  } catch (err) {
    return apiFlutterJson_({
      ok: false,
      message: String(err && err.message ? err.message : err)
    });
  }
}

// Dipanggil melalui HTTP POST dari Flutter.
// Format body: {"action":"save","data":{acara,hari,tanggal,jam,tempat,infaq1,infaq2,data:[...]}}
function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents
      ? e.postData.contents : '';
    var payload = JSON.parse(raw || '{}');
    if (String(payload.action || '').trim().toLowerCase() !== 'save') {
      throw new Error('Action POST tidak dikenal.');
    }

    var data = payload.data || {};
    data.acara = data.acara || "Asrama Al-Qur'an";
    data.jam = data.jam || data.sesi || '';
    data.tempat = data.tempat || '';
    if (!data.tanggal) throw new Error('Tanggal wajib diisi.');
    if (!data.jam) throw new Error('Sesi wajib diisi.');
    if (!Array.isArray(data.data)) throw new Error('Daftar presensi tidak valid.');

    var hasil = simpanDataPresensiJam(data);
    return apiFlutterJson_({ ok: true, message: hasil });
  } catch (err) {
    return apiFlutterJson_({
      ok: false,
      message: String(err && err.message ? err.message : err)
    });
  }
}


// =====================================================================
// TAMBAHAN: REKAP HARIAN (satu acara, satu tanggal, beberapa sesi)
// Menggabungkan semua sesi (mis. Pagi dan Malam) pada Acara + Tanggal yang sama.
// Aturan: jamaah cukup hadir di SALAH SATU sesi untuk dihitung Hadir pada hari itu.
//   Hadir  : minimal satu sesi Hadir
//   Ijin   : tidak ada Hadir, minimal satu sesi Ijin/Sakit
//   Alpha  : tidak ada Hadir maupun Ijin
//   Bukan Giliran : semua sesi yang tercatat Bukan Giliran (tidak dihitung dalam persentase)
//   Belum Tercatat: peserta acara wajib yang belum ada catatan presensi (tidak dihitung)
// Fungsi lama tidak diubah. Tempel di BAGIAN PALING BAWAH Code.gs.
// =====================================================================
function getRekapHarianPresensi(acara, tanggal) {
  var a = sesiTeks_(acara);
  var tgl = normalisasiTanggalOperator_(tanggal);
  if (!a || !tgl) throw new Error('Pilih acara dan tanggal terlebih dahulu.');

  var terpusat = _jenisAcara_(a) === SESI_TERPUSAT;
  var b = _sesiBaca_(a, tgl);

  // ---- Daftar sesi (waktu) pada hari itu, diurutkan menurut urutan waktu ----
  var URUT_WAKTU = ['subuh', 'pagi', 'siang', 'dhuhur', 'dzuhur', 'ashar', 'sore', 'maghrib', 'isya', 'malam'];
  function kunciUrut(jam) {
    var j = String(jam || '').toLowerCase();
    var m = j.match(/^(\d{2}):(\d{2})$/);
    if (m) return 1000 + Number(m[1]) * 60 + Number(m[2]);
    var i = URUT_WAKTU.indexOf(j);
    if (i >= 0) return i * 100 + 100;
    var s = j.match(/sesi\s*(\d+)/);
    if (s) return 5000 + Number(s[1]);
    return 9000;
  }
  var sesiMap = {};
  b.items.forEach(function(it) {
    var k = it.jamKey;
    if (!sesiMap[k]) sesiMap[k] = { key: k, jam: it.jam || '(tanpa waktu)', _items: [], _infaq: {} };
    sesiMap[k]._items.push(it);
    // Infaq per sesi: Terpusat satu nilai; Per Kelompok satu nilai per kelompok (nilai non-nol pertama).
    var kk = terpusat ? '' : it.kelKey;
    var i1 = parseFloat(it.row[7]) || 0, i2 = parseFloat(it.row[8]) || 0;
    if (!sesiMap[k]._infaq[kk]) sesiMap[k]._infaq[kk] = [0, 0];
    if (!sesiMap[k]._infaq[kk][0] && i1) sesiMap[k]._infaq[kk][0] = i1;
    if (!sesiMap[k]._infaq[kk][1] && i2) sesiMap[k]._infaq[kk][1] = i2;
  });
  var sesiList = Object.keys(sesiMap).map(function(k) { return sesiMap[k]; })
    .sort(function(x, y) { return (kunciUrut(x.jam) - kunciUrut(y.jam)) || x.jam.localeCompare(y.jam); });

  // ---- Peserta: jamaah yang memiliki acara ini di Acara Wajib, ditambah nama yang tercatat ----
  var petaJ = _petaJamaahLaporan_();
  var orang = {};
  (getJamaahForPresensi(a, '', '') || []).forEach(function(p) {
    var nm = sesiTeks_(p.nama);
    if (!nm) return;
    orang[nm.toLowerCase()] = { nama: nm, kelompok: sesiTeks_(p.kelompok) || '-', kategori: sesiTeks_(p.kategori) || '-',
      gender: sesiTeks_(p.gender) || '-', status: {}, _ts: {}, keterangan: '' };
  });

  sesiList.forEach(function(s) {
    s._items.forEach(function(it) {
      if (!it.nama) return;
      var key = it.nama.toLowerCase();
      if (!orang[key]) {
        // Nama tercatat tetapi bukan peserta wajib: kelompok/gender/kategori diambil dari master Jamaah (sama dengan laporan lain).
        var idIt = it.row && it.row.length >= KOL_ID_PRESENSI_ ? sesiTeks_(it.row[KOL_ID_PRESENSI_ - 1]) : '';
        var mj = petaJ.cari(idIt, it.nama);
        orang[key] = { nama: it.nama, kelompok: (mj && mj.kelompok !== '-' ? mj.kelompok : (it.kelompok || '-')), kategori: mj ? mj.kategori : '-',
          gender: mj ? mj.gender : '-', status: {}, _ts: {}, keterangan: '' };
      }
      var ts = (it.row[0] instanceof Date) ? it.row[0].getTime() : 0;
      // Bila ada catatan ganda pada sesi yang sama, pakai yang terbaru.
      if (orang[key]._ts[s.key] !== undefined && orang[key]._ts[s.key] > ts) return;
      orang[key]._ts[s.key] = ts;
      orang[key].status[s.key] = normalisasiStatusBukanGiliran_(it.row[6]);
      var ket = sesiTeks_(it.row[11]);
      if (ket && orang[key].status[s.key] === 'Ijin') orang[key].keterangan = s.jam + ': ' + ket;
    });
  });

  var KODE = { 'Hadir': 'H', 'Ijin': 'I', 'Sakit': 'I', 'Alpha': 'A', 'Bukan Giliran': 'BG' };
  var rows = Object.keys(orang).map(function(key) {
    var p = orang[key];
    var kode = [], hadir = 0, ijin = 0, alpha = 0, bg = 0, tercatat = 0;
    sesiList.forEach(function(s) {
      var st = p.status[s.key];
      if (!st) { kode.push('-'); return; }
      tercatat++;
      kode.push(KODE[st] || 'A');
      if (st === 'Hadir') hadir++;
      else if (st === 'Ijin' || st === 'Sakit') ijin++;
      else if (st === 'Bukan Giliran') bg++;
      else alpha++;
    });
    var statusHari;
    if (!tercatat) statusHari = 'Belum Tercatat';
    else if (hadir) statusHari = 'Hadir';
    else if (ijin) statusHari = 'Ijin';
    else if (bg && !alpha) statusHari = 'Bukan Giliran';
    else statusHari = 'Alpha';
    return { nama: p.nama, kelompok: p.kelompok, kategori: p.kategori, gender: p.gender,
             sesi: kode, hadirSesi: hadir, jumlahSesi: sesiList.length, status: statusHari, keterangan: p.keterangan };
  }).sort(function(x, y) {
    return x.kelompok.localeCompare(y.kelompok, 'id', { numeric: true, sensitivity: 'base' }) ||
           x.nama.localeCompare(y.nama, 'id', { numeric: true, sensitivity: 'base' });
  });

  // ---- Ringkasan per kelompok ----
  function kosong() { return { peserta: 0, hadir: 0, ijin: 0, alpha: 0, bukanGiliran: 0, belum: 0 }; }
  var perKel = {}, total = kosong();
  rows.forEach(function(r) {
    var k = perKel[r.kelompok] || (perKel[r.kelompok] = kosong());
    [k, total].forEach(function(t) {
      if (r.status === 'Hadir') t.hadir++;
      else if (r.status === 'Ijin') t.ijin++;
      else if (r.status === 'Alpha') t.alpha++;
      else if (r.status === 'Bukan Giliran') t.bukanGiliran++;
      else t.belum++;
      if (r.status === 'Hadir' || r.status === 'Ijin' || r.status === 'Alpha') t.peserta++;
    });
  });
  function persen(t) { return t.peserta ? Math.round(t.hadir / t.peserta * 1000) / 10 : 0; }
  var ringkasan = Object.keys(perKel).sort(function(x, y) { return x.localeCompare(y, 'id', { numeric: true }); })
    .map(function(k) { var t = perKel[k]; t.kelompok = k; t.persen = persen(t); return t; });
  total.persen = persen(total);

  // ---- Info tiap sesi ----
  var infaqTotal = [0, 0];
  var sesiInfo = sesiList.map(function(s, i) {
    var i1 = 0, i2 = 0;
    Object.keys(s._infaq).forEach(function(k) { i1 += s._infaq[k][0]; i2 += s._infaq[k][1]; });
    infaqTotal[0] += i1; infaqTotal[1] += i2;
    var hadir = rows.filter(function(r) { return r.sesi[i] === 'H'; }).length;
    return { jam: s.jam, tempat: _sesiTempatKanonik_(s._items), hadir: hadir, infaq1: i1, infaq2: i2 };
  });

  return {
    acara: a, tanggal: tgl, hari: _linkNamaHari_(tgl), jenis: terpusat ? SESI_TERPUSAT : SESI_PER_KELOMPOK,
    sesi: sesiInfo, rows: rows, ringkasan: ringkasan, total: total,
    infaq1: infaqTotal[0], infaq2: infaqTotal[1]
  };
}

/** Daftar Acara + Tanggal yang punya catatan presensi (terbaru di atas), untuk pilihan Rekap Harian. */
function getDaftarHariPresensi() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
  if (!sh || sh.getLastRow() < 2) return [];
  var last = sh.getLastRow();
  var cache = CacheService.getScriptCache();
  var kunci = 'daftarHariPresensi_v3_' + last + '_' + _presensiVersi_();
  try { var ada = cache.get(kunci); if (ada) return JSON.parse(ada); } catch (e) {}

  var n = last - 1;
  var kolBD = sh.getRange(2, 2, n, 3).getValues();   // B Acara, C, D Tanggal
  var kolJ = sh.getRange(2, 10, n, 1).getValues();   // J Jam
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var memoTgl = {}, memoJam = {};
  function tgl(v) {
    if (v instanceof Date) {
      var t = v.getTime(); if (isNaN(t)) return '';
      if (!(t in memoTgl)) memoTgl[t] = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      return memoTgl[t];
    }
    var s = String(v == null ? '' : v).trim(); if (!s) return '';
    if (!(s in memoTgl)) memoTgl[s] = normalisasiTanggalOperator_(s);
    return memoTgl[s];
  }
  function jam(v) {
    if (v instanceof Date) {
      var t = v.getTime(); if (isNaN(t)) return '';
      if (!(t in memoJam)) memoJam[t] = Utilities.formatDate(v, tz, 'HH:mm');
      return memoJam[t];
    }
    var s = String(v == null ? '' : v).trim(); if (!s) return '';
    if (!(s in memoJam)) memoJam[s] = sesiTeks_(normalisasiJamPresensi_(s));
    return memoJam[s];
  }

  var map = {};
  for (var i = 0; i < n; i++) {
    var a = sesiTeks_(kolBD[i][0]), t = tgl(kolBD[i][2]);
    if (!a || !t) continue;
    var k = a.toLowerCase() + '|' + t;
    if (!map[k]) map[k] = { acara: a, tanggal: t, sesi: {} };
    var j = jam(kolJ[i][0]);
    map[k].sesi[j.toLowerCase()] = j || '(tanpa waktu)';
  }
  var hasil = Object.keys(map).map(function(k) {
    var m = map[k];
    return { acara: m.acara, tanggal: m.tanggal, hari: _linkNamaHari_(m.tanggal),
             sesi: Object.keys(m.sesi).map(function(s) { return m.sesi[s]; }) };
  }).sort(function(x, y) { return y.tanggal.localeCompare(x.tanggal) || x.acara.localeCompare(y.acara, 'id'); });

  try { var teks = JSON.stringify(hasil); if (teks.length < 95000) cache.put(kunci, teks, 21600); } catch (e) {}
  return hasil;
}


// =====================================================================
// RAPOR KEHADIRAN PRIBADI (per jamaah, per bulan)
// Aturan:
// - Acara wajib biasa: terpenuhi bila hadir minimal 1 sesi dalam bulan itu.
// - Acara yang dalam sehari ada beberapa sesi (mis. Daerahan: Pagi & Malam):
//   cukup hadir di SALAH SATU sesi. Satu acara + satu tanggal = satu kehadiran.
// - Acara di daftar ACARA_TIDAK_DIREKAP_ (mis. Sambung Kelompok, masih
//   percobaan) tidak dimasukkan ke hitungan rapor.
// - Asrama Al-Qur'an: dihitung PER PENYELENGGARAAN yang jatuh di bulan itu,
//   memakai aturan di sheet AturanAsrama (jumlah sesi & wajib per klasifikasi).
//   Hadir penuh bila status Cukup atau Lebih. Satu penyelenggaraan dihitung
//   sebagai satu kehadiran wajib (bukan per sesi).
// - Acara yang belum diadakan bulan itu tidak dihitung sebagai kekurangan.
// - Status "Bukan Giliran" tidak dihitung kurang dan tidak masuk persentase.
// =====================================================================
// Acara yang SEMENTARA tidak dihitung di rapor. Hapus dari daftar ini bila sudah
// ingin dihitung lagi (tulis huruf kecil).
var ACARA_TIDAK_DIREKAP_ = ['sambung kelompok'];

function getRaporKehadiranBulanan(bulan, tahun) {
  bulan = Number(bulan); tahun = Number(tahun);
  if (!(bulan >= 1 && bulan <= 12) || !tahun) throw new Error('Periode rapor tidak valid.');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var hariIni = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var NAMA_BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var NAMA_HARI = ['Ahad','Senin','Selasa','Rabu','Kamis',"Jum'at",'Sabtu'];
  var ASRAMA = "asrama al-qur'an";
  function low(v) { return String(v == null ? '' : v).trim().toLocaleLowerCase('id').replace(/\s+/g, ' '); }
  function kunciBulan(b, t) { return t + '-' + ('0' + b).slice(-2); }
  function geser(b, t, n) { var d = new Date(t, b - 1 + n, 1); return { b: d.getMonth() + 1, t: d.getFullYear() }; }
  function hariDari(tgl) { var p = String(tgl).split('-'); return NAMA_HARI[new Date(+p[0], +p[1] - 1, +p[2]).getDay()]; }
  function normStatus(s) {
    s = low(s || 'alpha');
    if (s === 'izin') s = 'ijin';
    if (s.indexOf('bukan') === 0 || s === 'bg') return 'bg';
    if (s === 'hadir' || s === 'ijin' || s === 'sakit') return s;
    return 'alpha';
  }

  var ini = { b: bulan, t: tahun, k: kunciBulan(bulan, tahun) };
  var lalu1 = geser(bulan, tahun, -1), lalu2 = geser(bulan, tahun, -2), depan = geser(bulan, tahun, 1);
  var kunciTren = [kunciBulan(lalu2.b, lalu2.t), kunciBulan(lalu1.b, lalu1.t), ini.k];
  var kunciDepan = kunciBulan(depan.b, depan.t);

  // ---------- 1. Baca sheet Presensi sekali ----------
  var perNama = {};            // nama -> { hari:{bulan:{acara|tanggal:{...}}}, bulanIni:[...], tren:{k:{h,n}} }
  var sesiBerlangsung = {};    // acara(low) -> true (ada sesi bulan ini, siapa pun)
  var sh = ss.getSheetByName('Presensi');
  var data = [];
  if (sh && sh.getLastRow() >= 2) {
    data = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), 12)).getValues();
    data = _presensiUnik_(data);   // catatan ganda pada sesi yang sama dihitung sekali (catatan terbaru)
    data.forEach(function(row) {
      var acara = String(row[1] || '').trim();
      var nama = String(row[4] || '').trim();
      if (!acara || !nama) return;
      var kN = low(nama), kA = low(acara);
      var status = normStatus(row[6]);
      var jam = normalisasiJamPresensi_(row[9]);
      if (ACARA_TIDAK_DIREKAP_.indexOf(kA) !== -1) return;
      // Sesi Asrama dihitung terpisah per penyelenggaraan (lihat di bawah).
      if (kA === ASRAMA && asramaNomorSesi_(row[9])) return;
      var tgl = normalisasiTanggalOperator_(row[3]);
      var mm = String(tgl || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!mm) return;
      var kb = mm[1] + '-' + mm[2];
      if (kunciTren.indexOf(kb) === -1) return;
      if (!perNama[kN]) perNama[kN] = { hari: {}, bulanIni: [], tren: {} };
      var p = perNama[kN];
      if (kb === ini.k) sesiBerlangsung[kA] = true;
      // Gabungkan semua sesi pada acara + tanggal yang sama menjadi satu kehadiran.
      if (!p.hari[kb]) p.hari[kb] = {};
      var kunciHari = kA + '|' + tgl;
      var hr = p.hari[kb][kunciHari];
      if (!hr) hr = p.hari[kb][kunciHari] = { acara: acara, kA: kA, tanggal: tgl, jam: [], status: [], ket: '' };
      hr.jam.push(jam); hr.status.push(status);
      var ket = String(row[11] || '').trim();
      if (ket && !hr.ket) hr.ket = ket;
    });
  }
  // Status satu hari: Hadir bila salah satu sesi Hadir; Bukan Giliran bila semua BG;
  // selain itu Sakit/Ijin bila ada, lalu Alpha.
  Object.keys(perNama).forEach(function(kN) {
    var p = perNama[kN];
    Object.keys(p.hari).forEach(function(kb) {
      Object.keys(p.hari[kb]).forEach(function(k) {
        var hr = p.hari[kb][k], st = hr.status;
        var status = st.indexOf('hadir') !== -1 ? 'hadir'
          : st.every(function(x) { return x === 'bg'; }) ? 'bg'
          : st.indexOf('sakit') !== -1 ? 'sakit' : st.indexOf('ijin') !== -1 ? 'ijin' : 'alpha';
        if (status !== 'bg') {
          if (!p.tren[kb]) p.tren[kb] = { h: 0, n: 0 };
          p.tren[kb].n++;
          if (status === 'hadir') p.tren[kb].h++;
        }
        if (kb === ini.k) {
          var jamUnik = hr.jam.filter(function(j, i, a) { return j && a.indexOf(j) === i; });
          p.bulanIni.push({ acara: hr.acara, kA: hr.kA, tanggal: hr.tanggal, jam: jamUnik.length === 1 ? jamUnik[0] : '',
            status: status, ket: hr.ket });
        }
      });
    });
  });

  // ---------- 1b. Penyelenggaraan Asrama ----------
  var penyAsrama = asramaKumpulkanPenyelenggaraan_(data);
  function penyDiBulan(k) {
    return penyAsrama.filter(function(x) { return x.mulai <= k + '-31' && x.selesai >= k + '-01'; });
  }
  var penyBulanIni = penyDiBulan(ini.k);
  var penyTren = {};
  kunciTren.forEach(function(k) { penyTren[k] = penyDiBulan(k); });

  // ---------- 2. Jadwal acara bulan ini & bulan depan ----------
  var jadwalIni = {};     // acara(low) -> [tanggal yang akan datang bulan ini]
  var jadwalDepan = [];   // {tanggal, acara, kA, tempat, petugasTeks}
  (getJadwalList() || []).forEach(function(j) {
    var tgl = String(j.tanggal || '').slice(0, 10);
    var kA = low(j.namaAcara);
    if (!kA || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
    if (tgl.slice(0, 7) === ini.k && tgl >= hariIni) {
      if (!jadwalIni[kA]) jadwalIni[kA] = [];
      jadwalIni[kA].push(tgl);
    }
    if (tgl.slice(0, 7) === kunciDepan) {
      jadwalDepan.push({ tanggal: tgl, acara: String(j.namaAcara).trim(), kA: kA, tempat: String(j.tempat || '').trim(),
        jam: String(j.waktu || '').trim(),
        tugas: { 'MC': j.mc, 'Mubalegh': j.mubalegh, 'Pengisian 1': j.pengisian1, 'Pengisian 2': j.pengisian2, 'Nasehat akhir': j.nasehatAkhir, 'Petugas': j.petugas } });
    }
  });
  jadwalDepan.sort(function(a, b) { return a.tanggal.localeCompare(b.tanggal); });

  // ---------- 3. Petugas bulan depan (sheet Petugas) ----------
  var tugasDepan = {};   // nama(low) -> [{acara, job}]
  var shP = ss.getSheetByName('Petugas');
  if (shP && shP.getLastRow() >= 2) {
    shP.getRange(2, 1, shP.getLastRow() - 1, 7).getDisplayValues().forEach(function(r) {
      var bRaw = low(r[1]), t = Number(r[2]);
      var b = Number(bRaw) || (NAMA_BULAN.map(function(x) { return x.toLowerCase(); }).indexOf(bRaw) + 1);
      if (b !== depan.b || t !== depan.t) return;
      var nm = low(r[5]);
      if (!nm) return;
      if (!tugasDepan[nm]) tugasDepan[nm] = [];
      tugasDepan[nm].push({ acara: String(r[3] || '').trim(), job: String(r[4] || '').trim() });
    });
  }

  // ---------- 4. Susun rapor per jamaah ----------
  var hasil = {};
  (getJamaahList() || []).forEach(function(j) {
    var nama = String(j.nama || '').trim();
    if (!nama) return;
    var kN = low(nama);
    var p = perNama[kN] || { hari: {}, bulanIni: [], tren: {} };
    var daftarWajib = String(j.acaraWajib || '').split(/[,;\n]+/).map(function(x) { return x.trim(); })
      .filter(function(x) { return x && ACARA_TIDAK_DIREKAP_.indexOf(low(x)) === -1; });
    var unikWajib = [];
    daftarWajib.forEach(function(a) { if (!unikWajib.some(function(x) { return low(x) === low(a); })) unikWajib.push(a); });

    // Asrama: hitung per penyelenggaraan
    var wajibAsramaOrang = unikWajib.some(function(a) { return low(a) === ASRAMA; });
    function nilaiAsrama(py) {
      var h = asramaHitungOrang_(py, j.klasifikasi, kN);
      var selesai = py.selesai < hariIni;
      h.st = h.penuh ? 'ok' : (selesai ? 'kurang' : 'proses');
      h.dihitung = (wajibAsramaOrang || py.orang[kN]) && (h.penuh || selesai);
      return h;
    }
    var asramaIni = penyBulanIni.map(function(py) { return { py: py, h: nilaiAsrama(py) }; });

    // Ringkasan bulan ini
    var r = { hadir: 0, ijin: 0, sakit: 0, alpha: 0, bg: 0, asramaKurang: 0 };
    p.bulanIni.forEach(function(x) { r[x.status === 'bg' ? 'bg' : x.status]++; });
    asramaIni.forEach(function(x) {
      if (!x.h.dihitung) return;
      if (x.h.penuh) r.hadir++;
      else if (x.h.status === 'Ijin') r.ijin++;
      else if (x.h.status === 'Alpha') r.alpha++;
      else r.asramaKurang++;
    });
    var dihitung = r.hadir + r.ijin + r.sakit + r.alpha + r.asramaKurang;

    // Status per acara wajib
    var acara = [];
    unikWajib.forEach(function(nmAcara) {
      var kA = low(nmAcara);
      if (kA === ASRAMA) {
        if (!asramaIni.length) {
          var nantiA = (jadwalIni[kA] || []).sort()[0];
          if (nantiA) acara.push({ nama: nmAcara, status: 'belum', detail: Number(nantiA.slice(8)) + ' ' + NAMA_BULAN[bulan - 1].slice(0, 3) });
          return;   // bulan ini tidak ada Asrama -> tidak ditampilkan
        }
        asramaIni.forEach(function(x) {
          var h = x.h, py = x.py;
          acara.push({ nama: nmAcara, status: py.mulai > hariIni && !h.hadir ? 'belum' : h.st, asrama: true,
            hadir: h.hadir, wajib: h.wajib, jumlahSesi: py.jumlahSesi, statusAsrama: h.status,
            label: py.label, sesiTercatat: Object.keys(py.sesiTercatat).length,
            detail: h.wajib ? h.hadir + ' / ' + h.wajib + ' sesi' : 'tidak wajib' });
        });
        return;
      }
      acara.push(statusAcaraBiasa(nmAcara, kA));
    });
    function statusAcaraBiasa(nmAcara, kA) {
      var catatan = p.bulanIni.filter(function(x) { return x.kA === kA; });
      if (catatan.some(function(x) { return x.status === 'hadir'; })) return { nama: nmAcara, status: 'ok', detail: '1 / 1' };
      if (catatan.length && catatan.every(function(x) { return x.status === 'bg'; })) return { nama: nmAcara, status: 'bg', detail: 'bukan giliran' };
      if (catatan.length || sesiBerlangsung[kA]) {
        var adaIjin = catatan.filter(function(x) { return x.status === 'ijin' || x.status === 'sakit'; })[0];
        return { nama: nmAcara, status: 'kurang', detail: adaIjin ? (adaIjin.status === 'sakit' ? 'sakit' : 'ijin') : '0 / 1' };
      }
      var nanti = (jadwalIni[kA] || []).sort()[0];
      return { nama: nmAcara, status: 'belum', detail: nanti ? (Number(nanti.slice(8)) + ' ' + NAMA_BULAN[bulan - 1].slice(0, 3)) : 'jadwal belum ada' };
    }

    // Rincian tidak hadir bulan ini
    var tidakHadir = p.bulanIni.filter(function(x) { return x.status !== 'hadir' && x.status !== 'bg'; })
      .sort(function(a, b) { return (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam); })
      .map(function(x) {
        return { tanggal: x.tanggal, hari: hariDari(x.tanggal), acara: x.acara, sesi: /^Sesi/i.test(x.jam) ? x.jam : '',
                 status: x.status === 'ijin' ? 'Ijin' : (x.status === 'sakit' ? 'Sakit' : 'Alpha'), ket: x.ket };
      });
    // Asrama yang belum hadir penuh: cukup satu baris ringkas.
    asramaIni.forEach(function(x) {
      var h = x.h;
      if (!h.dihitung || h.penuh) return;
      tidakHadir.push({ tanggal: x.py.mulai, hari: hariDari(x.py.mulai), acara: ASRAMA_NAMA_ACARA_, sesi: '',
        status: h.status === 'Ijin' ? 'Ijin' : (h.status === 'Alpha' ? 'Alpha' : 'Kurang'),
        ket: 'Hadir ' + h.hadir + ' dari ' + h.wajib + ' sesi wajib, kurang ' + (h.wajib - h.hadir) +
          (h.keteranganIjin.length ? ' · ' + h.keteranganIjin.join('; ') : '') });
    });
    tidakHadir.sort(function(a, b) { return a.tanggal.localeCompare(b.tanggal); });

    // Tren 3 bulan
    var tren = kunciTren.map(function(k) {
      var t = p.tren[k] ? { h: p.tren[k].h, n: p.tren[k].n } : null;
      penyTren[k].forEach(function(py) {
        var h = nilaiAsrama(py);
        if (!h.dihitung) return;
        if (!t) t = { h: 0, n: 0 };
        t.n++; if (h.penuh) t.h++;
      });
      return { label: NAMA_BULAN[Number(k.slice(5)) - 1].slice(0, 3), persen: t && t.n ? Math.round(t.h / t.n * 100) : null };
    });

    // Bulan depan: acara wajib miliknya + tugas
    var wajibLow = unikWajib.map(low);
    var bulanDepan = [];
    jadwalDepan.forEach(function(jd) {
      var tugasJadwal = [];
      Object.keys(jd.tugas).forEach(function(peran) {
        var isi = low(jd.tugas[peran]);
        if (isi && isi.split(/[,;\n]+/).map(function(x) { return x.trim(); }).indexOf(kN) !== -1) tugasJadwal.push(peran);
      });
      if (wajibLow.indexOf(jd.kA) === -1 && !tugasJadwal.length) return;
      bulanDepan.push({ tanggal: jd.tanggal, hari: hariDari(jd.tanggal), acara: jd.acara, tempat: jd.tempat, tugas: tugasJadwal.join(', ') });
    });
    (tugasDepan[kN] || []).forEach(function(t) {
      var sudah = bulanDepan.some(function(b) { return low(b.acara) === low(t.acara) && b.tugas; });
      if (!sudah) bulanDepan.push({ tanggal: '', hari: '', acara: t.acara, tempat: '', tugas: t.job });
    });

    var kurang = acara.filter(function(a) { return a.status === 'kurang'; }).length;
    hasil[kN] = {
      nama: nama, kelompok: j.kelompok || '', kategori: j.kategori || '', klasifikasi: j.klasifikasi || '',
      ringkas: { hadir: r.hadir, ijin: r.ijin, sakit: r.sakit, alpha: r.alpha, bg: r.bg, asramaKurang: r.asramaKurang, dihitung: dihitung,
                 persen: dihitung ? Math.round(r.hadir / dihitung * 100) : null },
      jumlahWajib: unikWajib.length,
      acara: acara, kurang: kurang, tidakHadir: tidakHadir, tren: tren, bulanDepan: bulanDepan.slice(0, 8)
    };
  });

  return {
    periode: { bulan: bulan, tahun: tahun, label: NAMA_BULAN[bulan - 1] + ' ' + tahun,
               bulanDepan: NAMA_BULAN[depan.b - 1] + ' ' + depan.t },
    dibuat: Utilities.formatDate(new Date(), tz, 'd MMMM yyyy, HH.mm').replace(/January|February|March|April|May|June|July|August|September|October|November|December/,
      function(e) { return NAMA_BULAN[['January','February','March','April','May','June','July','August','September','October','November','December'].indexOf(e)]; }),
    rapor: hasil
  };
}

/**
 * Foto jamaah untuk Rapor Kehadiran, dikirim sebagai data gambar (base64)
 * agar selalu tampil di lingkaran foto dan ikut terbawa saat rapor diunduh.
 * Input: daftar URL foto (kolom Foto URL). Output: { url: 'data:image/...' }.
 */
function getFotoRaporDataUrl(daftarUrl) {
  var hasil = {};
  (daftarUrl || []).slice(0, 80).forEach(function(url) {
    url = String(url || '').trim();
    if (!url) return;
    var m = url.match(/[?&]id=([^&]+)/) || url.match(/\/file\/d\/([^/?]+)/) || url.match(/\/d\/([^/?]+)/);
    var id = m ? decodeURIComponent(m[1]) : '';
    var blob = null;
    try {
      if (id) {
        var res = UrlFetchApp.fetch('https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w240', {
          headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true, followRedirects: true });
        if (res.getResponseCode() === 200 && /^image\//.test(String(res.getHeaders()['Content-Type'] || res.getBlob().getContentType()))) blob = res.getBlob();
      }
    } catch (e) {}
    try {
      if (!blob && id) blob = DriveApp.getFileById(id).getBlob();
    } catch (e) {}
    try {
      if (!blob && /^https?:\/\//.test(url)) {
        var r2 = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
        if (r2.getResponseCode() === 200) blob = r2.getBlob();
      }
    } catch (e) {}
    if (blob && blob.getBytes().length < 4 * 1024 * 1024) {
      hasil[url] = 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes());
    }
  });
  return hasil;
}


// =====================================================================
// LAPORAN OPERATOR — rekap presensi per kelompok untuk acara di
// ACARA_LAPORAN_OPERATOR_. Satu kelompok, satu acara, satu bulan.
// =====================================================================
// Daftar acara di halaman OPERATOR: pilihan "Nama Acara" pada Presensi dan
// pilihan acara pada Laporan Kelompok (urutan sesuai daftar ini).
// Ubah daftar ini bila ingin menambah / mengurangi acara.
var ACARA_LAPORAN_OPERATOR_ = [
  'Sambung Desa',
  'Sambung Kelompok',
  'Musyawarah 5 unsur',
  'Turba Desa',
  'Turba Daerah',
  'Muda Mudi Kelompok',
  'Muda Mudi Desa',
  'Cabe Rawit Kelompok',
  'Daerahan Daerah',
  'Ibu Ibu Kelompok',
  'Ibu Ibu Sedesa',
  'Ibu Ibu Sedaerah',
  'Keputrian Daerah',
  'Materi Organisasi',
  'Mubalegh Sedesa',
  'Muda Mudi Daerah'
];

function getOpsiLaporanOperator() {
  var m = getAllMasterData();
  // Pakai penulisan nama persis seperti di Master Data (huruf besar/kecil), bila ada.
  var master = {};
  (m.acaraWajib || []).forEach(function(a) { a = sesiTeks_(a); if (a) master[a.toLowerCase()] = a; });
  var acara = ACARA_LAPORAN_OPERATOR_.map(function(a) { return master[sesiTeks_(a).toLowerCase()] || sesiTeks_(a); });
  return { acara: acara, kelompok: (m.kelompok || []).map(sesiTeks_).filter(Boolean) };
}

function getLaporanOperatorKelompok(acara, kelompok, bulan, tahun, tokenLogin) {
  // Wajib login; akun kelompok hanya boleh melihat laporan kelompoknya sendiri.
  var akun = _authOperator_(tokenLogin);
  if (_akunUser_(akun.kelompok) !== 'semua') kelompok = akun.kelompok;
  var a = sesiTeks_(acara), kel = sesiTeks_(kelompok);
  bulan = Number(bulan); tahun = Number(tahun);
  if (!a || !kel) throw new Error('Pilih acara dan kelompok terlebih dahulu.');
  if (!(bulan >= 1 && bulan <= 12) || !tahun) throw new Error('Periode belum benar.');
  var NB = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var NH = ['Ahad','Senin','Selasa','Rabu','Kamis',"Jum'at",'Sabtu'];
  var awalan = tahun + '-' + ('0' + bulan).slice(-2);
  var aL = a.toLowerCase(), kelL = kel.toLowerCase();

  var sesi = {}, orang = {};
  (getJamaahForPresensi(a, '', '') || []).forEach(function(p) {
    if (sesiTeks_(p.kelompok).toLowerCase() !== kelL) return;
    var nm = sesiTeks_(p.nama); if (!nm) return;
    orang[nm.toLowerCase()] = { nama: nm, gender: sesiTeks_(p.gender) || '-', kategori: sesiTeks_(p.kategori) || '-', st: {}, ts: {} };
  });

  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
  if (sh && sh.getLastRow() >= 2) {
    sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), 12)).getValues().forEach(function(row) {
      if (sesiTeks_(row[1]).toLowerCase() !== aL) return;
      if (sesiTeks_(row[5]).toLowerCase() !== kelL) return;
      var tgl = normalisasiTanggalOperator_(row[3]);
      if (!tgl || tgl.slice(0, 7) !== awalan) return;
      var nm = sesiTeks_(row[4]); if (!nm) return;
      var jam = sesiTeks_(normalisasiJamPresensi_(row[9]));
      var sk = tgl + '|' + jam.toLowerCase();
      if (!sesi[sk]) sesi[sk] = { key: sk, tanggal: tgl, jam: jam || '-', tempat: sesiTeks_(row[10]), infaq1: 0, infaq2: 0 };
      var i1 = parseFloat(row[7]) || 0, i2 = parseFloat(row[8]) || 0;
      if (!sesi[sk].infaq1 && i1) sesi[sk].infaq1 = i1;
      if (!sesi[sk].infaq2 && i2) sesi[sk].infaq2 = i2;
      if (!sesi[sk].tempat && row[10]) sesi[sk].tempat = sesiTeks_(row[10]);
      var k = nm.toLowerCase();
      if (!orang[k]) orang[k] = { nama: nm, gender: '-', kategori: '-', st: {}, ts: {} };
      var ts = row[0] instanceof Date ? row[0].getTime() : 0;
      if (orang[k].ts[sk] !== undefined && orang[k].ts[sk] > ts) return;   // pakai catatan terbaru
      orang[k].ts[sk] = ts;
      orang[k].st[sk] = normalisasiStatusBukanGiliran_(row[6]);
    });
  }

  var daftarSesi = Object.keys(sesi).map(function(k) { return sesi[k]; })
    .sort(function(x, y) { return (x.tanggal + x.jam).localeCompare(y.tanggal + y.jam); });
  daftarSesi.forEach(function(s) {
    var p = s.tanggal.split('-');
    s.hari = NH[new Date(+p[0], +p[1] - 1, +p[2]).getDay()];
    s.label = Number(p[2]) + ' ' + NB[+p[1] - 1].slice(0, 3);
    s.h = 0; s.i = 0; s.a = 0; s.bg = 0;
  });

  var KODE = { 'Hadir': 'H', 'Ijin': 'I', 'Sakit': 'I', 'Bukan Giliran': 'BG' };
  var rows = Object.keys(orang).map(function(k) {
    var o = orang[k], r = { nama: o.nama, gender: o.gender, kategori: o.kategori, h: 0, i: 0, a: 0, bg: 0, kode: [] };
    daftarSesi.forEach(function(s) {
      var st = o.st[s.key];
      var kd = st ? (KODE[st] || 'A') : '-';
      r.kode.push(kd);
      if (kd === 'H') { r.h++; s.h++; } else if (kd === 'I') { r.i++; s.i++; } else if (kd === 'A') { r.a++; s.a++; } else if (kd === 'BG') { r.bg++; s.bg++; }
    });
    var n = r.h + r.i + r.a;
    r.persen = n ? Math.round(r.h / n * 100) : null;
    return r;
  }).sort(function(x, y) { return x.nama.localeCompare(y.nama, 'id', { sensitivity: 'base' }); });

  var tot = { h: 0, i: 0, a: 0, bg: 0, infaq1: 0, infaq2: 0 };
  daftarSesi.forEach(function(s) {
    var n = s.h + s.i + s.a;
    s.persen = n ? Math.round(s.h / n * 100) : null;
    tot.h += s.h; tot.i += s.i; tot.a += s.a; tot.bg += s.bg; tot.infaq1 += s.infaq1; tot.infaq2 += s.infaq2;
    delete s.key;
  });
  var nTot = tot.h + tot.i + tot.a;
  tot.persen = nTot ? Math.round(tot.h / nTot * 100) : null;
  return { acara: a, kelompok: kel, periode: NB[bulan - 1] + ' ' + tahun, sesi: daftarSesi, rows: rows, total: tot };
}

/**
 * Simpan gambar rapor (JPG) ke Google Drive admin, folder "Rapor Kehadiran Jamaah".
 * Dipakai versi HP: di HP, unduhan dari dalam aplikasi sering diblokir, jadi
 * gambar disimpan ke Drive lalu dibuka di tab baru untuk diunduh / dibagikan.
 * File bisa dilihat siapa saja yang memegang link-nya (agar bisa dibuka di HP tanpa login).
 * File lama dengan nama sama dibuang ke sampah supaya folder tidak menumpuk.
 */
/**
 * Mengubah HTML cetak (dibuat di HP) menjadi PDF di server, simpan ke Drive, dan kembalikan link.
 * Dipakai versi HP untuk Jadwal, Susunan Petugas, dan Acuan Acara (aman di iPhone).
 */
function simpanCetakPdfDrive(html, namaFile) {
  html = String(html || '');
  if (!html || html.length > 3 * 1024 * 1024) throw new Error('Isi cetak tidak valid.');
  var nama = String(namaFile || 'Cetak').replace(/[\\\/:*?"<>|]/g, '').replace(/\.pdf$/i, '').slice(0, 150) + '.pdf';
  var dok = '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>' + html + '</body></html>';
  var pdf = Utilities.newBlob(dok, 'text/html', 'cetak.html').getAs('application/pdf').setName(nama);
  var folderName = 'Cetak Jadwal & Petugas';
  var it = DriveApp.getFoldersByName(folderName);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(folderName);
  var lama = folder.getFilesByName(nama);
  while (lama.hasNext()) { try { lama.next().setTrashed(true); } catch (e) {} }
  var file = folder.createFile(pdf);
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  var id = file.getId();
  return { id: id, nama: nama,
    lihat: 'https://drive.google.com/file/d/' + id + '/view',
    unduh: 'https://drive.google.com/uc?export=download&id=' + id };
}

function simpanGambarRaporDrive(dataUrl, namaFile, folderNama) {
  var m = String(dataUrl || '').match(/^data:(image\/jpeg|application\/pdf);base64,([\s\S]+)$/i);
  if (!m) throw new Error('File rapor tidak valid.');
  var tipe = m[1].toLowerCase(), pdf = tipe === 'application/pdf';
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > 10 * 1024 * 1024) throw new Error('File terlalu besar.');
  var nama = String(namaFile || 'Rapor Kehadiran').replace(/[\\\/:*?"<>|]/g, '').replace(/\.(jpe?g|pdf)$/i, '').slice(0, 150) + (pdf ? '.pdf' : '.jpg');
  var folderName = String(folderNama || 'Rapor Kehadiran Jamaah').replace(/[\\\/:*?"<>|]/g, '').slice(0, 80) || 'Rapor Kehadiran Jamaah';
  var it = DriveApp.getFoldersByName(folderName);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(folderName);
  var lama = folder.getFilesByName(nama);
  while (lama.hasNext()) { try { lama.next().setTrashed(true); } catch (e) {} }
  var file = folder.createFile(Utilities.newBlob(bytes, tipe, nama));
  // Dibuka dari HP yang belum login akun pemilik -> Drive akan "minta akses".
  // Karena itu file dibuat bisa DILIHAT oleh siapa saja yang memegang link-nya
  // (link acak, tidak muncul di pencarian). Hapus file di folder ini bila sudah tidak perlu.
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  var id = file.getId();
  return { id: id, nama: nama,
    lihat: 'https://drive.google.com/file/d/' + id + '/view',
    unduh: 'https://drive.google.com/uc?export=download&id=' + id };
}

// =====================================================================
// AKUN OPERATOR (login pengurus kelompok untuk halaman Operator)
// Sheet "AkunOperator": Username | Nama | Kelompok | Hash | Salt | Aktif | Dibuat | Login Terakhir
// Kelompok "Semua" = operator tingkat desa (boleh semua kelompok).
// Password disimpan dalam bentuk sandi acak (hash SHA-256 + salt), bukan teks asli.
// =====================================================================
var AKUN_OP_SHEET_ = 'AkunOperator';
var AKUN_OP_HEADER_ = ['Username', 'Nama', 'Kelompok', 'Hash Password', 'Salt', 'Aktif', 'Dibuat', 'Login Terakhir'];
var AKUN_OP_HARI_ = 30;   // login berlaku 30 hari di HP yang sama

function _akunSheet_(buat) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(AKUN_OP_SHEET_);
  if (!sh && buat) {
    sh = ss.insertSheet(AKUN_OP_SHEET_);
    sh.getRange(1, 1, 1, AKUN_OP_HEADER_.length).setValues([AKUN_OP_HEADER_]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function _akunUser_(u) { return String(u == null ? '' : u).trim().toLowerCase().replace(/\s+/g, ''); }
function _akunHash_(password, salt) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(salt) + '|' + String(password), Utilities.Charset.UTF_8);
  return b.map(function(x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function _akunBaca_() {
  var sh = _akunSheet_(false);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, AKUN_OP_HEADER_.length).getValues().map(function(r, i) {
    return { baris: i + 2, username: _akunUser_(r[0]), nama: String(r[1] || '').trim(), kelompok: String(r[2] || '').trim() || 'Semua',
      hash: String(r[3] || ''), salt: String(r[4] || ''), aktif: String(r[5]).toLowerCase() !== 'tidak' && r[5] !== false,
      loginTerakhir: r[7] instanceof Date ? Utilities.formatDate(r[7], Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') : String(r[7] || '') };
  }).filter(function(a) { return a.username; });
}
function _akunCari_(username) {
  var u = _akunUser_(username);
  return _akunBaca_().filter(function(a) { return a.username === u; })[0] || null;
}
function _tokenSimpan_(token, data) { PropertiesService.getScriptProperties().setProperty('opTok_' + token, JSON.stringify(data)); }
function _tokenBaca_(token) {
  if (!token || !/^[0-9a-z-]{10,80}$/i.test(token)) return null;
  var v = PropertiesService.getScriptProperties().getProperty('opTok_' + token);
  if (!v) return null;
  try { v = JSON.parse(v); } catch (e) { return null; }
  if (!v || v.exp < Date.now()) { PropertiesService.getScriptProperties().deleteProperty('opTok_' + token); return null; }
  return v;
}
function _tokenBersihkan_() {
  var props = PropertiesService.getScriptProperties(), semua = props.getProperties(), kini = Date.now();
  Object.keys(semua).forEach(function(k) {
    if (k.indexOf('opTok_') !== 0) return;
    try { if (JSON.parse(semua[k]).exp < kini) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

/** Cek token login operator. Melempar error bila tidak sah. */
function _authOperator_(token) {
  var t = _tokenBaca_(String(token || '').trim());
  if (!t) throw new Error('Sesi login berakhir. Silakan login ulang.');
  var a = _akunCari_(t.u);
  if (!a || !a.aktif) throw new Error('Akun operator tidak aktif. Hubungi admin desa.');
  return a;
}
/** Operator hanya boleh mengisi jamaah kelompoknya sendiri (acara Per Kelompok maupun Terpusat).
 *  Akun dengan kelompok "Semua" bebas. */
function _cekKelompokOperator_(akun, terpusat, daftarKelompok) {
  if (!akun || _akunUser_(akun.kelompok) === 'semua') return;
  var milik = sesiKelKey_(akun.kelompok);
  (daftarKelompok || []).forEach(function(k) {
    if (k && sesiKelKey_(k) !== milik) throw new Error('Akun ini hanya untuk Kelompok ' + akun.kelompok + '. Jamaah kelompok ' + k + ' tidak bisa diisi.');
  });
}

function loginOperator(username, password) {
  var a = _akunCari_(username);
  if (!a || !a.hash || _akunHash_(password, a.salt) !== a.hash) throw new Error('Username atau password salah.');
  if (!a.aktif) throw new Error('Akun ini dinonaktifkan. Hubungi admin desa.');
  _tokenBersihkan_();
  var token = Utilities.getUuid();
  _tokenSimpan_(token, { u: a.username, exp: Date.now() + AKUN_OP_HARI_ * 86400000 });
  try { _akunSheet_(false).getRange(a.baris, 8).setValue(new Date()); } catch (e) {}
  return { token: token, username: a.username, nama: a.nama || a.username, kelompok: a.kelompok };
}
function cekLoginOperator(token) {
  try { var a = _authOperator_(token); return { username: a.username, nama: a.nama || a.username, kelompok: a.kelompok }; }
  catch (e) { return null; }
}
function logoutOperator(token) {
  if (token) PropertiesService.getScriptProperties().deleteProperty('opTok_' + String(token).trim());
  return true;
}
function gantiPasswordOperator(token, lama, baru) {
  var a = _authOperator_(token);
  if (_akunHash_(lama, a.salt) !== a.hash) throw new Error('Password lama salah.');
  if (String(baru || '').length < 6) throw new Error('Password baru minimal 6 karakter.');
  var salt = Utilities.getUuid();
  _akunSheet_(false).getRange(a.baris, 4, 1, 2).setValues([[_akunHash_(baru, salt), salt]]);
  return { ok: true };
}

// ---------- Untuk admin (versi laptop) ----------
function getDaftarAkunOperator() {
  return _akunBaca_().map(function(a) {
    return { username: a.username, nama: a.nama, kelompok: a.kelompok, aktif: a.aktif, loginTerakhir: a.loginTerakhir, adaPassword: !!a.hash };
  });
}
function simpanAkunOperator(o) {
  o = o || {};
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var u = _akunUser_(o.username);
    if (!/^[a-z0-9._]{3,30}$/.test(u)) throw new Error('Username 3–30 huruf/angka (boleh titik atau garis bawah), tanpa spasi.');
    var nama = String(o.nama || '').trim();
    if (!nama) throw new Error('Nama pengurus wajib diisi.');
    var kelompok = String(o.kelompok || '').trim() || 'Semua';
    var sh = _akunSheet_(true), ada = _akunCari_(u);
    var pw = String(o.password || '');
    if (!ada && pw.length < 6) throw new Error('Password minimal 6 karakter.');
    if (pw && pw.length < 6) throw new Error('Password minimal 6 karakter.');
    var aktif = o.aktif === false ? 'Tidak' : 'Ya';
    if (ada) {
      sh.getRange(ada.baris, 2, 1, 2).setValues([[nama, kelompok]]);
      sh.getRange(ada.baris, 6).setValue(aktif);
      if (pw) { var s1 = Utilities.getUuid(); sh.getRange(ada.baris, 4, 1, 2).setValues([[_akunHash_(pw, s1), s1]]); }
      if (aktif === 'Tidak' || pw) _hapusTokenAkun_(u);
      return { ok: true, pesan: 'Akun ' + u + ' diperbarui.' };
    }
    var salt = Utilities.getUuid();
    sh.appendRow([u, nama, kelompok, _akunHash_(pw, salt), salt, aktif, new Date(), '']);
    return { ok: true, pesan: 'Akun ' + u + ' dibuat.' };
  } finally { lock.releaseLock(); }
}
function hapusAkunOperator(username) {
  var a = _akunCari_(username);
  if (!a) throw new Error('Akun tidak ditemukan.');
  _akunSheet_(false).deleteRow(a.baris);
  _hapusTokenAkun_(a.username);
  return { ok: true };
}
function _hapusTokenAkun_(u) {
  var props = PropertiesService.getScriptProperties(), semua = props.getProperties();
  Object.keys(semua).forEach(function(k) {
    if (k.indexOf('opTok_') !== 0) return;
    try { if (JSON.parse(semua[k]).u === u) props.deleteProperty(k); } catch (e) {}
  });
}


// =====================================================================
// TAMBAHAN BARU untuk Code.gs: LOGIN ADMIN HP (Index_HP)
// Tempel di PALING BAWAH Code.gs. Fungsi lama tidak diubah.
// Username & password TIDAK ditulis di Index_HP; disimpan di server (Script Properties)
// dalam bentuk hash (SHA-256 + garam), bukan teks asli. 
// =====================================================================

var HPADM_TTL_HARI = 30;   // sesi login di HP berlaku 30 hari, atau sampai tekan Keluar

// ---- LANGKAH 1 (sekali saja): isi 2 baris di bawah, lalu jalankan fungsi ini dari editor ----
function aturAkunAdminHP() {
  var USERNAME = 'admin';
  var PASSWORD = 'GANTI-PASSWORD-INI';   // setelah dijalankan, kembalikan ke tulisan ini / hapus isinya

  if (PASSWORD === 'GANTI-PASSWORD-INI' || String(PASSWORD).length < 6) {
    throw new Error('Isi PASSWORD dulu (minimal 6 karakter), lalu jalankan lagi.');
  }
  var props = PropertiesService.getScriptProperties();
  var garam = Utilities.getUuid();
  props.setProperties({
    HPADM_USER: String(USERNAME).trim().toLowerCase(),
    HPADM_SALT: garam,
    HPADM_HASH: hpadmHash_(PASSWORD, garam)
  });
  // cabut semua sesi lama (berguna saat ganti password)
  var semua = props.getKeys();
  for (var i = 0; i < semua.length; i++) if (semua[i].indexOf('HPADM_TOKEN_') === 0) props.deleteProperty(semua[i]);
  return 'Akun admin HP tersimpan.';
}

// ---- Dipanggil Index_HP ----
function loginAdminHP(username, password) {
  var cache = CacheService.getScriptCache();
  var gagal = Number(cache.get('HPADM_GAGAL') || 0);
  if (gagal >= 5) throw new Error('Terlalu banyak percobaan salah. Coba lagi 10 menit lagi.');

  var props = PropertiesService.getScriptProperties();
  var u = props.getProperty('HPADM_USER'), g = props.getProperty('HPADM_SALT'), h = props.getProperty('HPADM_HASH');
  if (!u || !g || !h) throw new Error('Akun admin HP belum diatur. Jalankan aturAkunAdminHP() di Code.gs dulu.');

  var cocok = String(username || '').trim().toLowerCase() === u && hpadmHash_(String(password || ''), g) === h;
  if (!cocok) {
    cache.put('HPADM_GAGAL', String(gagal + 1), 600);
    throw new Error('Username atau password salah.');
  }
  cache.remove('HPADM_GAGAL');

  var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props.setProperty('HPADM_TOKEN_' + token, String(Date.now() + HPADM_TTL_HARI * 86400000));
  hpadmBersihkan_();
  return { ok: true, token: token, nama: u };
}

function cekSesiAdminHP(token) {
  if (!token) return false;
  var props = PropertiesService.getScriptProperties();
  var v = props.getProperty('HPADM_TOKEN_' + token);
  if (!v) return false;
  if (Number(v) < Date.now()) { props.deleteProperty('HPADM_TOKEN_' + token); return false; }
  return true;
}

function logoutAdminHP(token) {
  if (token) PropertiesService.getScriptProperties().deleteProperty('HPADM_TOKEN_' + token);
  return true;
}

// ---- Pembantu (tanda _ di belakang = tidak bisa dipanggil dari browser) ----
function hpadmHash_(pass, garam) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, garam + '|' + pass, Utilities.Charset.UTF_8);
  return raw.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
function hpadmBersihkan_() {
  var props = PropertiesService.getScriptProperties(), semua = props.getProperties(), skrg = Date.now();
  Object.keys(semua).forEach(function (k) {
    if (k.indexOf('HPADM_TOKEN_') === 0 && Number(semua[k]) < skrg) props.deleteProperty(k);
  });
}

// =====================================================================
// ID JAMAAH: presensi tersambung ke orang yang sama walau namanya diedit
// - Sheet Jamaah: kolom "ID" (dicari otomatis dari judul kolom). Jamaah baru otomatis diberi ID.
// - Sheet Presensi: kolom M "ID Jamaah" diisi otomatis.
// - Edit nama jamaah -> nama di semua catatan Presensi lama ikut diganti.
// - Alat "Cek Nama Presensi": nama di presensi yang tidak ada di data jamaah bisa disamakan.
// =====================================================================
var KOL_ID_PRESENSI_ = 13;   // M

function _lowNama_(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' '); }

function _kolomIdJamaah_(sheet) {
  var lc = Math.max(sheet.getLastColumn(), 1);
  var head = sheet.getRange(1, 1, 1, lc).getDisplayValues()[0];
  for (var i = 0; i < head.length; i++) {
    var h = String(head[i] || '').trim().toLowerCase();
    if (/^(id|id jamaah|id_jamaah|idjamaah|no\.? ?id|kode( jamaah)?)$/.test(h)) return i + 1;
  }
  var baru = Math.max(lc + 1, 13);
  sheet.getRange(1, baru).setValue('ID Jamaah');
  return baru;
}

/** Peta jamaah: { byId: {id: {nama, kelompok, row}}, byNama: {nama_kecil: id}, kolId } */
function _petaJamaah_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  var out = { byId: {}, byNama: {}, kolId: 0, sheet: sh };
  if (!sh || sh.getLastRow() < 2) return out;
  out.kolId = _kolomIdJamaah_(sh);
  var n = sh.getLastRow() - 1;
  var nama = sh.getRange(2, 1, n, 3).getDisplayValues();
  var ids = sh.getRange(2, out.kolId, n, 1).getDisplayValues();
  for (var i = 0; i < n; i++) {
    var id = String(ids[i][0] || '').trim(), nm = String(nama[i][0] || '').trim();
    if (!nm) continue;
    if (id) out.byId[id] = { nama: nm, kelompok: String(nama[i][2] || '').trim(), row: i + 2 };
    if (id && !out.byNama[_lowNama_(nm)]) out.byNama[_lowNama_(nm)] = id;
  }
  return out;
}

/** Beri ID untuk jamaah yang belum punya, mengikuti pola ID yang sudah ada (mis. JMH-0012 -> JMH-0013). */
function _isiIdJamaahKosong_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  if (!sh || sh.getLastRow() < 2) return 0;
  var kol = _kolomIdJamaah_(sh), n = sh.getLastRow() - 1;
  var nama = sh.getRange(2, 1, n, 1).getDisplayValues(), ids = sh.getRange(2, kol, n, 1).getDisplayValues();
  var prefix = 'JMH-', lebar = 4, maks = 0, pakai = {};
  ids.forEach(function (r) {
    var v = String(r[0] || '').trim(); if (!v) return; pakai[v] = 1;
    var m = v.match(/^(.*?)(\d+)$/);
    if (m && Number(m[2]) >= maks) { maks = Number(m[2]); prefix = m[1]; lebar = m[2].length; }
  });
  // Kalau kolom ID diisi pakai rumus, biarkan (jangan ditimpa)
  var rumus = sh.getRange(2, kol, n, 1).getFormulas();
  if (rumus.some(function (r) { return r[0]; })) return 0;
  var diisi = 0;
  for (var i = 0; i < n; i++) {
    if (String(nama[i][0] || '').trim() && !String(ids[i][0] || '').trim()) {
      var id; do { maks++; id = prefix + ('000000000' + maks).slice(-lebar); } while (pakai[id]);
      pakai[id] = 1; sh.getRange(i + 2, kol).setValue(id); diisi++;
    }
  }
  return diisi;
}

function _sheetPresensiId_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presensi');
  if (!sh) return null;
  if (String(sh.getRange(1, KOL_ID_PRESENSI_).getValue() || '').trim() !== 'ID Jamaah') sh.getRange(1, KOL_ID_PRESENSI_).setValue('ID Jamaah');
  return sh;
}

/**
 * Lengkapi kolom ID Jamaah di Presensi berdasarkan nama, dan rapikan nama yang sudah ber-ID
 * (kalau nama di data jamaah sudah diganti). barisTerakhir: hanya periksa N baris terbawah (0 = semua).
 */
function _lengkapiIdPresensi_(barisTerakhir, peta) {
  var sh = _sheetPresensiId_(); if (!sh || sh.getLastRow() < 2) return { id: 0, nama: 0 };
  peta = peta || _petaJamaah_();
  var akhir = sh.getLastRow(), mulai = barisTerakhir ? Math.max(2, akhir - barisTerakhir + 1) : 2, n = akhir - mulai + 1;
  var nama = sh.getRange(mulai, 5, n, 1).getValues(), ids = sh.getRange(mulai, KOL_ID_PRESENSI_, n, 1).getValues();
  var ubahId = 0, ubahNama = 0;
  for (var i = 0; i < n; i++) {
    var id = String(ids[i][0] || '').trim(), nm = String(nama[i][0] || '').trim();
    if (id && peta.byId[id]) {
      if (nm !== peta.byId[id].nama) { nama[i][0] = peta.byId[id].nama; ubahNama++; }
    } else if (!id && nm && peta.byNama[_lowNama_(nm)]) {
      ids[i][0] = peta.byNama[_lowNama_(nm)]; ubahId++;
    }
  }
  if (ubahId) sh.getRange(mulai, KOL_ID_PRESENSI_, n, 1).setValues(ids);
  if (ubahNama) sh.getRange(mulai, 5, n, 1).setValues(nama);
  return { id: ubahId, nama: ubahNama };
}

/** Ganti nama di semua catatan Presensi milik satu jamaah (dipanggil saat nama diedit). */
function _gantiNamaDiPresensi_(id, namaLama, namaBaru) {
  var sh = _sheetPresensiId_(); if (!sh || sh.getLastRow() < 2) return 0;
  var n = sh.getLastRow() - 1, lama = _lowNama_(namaLama);
  var nama = sh.getRange(2, 5, n, 1).getValues(), ids = sh.getRange(2, KOL_ID_PRESENSI_, n, 1).getValues(), jml = 0;
  for (var i = 0; i < n; i++) {
    var idR = String(ids[i][0] || '').trim();
    if ((id && idR === id) || (!idR && lama && _lowNama_(nama[i][0]) === lama)) {
      if (String(nama[i][0]) !== namaBaru || (id && idR !== id)) { nama[i][0] = namaBaru; if (id) ids[i][0] = id; jml++; }
    }
  }
  if (jml) { sh.getRange(2, 5, n, 1).setValues(nama); sh.getRange(2, KOL_ID_PRESENSI_, n, 1).setValues(ids); }
  return jml;
}

// ---------- Bungkus fungsi lama (isinya tidak diubah) ----------
(function () {
  function bungkusEdit(namaFungsi) {
    var asli = this[namaFungsi]; if (typeof asli !== 'function') return;
    this[namaFungsi] = function (data) {
      // Nama jamaah dirapikan (spasi ganda/di ujung dibuang) agar presensi tidak gagal dicocokkan.
      if (data && typeof data.nama === 'string') data.nama = data.nama.replace(/\s+/g, ' ').trim();
      var lama = null;
      try {
        var r = data && parseInt(data.rowIndex, 10);
        if (r >= 2) {
          var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
          var kol = _kolomIdJamaah_(sh);
          lama = { nama: String(sh.getRange(r, 1).getDisplayValue() || '').trim(), id: String(sh.getRange(r, kol).getDisplayValue() || '').trim() };
        }
      } catch (e) {}
      var hasil = asli.apply(this, arguments);
      try {
        _isiIdJamaahKosong_();
        var baru = String((data && data.nama) || '').trim();
        if (lama && baru && lama.nama && lama.nama !== baru) _gantiNamaDiPresensi_(lama.id, lama.nama, baru);
      } catch (e) { Logger.log('Sinkron nama presensi gagal: ' + e); }
      return hasil;
    };
  }
  var g = this;
  ['saveDataJamaah', 'updateDataJamaah', 'saveDataJamaahOperator'].forEach(function (f) { bungkusEdit.call(g, f); });
  ['simpanStatusJamaahSesi', 'simpanDataPresensiSesi', 'simpanDataPresensi', 'simpanDataPresensiJam', 'simpanPresensiOperatorJamaah'].forEach(function (f) {
    var asli = g[f]; if (typeof asli !== 'function') return;
    g[f] = function () {
      var hasil = asli.apply(this, arguments);
      try { _lengkapiIdPresensi_(400); } catch (e) { Logger.log('Isi ID presensi gagal: ' + e); }
      return hasil;
    };
  });
})();

// ---------- Alat "Cek Nama Presensi" ----------
function _miripNama_(a, b) {
  a = _lowNama_(a).replace(/^(p|bp|bu|ibu|sdr|sdri|ust|h|hj)\.?\s+/, ''); b = _lowNama_(b).replace(/^(p|bp|bu|ibu|sdr|sdri|ust|h|hj)\.?\s+/, '');
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.indexOf(b) === 0 || b.indexOf(a) === 0) return 0.9;
  function bg(s) { var o = {}; s = ' ' + s + ' '; for (var i = 0; i < s.length - 1; i++) { var k = s.substr(i, 2); o[k] = (o[k] || 0) + 1; } return o; }
  var A = bg(a), B = bg(b), sama = 0, ta = 0, tb = 0;
  Object.keys(A).forEach(function (k) { ta += A[k]; if (B[k]) sama += Math.min(A[k], B[k]); });
  Object.keys(B).forEach(function (k) { tb += B[k]; });
  var skor = 2 * sama / (ta + tb);
  var ka = a.split(' '), kb = b.split(' ');
  if (ka.some(function (x) { return x.length > 2 && kb.indexOf(x) !== -1; })) skor += 0.15;
  return Math.min(skor, 0.99);
}

/** Daftar nama di Presensi yang tidak tersambung ke data jamaah, beserta usulan nama yang mirip. */
function getPresensiYatim() {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    _isiIdJamaahKosong_();
    var peta = _petaJamaah_();
    var rapi = _lengkapiIdPresensi_(0, peta);
    var sh = _sheetPresensiId_();
    var hasil = { rapi: rapi, yatim: [], totalJamaah: Object.keys(peta.byId).length };
    if (!sh || sh.getLastRow() < 2) return hasil;
    var n = sh.getLastRow() - 1;
    var v = sh.getRange(2, 1, n, KOL_ID_PRESENSI_).getDisplayValues(), grup = {};
    v.forEach(function (r) {
      var id = String(r[KOL_ID_PRESENSI_ - 1] || '').trim(), nm = String(r[4] || '').trim();
      if (!nm || (id && peta.byId[id])) return;
      var k = _lowNama_(nm);
      if (!grup[k]) grup[k] = { nama: nm, kelompok: {}, jumlah: 0, terakhir: '', acara: {} };
      var g = grup[k]; g.jumlah++;
      if (r[5]) g.kelompok[String(r[5]).trim()] = 1;
      if (r[1]) g.acara[String(r[1]).trim()] = 1;
      var tgl = String(r[3] || ''); if (tgl > g.terakhir) g.terakhir = tgl;
    });
    var semua = Object.keys(peta.byId).map(function (id) { return { id: id, nama: peta.byId[id].nama, kelompok: peta.byId[id].kelompok }; });
    hasil.yatim = Object.keys(grup).map(function (k) {
      var g = grup[k], kel = Object.keys(g.kelompok);
      var saran = semua.map(function (j) { return { id: j.id, nama: j.nama, kelompok: j.kelompok, skor: _miripNama_(g.nama, j.nama) + (kel.indexOf(j.kelompok) !== -1 ? 0.05 : 0) }; })
        .filter(function (s) { return s.skor >= 0.35; }).sort(function (a, b) { return b.skor - a.skor; }).slice(0, 4);
      return { nama: g.nama, kelompok: kel.join(', '), jumlah: g.jumlah, terakhir: g.terakhir, acara: Object.keys(g.acara).slice(0, 4).join(', '), saran: saran };
    }).sort(function (a, b) { return a.kelompok.localeCompare(b.kelompok) || a.nama.localeCompare(b.nama); });
    hasil.semua = semua.sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
    // Jamaah yang punya catatan presensi tapi Gender/Kelompok di data jamaah masih kosong
    var dipakai = {};
    v.forEach(function (r) { var id = String(r[KOL_ID_PRESENSI_ - 1] || '').trim(); if (id && peta.byId[id]) dipakai[id] = (dipakai[id] || 0) + 1; });
    var shJ = peta.sheet, kosong = [];
    if (shJ && shJ.getLastRow() >= 2) {
      Object.keys(dipakai).forEach(function (id) {
        var j = peta.byId[id], g = String(shJ.getRange(j.row, 5).getDisplayValue() || '').trim();
        if (!g || g === '-' || !j.kelompok) kosong.push({ nama: j.nama, kelompok: j.kelompok || '(kosong)', gender: g || '(kosong)', jumlah: dipakai[id] });
      });
    }
    hasil.dataKurang = kosong.sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
    return hasil;
  } finally { lock.releaseLock(); }
}

/** Samakan: semua catatan Presensi bernama namaLama (tanpa ID) dialihkan ke jamaah idTujuan. */
function samakanPresensiYatim(namaLama, idTujuan) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var peta = _petaJamaah_(), tujuan = peta.byId[String(idTujuan || '').trim()];
    if (!tujuan) throw new Error('Jamaah tujuan tidak ditemukan.');
    var sh = _sheetPresensiId_(), n = sh.getLastRow() - 1, lama = _lowNama_(namaLama);
    var nama = sh.getRange(2, 5, n, 1).getValues(), ids = sh.getRange(2, KOL_ID_PRESENSI_, n, 1).getValues(), jml = 0;
    for (var i = 0; i < n; i++) {
      var idR = String(ids[i][0] || '').trim();
      if ((!idR || !peta.byId[idR]) && _lowNama_(nama[i][0]) === lama) { nama[i][0] = tujuan.nama; ids[i][0] = idTujuan; jml++; }
    }
    if (jml) { sh.getRange(2, 5, n, 1).setValues(nama); sh.getRange(2, KOL_ID_PRESENSI_, n, 1).setValues(ids); }
    return jml + ' catatan presensi "' + namaLama + '" dialihkan ke ' + tujuan.nama + '.';
  } finally { lock.releaseLock(); }
}

/**
 * Hapus catatan Presensi yang namanya tidak tersambung ke data jamaah.
 * daftarNama: array nama (atau satu nama). Baris yang dihapus disalin dulu ke sheet "Presensi Terhapus".
 */
function hapusPresensiYatim(daftarNama) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    if (!Array.isArray(daftarNama)) daftarNama = [daftarNama];
    var target = {}; daftarNama.forEach(function (n) { if (_lowNama_(n)) target[_lowNama_(n)] = 1; });
    var peta = _petaJamaah_(), ss = SpreadsheetApp.getActiveSpreadsheet(), sh = _sheetPresensiId_();
    if (!sh || sh.getLastRow() < 2) return 'Tidak ada catatan yang dihapus.';
    var lc = sh.getLastColumn(), n = sh.getLastRow() - 1, v = sh.getRange(2, 1, n, lc).getValues(), baris = [], salinan = [];
    for (var i = 0; i < n; i++) {
      var id = String(v[i][KOL_ID_PRESENSI_ - 1] || '').trim();
      if ((!id || !peta.byId[id]) && target[_lowNama_(v[i][4])]) { baris.push(i + 2); salinan.push(v[i]); }
    }
    if (!baris.length) return 'Tidak ada catatan yang dihapus.';
    var arsip = ss.getSheetByName('Presensi Terhapus');
    if (!arsip) { arsip = ss.insertSheet('Presensi Terhapus'); arsip.appendRow(sh.getRange(1, 1, 1, lc).getValues()[0]); }
    arsip.getRange(arsip.getLastRow() + 1, 1, salinan.length, lc).setValues(salinan);
    // hapus dari bawah, baris berurutan dihapus sekaligus
    for (var k = baris.length - 1; k >= 0;) {
      var akhir = baris[k], awal = akhir;
      while (k - 1 >= 0 && baris[k - 1] === awal - 1) { k--; awal--; }
      sh.deleteRows(awal, akhir - awal + 1); k--;
    }
    return baris.length + ' catatan presensi dihapus (salinannya ada di sheet "Presensi Terhapus").';
  } finally { lock.releaseLock(); }
}

// =====================================================================
// KEPENGURUSAN (beberapa formasi: Pengurus Desa, Ibu-Ibu Desa, ...)
// Sheet "Acuan Kepengurusan": ID | Bagian | Dapukan | Induk | Urutan | Formasi | Jumlah
// Sheet "Susunan Pengurus"  : ID Dapukan | Urutan | Nama | ID Jamaah | Peran | Kelompok | Formasi
// Formasi kosong = "desa" (Pengurus Desa). Nama pengurus mengikuti ID Jamaah.
// =====================================================================
var KP_SHEET_ACUAN_ = 'Acuan Kepengurusan', KP_SHEET_SUSUNAN_ = 'Susunan Pengurus';
var KP_FORMASI_ = [
  { id: 'desa', nama: 'Pengurus Desa', dapukan: 'Pengurus Desa', gender: '', acuan: 'desa' },
  { id: 'ibu', nama: 'Ibu-Ibu Desa', dapukan: 'Pengurus Ibu Ibu Desa', gender: 'P', acuan: 'ibu' },
  { id: 'yayasan', nama: 'Yayasan PAHALA MUAMALAH BERSAMA', dapukan: 'Pengurus Yayasan', gender: '', acuan: 'yayasan' }
];
/** Daftar formasi untuk tombol pilihan: Desa, Ibu-Ibu, Yayasan, lalu Pengurus Kelompok tiap kelompok. */
function _kpDaftarFormasi_() {
  var out = KP_FORMASI_.slice();
  _kpDaftarKelompok_().forEach(function (k) { out.push(_kpFormasi_('kelompok:' + k)); });
  return out;
}
function _kpDaftarKelompok_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Kelompok'), out = [];
  if (sh && sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) { var v = String(r[0] || '').trim(); if (v) out.push(v); });
  return out;
}
/** Formasi tempat acuan (struktur pos) disimpan. Semua kelompok memakai satu acuan "kelompok". */
function _kpAcuanDari_(fid) { fid = _kpFid_(fid); return fid.indexOf('kelompok:') === 0 ? 'kelompok' : fid; }
var KP_BAWAAN_ = {
  desa: [
    ['Empat Serangkai Desa', [['Imam'], ['Wakil Imam'], ['Penerobos'], ['Mubalegh'], ['Agniyak'], ['KU', ['KU Utama', 'Penulis KU', 'Pembantu KU']]]],
    ['Tim Tujuh', [['Tim Bacaan dan Sholat'], ['Tim Basyiron wa Nadziron, Kematian, Faroidh', ['Tim Basyiron wa Nadziron', 'Tim Kematian', 'Tim Faroidh']],
      ['Tim Jodoh dan Penyelesaian'], ['Tim Pernikahan dan Keluarga Bahagia (PNKB)'], ['Tim Agniyak, Haji dan Umroh', ['Tim Agniyak', 'Tim Haji dan Umroh']],
      ['Tim Duafak'], ['Tim Pembangunan dan Penghimpun Benda Sabilillah']]],
    ['Koordinator', [['PJ PPG', ['Ko. PJ PPG', 'Ketua Muda Mudi', 'Tim BK', 'Penggalangan Dana', 'Sarana dan Prasarana']],
      ['Ko. ASAD dan Persinas'], ['Ko. Forsgi'], ['Ko. Senkom'], ['Ko. Tahfidz'], ['Ko. Waskat'], ['Ko. LDII']]]
  ],
  yayasan: [
    ['Pengurus Yayasan', [['Pembina'], ['Ketua'], ['Wakil Ketua'], ['Sekretaris'], ['Wakil Sekretaris'], ['Bendahara'], ['Wakil Bendahara']]]
  ],
  ibu: [
    ['Pengurus Utama', [['Pembina'], ['Penanggung Jawab'], ['Sekretaris'], ['Bendahara', null, 2], ['Penerobos', null, 4]]],
    ['Tim-Tim', [['Tim Keilmuan'], ['Tim Keputrian'], ['Tim Kematian']]],
    ['Istri Imam Kelompok', [['Candi Badut'], ['Dinoyo'], ['Gasek'], ['Landungsari']]]
  ]
};
function _kpFormasi_(id) {
  id = String(id || 'desa');
  if (id.indexOf('kelompok:') === 0) { var k = id.slice(9); return { id: id, nama: 'Kelompok ' + k, dapukan: 'Pengurus Kelompok', gender: '', acuan: 'kelompok', kelompok: k }; }
  for (var i = 0; i < KP_FORMASI_.length; i++) if (KP_FORMASI_[i].id === id) return KP_FORMASI_[i];
  return KP_FORMASI_[0];
}
function _kpFid_(v) { return String(v || '').trim() || 'desa'; }

function _kpSheetAcuan_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(KP_SHEET_ACUAN_);
  if (!sh) { sh = ss.insertSheet(KP_SHEET_ACUAN_); sh.setFrozenRows(1); }
  sh.getRange(1, 1, 1, 7).setValues([['ID', 'Bagian', 'Dapukan', 'Induk', 'Urutan', 'Formasi', 'Jumlah']]).setFontWeight('bold');
  return sh;
}
function _kpSheetSusunan_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(KP_SHEET_SUSUNAN_);
  if (!sh) { sh = ss.insertSheet(KP_SHEET_SUSUNAN_); sh.setFrozenRows(1); }
  sh.getRange(1, 1, 1, 7).setValues([['ID Dapukan', 'Urutan', 'Nama', 'ID Jamaah', 'Peran', 'Kelompok', 'Formasi']]).setFontWeight('bold');
  return sh;
}
function _kpBacaSemuaAcuan_() {
  var sh = _kpSheetAcuan_(); if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues()
    .filter(function (r) { return String(r[0]).trim() && String(r[2]).trim(); })
    .map(function (r) { return { id: String(r[0]).trim(), bagian: String(r[1]).trim() || 'Lainnya', jabatan: String(r[2]).trim(), induk: String(r[3]).trim(), urutan: Number(r[4]) || 0, formasi: _kpFid_(r[5]), jumlah: Number(r[6]) || 0 }; })
    .sort(function (a, b) { return a.urutan - b.urutan; });
}
function _kpTulisAcuan_(semua) {
  var sh = _kpSheetAcuan_();
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
  if (semua.length) sh.getRange(2, 1, semua.length, 7).setValues(semua.map(function (x, i) { return [x.id, x.bagian, x.jabatan, x.induk || '', i + 1, x.formasi, x.jumlah || '']; }));
}
function _kpMaksId_(list) { var m = 0; list.forEach(function (x) { if (/^baru/.test(String(x.id || ''))) return; var a = String(x.id || '').match(/(\d+)$/); if (a) m = Math.max(m, Number(a[1])); }); return m; }
function _kpBawaanList_(fid) {
  var out = [], n = 0;
  var sumber = fid === 'kelompok' ? (KP_BAWAAN_.desa || []).map(function (bg) { return [bg[0].replace(/ Desa$/, ' Kelompok'), bg[1]]; }) : (KP_BAWAAN_[fid] || []);
  sumber.forEach(function (bg) {
    bg[1].forEach(function (j) {
      var id = 'baru' + (++n); out.push({ id: id, bagian: bg[0], jabatan: j[0], induk: '', jumlah: j[2] || 0 });
      (j[1] || []).forEach(function (s) { out.push({ id: 'baru' + (++n), bagian: bg[0], jabatan: s, induk: id, jumlah: 0 }); });
    });
  });
  return out;
}
function _kpBacaAcuan_(fid) {
  var semua = _kpBacaSemuaAcuan_(), mine = semua.filter(function (x) { return x.formasi === fid; });
  var props = PropertiesService.getScriptProperties();
  if (!mine.length && fid === 'kelompok' && !props.getProperty('KP_AWAL_kelompok')) {
    // Acuan kelompok pertama kali = salinan acuan Desa yang sekarang (bagian "... Desa" menjadi "... Kelompok")
    props.setProperty('KP_AWAL_kelompok', '1');
    var desa = _kpBacaAcuan_('desa'), ganti = {}, n = 0;
    var salin = desa.map(function (x) { var id = 'baru' + (++n); ganti[x.id] = id; return { id: id, bagian: x.bagian.replace(/ Desa$/, ' Kelompok'), jabatan: x.jabatan, induk: x.induk, jumlah: x.jumlah }; });
    salin.forEach(function (x) { x.induk = x.induk ? (ganti[x.induk] || '') : ''; });
    _kpGantiAcuanFormasi_('kelompok', salin.length ? salin : _kpBawaanList_('kelompok'));
    return _kpBacaSemuaAcuan_().filter(function (x) { return x.formasi === fid; });
  }
  if (!mine.length && KP_BAWAAN_[fid] && !props.getProperty('KP_AWAL_' + fid)) {
    props.setProperty('KP_AWAL_' + fid, '1');
    _kpGantiAcuanFormasi_(fid, _kpBawaanList_(fid));
    mine = _kpBacaSemuaAcuan_().filter(function (x) { return x.formasi === fid; });
  }
  if (fid === 'desa' && mine.length && !props.getProperty('KP_KOREKSI_2611')) {
    props.setProperty('KP_KOREKSI_2611', '1');
    if (_kpKoreksiDesa_(mine)) mine = _kpBacaSemuaAcuan_().filter(function (x) { return x.formasi === fid; });
  }
  return mine;
}
/** Ganti seluruh acuan satu formasi; formasi lain tidak disentuh. Mengembalikan peta id lama->baru. */
function _kpGantiAcuanFormasi_(fid, list) {
  var semua = _kpBacaSemuaAcuan_(), lain = semua.filter(function (x) { return x.formasi !== fid; });
  var maks = _kpMaksId_(semua.concat(list)), petaBaru = {};
  list.forEach(function (x) { if (!x.id || /^baru/.test(x.id)) { var lama = x.id; maks++; x.id = 'JB-' + ('00' + maks).slice(-3); if (lama) petaBaru[lama] = x.id; } });
  var ada = {}; list.forEach(function (x) { ada[x.id] = 1; });
  list.forEach(function (x) { if (petaBaru[x.induk]) x.induk = petaBaru[x.induk]; if (!ada[x.induk]) x.induk = ''; x.formasi = fid; x.bagian = String(x.bagian || '').trim() || 'Lainnya'; x.jabatan = String(x.jabatan).trim(); x.jumlah = Math.max(0, parseInt(x.jumlah, 10) || 0); });
  // urutan: formasi lain tetap di tempatnya, formasi ini menyusul
  _kpTulisAcuan_(lain.concat(list));
  return ada;
}

/** Koreksi Nov 2026: Ketua Muda Mudi pindah ke bawah PJ PPG, tambah Ko. LDII. */
function _kpKoreksiDesa_(list) {
  function cari(nm) { nm = nm.toLowerCase(); return list.filter(function (x) { return x.jabatan.toLowerCase() === nm; })[0]; }
  var ubah = false, km = cari('Ketua Muda Mudi'), ppg = cari('PJ PPG');
  if (km && ppg && km.induk !== ppg.id) {
    list = list.filter(function (x) { return x !== km; });
    km.induk = ppg.id; km.bagian = ppg.bagian;
    var pos = list.indexOf(ppg), anak = list.filter(function (x) { return x.induk === ppg.id; }), kp = cari('Ko. PJ PPG');
    var setelah = kp && kp.induk === ppg.id ? list.indexOf(kp) : (anak.length ? list.indexOf(anak[anak.length - 1]) : pos);
    list.splice(setelah + 1, 0, km); ubah = true;
  }
  if (!cari('Ko. LDII')) {
    var bag = (cari('Ko. Waskat') || cari('Ko. Senkom') || {}).bagian || 'Koordinator';
    list.push({ id: 'baru1', bagian: bag, jabatan: 'Ko. LDII', induk: '', jumlah: 0 }); ubah = true;
  }
  if (ubah) _kpGantiAcuanFormasi_('desa', list.map(function (x) { return { id: x.id, bagian: x.bagian, jabatan: x.jabatan, induk: x.induk, jumlah: x.jumlah }; }));
  return ubah;
}

/** Semua data untuk satu formasi kepengurusan. */
function getKepengurusan(formasi) {
  var F = _kpFormasi_(formasi), acuan = _kpBacaAcuan_(F.acuan), peta = _petaJamaah_(), props = PropertiesService.getScriptProperties();
  var idAcuan = {}; acuan.forEach(function (x) { idAcuan[x.id] = 1; });
  var shS = _kpSheetSusunan_(), susunan = [];
  if (shS.getLastRow() >= 2) {
    susunan = shS.getRange(2, 1, shS.getLastRow() - 1, 7).getDisplayValues()
      .filter(function (r) { return String(r[0]).trim() && String(r[2]).trim() && _kpFid_(r[6]) === F.id && idAcuan[String(r[0]).trim()]; })
      .map(function (r) {
        var id = String(r[3]).trim(), j = id && peta.byId[id];
        return { jabatan: String(r[0]).trim(), urutan: Number(r[1]) || 0, nama: j ? j.nama : String(r[2]).trim(), idJamaah: id, peran: String(r[4]).trim(), kelompok: j ? j.kelompok : String(r[5]).trim() };
      }).sort(function (a, b) { return a.urutan - b.urutan; });
  }
  var kandidat = [], sh = peta.sheet;
  if (sh && sh.getLastRow() >= 2) {
    var n = sh.getLastRow() - 1, v = sh.getRange(2, 1, n, 10).getDisplayValues(), ids = sh.getRange(2, peta.kolId, n, 1).getDisplayValues();
    for (var i = 0; i < n; i++) {
      var nm = String(v[i][0] || '').trim(); if (!nm) continue;
      kandidat.push({ id: String(ids[i][0] || '').trim(), nama: nm, panggilan: String(v[i][1] || '').trim(), kelompok: String(v[i][2] || '').trim(), gender: String(v[i][4] || '').trim(),
        status: String(v[i][6] || '').trim(), dapukan: String(v[i][9] || '').trim() });
    }
    kandidat.sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
  }
  var kunciP = F.id === 'desa' ? 'KP_PERIODE' : 'KP_PERIODE_' + F.id, kunciD = F.id === 'desa' ? 'KP_DIPERBARUI' : 'KP_DIPERBARUI_' + F.id;
  return { formasi: F, daftarFormasi: _kpDaftarFormasi_(), acuan: acuan, susunan: susunan, kandidat: kandidat,
    periode: props.getProperty(kunciP) || '', diperbarui: props.getProperty(kunciD) || '' };
}

function _kpBersihkanSusunan_(fid) {   // fid = formasi acuan
  var acuan = _kpBacaSemuaAcuan_().filter(function (x) { return x.formasi === fid; }), ada = {}, induk = {};
  acuan.forEach(function (x) { ada[x.id] = 1; if (x.induk) induk[x.induk] = 1; });
  var shS = _kpSheetSusunan_(); if (shS.getLastRow() < 2) return;
  var s = shS.getRange(2, 1, shS.getLastRow() - 1, 7).getValues();
  var sisa = s.filter(function (r) { if (_kpAcuanDari_(r[6]) !== fid) return true; var id = String(r[0]).trim(); return ada[id] && !induk[id]; });
  if (sisa.length !== s.length) { shS.getRange(2, 1, s.length, 7).clearContent(); if (sisa.length) shS.getRange(2, 1, sisa.length, 7).setValues(sisa); }
}

/** Simpan struktur dapukan satu formasi. list: [{id, bagian, jabatan, induk, jumlah}] berurutan. */
function simpanAcuanKepengurusan(list, formasi) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var F = _kpFormasi_(formasi);
    list = (list || []).filter(function (x) { return x && String(x.jabatan || '').trim(); });
    PropertiesService.getScriptProperties().setProperty('KP_AWAL_' + F.acuan, '1');
    _kpGantiAcuanFormasi_(F.acuan, list);
    _kpBersihkanSusunan_(F.acuan);
    return getKepengurusan(F.id);
  } finally { lock.releaseLock(); }
}

function kembalikanAcuanKepengurusanBawaan(formasi) {
  var F = _kpFormasi_(formasi), b = _kpBawaanList_(F.acuan), lama = _kpBacaAcuan_(F.acuan), cari = {};
  lama.forEach(function (x) { cari[x.bagian + '|' + x.jabatan] = x.id; });
  var ganti = {};
  b.forEach(function (x) { var l = cari[x.bagian + '|' + x.jabatan]; if (l) ganti[x.id] = l; });
  b.forEach(function (x) { if (x.induk && ganti[x.induk]) x.induk = ganti[x.induk]; if (ganti[x.id]) x.id = ganti[x.id]; });
  return simpanAcuanKepengurusan(b, F.id);
}

function _kpPunyaDapukan_(dp, nama) {
  var t = String(nama || '').trim().toLowerCase();
  return String(dp || '').split(',').some(function (x) { return x.trim().toLowerCase() === t; });
}

/** Simpan susunan satu formasi. data: {formasi, periode, items:[{jabatan, nama, idJamaah, peran, kelompok}], tambahDapukan} */
function simpanSusunanKepengurusan(data) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    data = data || {};
    var F = _kpFormasi_(data.formasi);
    var items = (data.items || []).filter(function (x) { return x && x.jabatan && String(x.nama || '').trim(); });
    var sh = _kpSheetSusunan_(), lain = [];
    if (sh.getLastRow() >= 2) lain = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().filter(function (r) { return String(r[0]).trim() && _kpFid_(r[6]) !== F.id; });
    var baru = items.map(function (x, i) { return [x.jabatan, i + 1, String(x.nama).trim(), String(x.idJamaah || '').trim(), String(x.peran || '').trim(), String(x.kelompok || '').trim(), F.id]; });
    var semua = lain.concat(baru);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
    if (semua.length) sh.getRange(2, 1, semua.length, 7).setValues(semua);
    var props = PropertiesService.getScriptProperties();
    props.setProperty(F.id === 'desa' ? 'KP_PERIODE' : 'KP_PERIODE_' + F.id, String(data.periode || '').trim());
    props.setProperty(F.id === 'desa' ? 'KP_DIPERBARUI' : 'KP_DIPERBARUI_' + F.id, Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd'));
    var ditambah = 0;
    if (false && data.tambahDapukan && F.dapukan) {   // diganti dapukan otomatis (lihat ATURAN ACARA WAJIB)
      var peta = _petaJamaah_(), shJ = peta.sheet, sudah = {};
      items.forEach(function (x) {
        var j = x.idJamaah && peta.byId[x.idJamaah]; if (!j || sudah[j.row]) return; sudah[j.row] = 1;
        var cel = shJ.getRange(j.row, 10), dp = String(cel.getDisplayValue() || '').trim();
        if (!_kpPunyaDapukan_(dp, F.dapukan)) { cel.setValue(dp ? dp + ', ' + F.dapukan : F.dapukan); ditambah++; }
      });
      if (ditambah) {
        var shK = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Klasifikasi');
        if (shK) {
          var ada = shK.getLastRow() >= 1 && shK.getRange(1, 1, shK.getLastRow(), 1).getDisplayValues().some(function (r) { return String(r[0]).trim().toLowerCase() === F.dapukan.toLowerCase(); });
          if (!ada) shK.appendRow([F.dapukan]);
        }
      }
    }
    var hasil = getKepengurusan(F.id); hasil.ditambah = ditambah;
    return hasil;
  } finally { lock.releaseLock(); }
}

// =====================================================================
// SESI OTOMATIS HARIAN DARI JADWAL
// Setiap hari sekitar pukul 00.01, acara TERPUSAT yang ada di jadwal hari itu
// otomatis dibukakan sesinya (sama seperti tombol "Buka sesi & link operator").
// Sesi yang sudah ada tidak digandakan. Acara Per Kelompok dilewati karena
// operatornya membuat sesi sendiri, kecuali kolom "Sesi Otomatis" di JenisAcara berisi Ya. Dinyalakan/dimatikan dari tab Jadwal (HP).
// =====================================================================
function _bukaSesiJadwalRentang_(dari, sampai) {
  var hasil = { dibuka: [], sudahAda: [], dilewati: [] };
  var linkLama = _linkBaca_(), jenisMap = _jenisMap_(), otomatisKel = _otomatisPerKelompokMap_();
  getJadwalList().forEach(function (j) {
    var tgl = String(j.tanggal || '').slice(0, 10);
    if (!tgl || tgl < dari || tgl > sampai) return;
    var label = j.namaAcara + ' · ' + tgl + (j.waktu ? ' · ' + j.waktu : '');
    var jenis = jenisMap[sesiTeks_(j.namaAcara).toLowerCase()];
    // Acara khusus yang jenisnya belum diatur dianggap Terpusat (satu tempat, satu waktu).
    if (!jenis && /^KHUSUS-/.test(String(j.idAcara || ''))) jenis = SESI_TERPUSAT;
    if (jenis !== SESI_TERPUSAT && !otomatisKel[sesiTeks_(j.namaAcara).toLowerCase()]) { hasil.dilewati.push(label + ' (Per Kelompok)'); return; }
    var jam = sesiTeks_(normalisasiJamPresensi_(j.waktu));
    if (!jam) { hasil.dilewati.push(label + ' (waktu kosong)'); return; }
    if (!sesiTeks_(j.tempat)) { hasil.dilewati.push(label + ' (tempat kosong)'); return; }
    var ada = linkLama.some(function (l) {
      return l.aktif && l.acara.toLowerCase() === sesiTeks_(j.namaAcara).toLowerCase() && l.tanggal === tgl && sesiJamKey_(l.jam) === jam.toLowerCase();
    });
    if (ada) { hasil.sudahAda.push(label); return; }
    try { buatLinkSesi(j.namaAcara, tgl, jam, j.tempat, j.hari); hasil.dibuka.push(label); }
    catch (e) { hasil.dilewati.push(label + ' (' + (e && e.message || e) + ')'); }
  });
  return hasil;
}

/** Dijalankan pemicu waktu setiap hari (sekitar 00.01). */
function sesiOtomatisHarian() {
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var hariIni = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var h;
  try { h = _bukaSesiJadwalRentang_(hariIni, hariIni); }
  catch (e) { h = { dibuka: [], sudahAda: [], dilewati: ['Gagal: ' + (e && e.message || e)] }; }
  h.waktu = Utilities.formatDate(new Date(), tz, 'd MMM yyyy HH:mm');
  PropertiesService.getScriptProperties().setProperty('SESI_OTOMATIS_TERAKHIR', JSON.stringify(h));
  return h;
}

function _pemicuSesiOtomatis_() {
  return ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'sesiOtomatisHarian'; });
}
function getStatusSesiOtomatis() {
  var t = null; try { t = JSON.parse(PropertiesService.getScriptProperties().getProperty('SESI_OTOMATIS_TERAKHIR') || 'null'); } catch (e) {}
  return { aktif: _pemicuSesiOtomatis_().length > 0, terakhir: t };
}
/** aktif = true: pasang pemicu harian 00.01 dan langsung jalankan untuk hari ini. false: copot. */
function aturSesiOtomatis(aktif) {
  _pemicuSesiOtomatis_().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  if (aktif) {
    ScriptApp.newTrigger('sesiOtomatisHarian').timeBased().everyDays(1).atHour(0).nearMinute(1)
      .inTimezone(Session.getScriptTimeZone() || 'Asia/Jakarta').create();
    sesiOtomatisHarian();
  }
  return getStatusSesiOtomatis();
}

// =====================================================================
// DAPUKAN OTOMATIS & ATURAN ACARA WAJIB
// Dapukan jamaah = (a) otomatis dari Kepengurusan + (b) dapukan non-struktur
// yang dicentang manual (daftar di Master "Klasifikasi") + (c) Rokyah (semua).
// Acara Wajib jamaah = gabungan semua aturan di sheet "AturanAcara" yang cocok.
// Perubahan ke data jamaah hanya lewat Pratinjau -> Terapkan (ada cadangan).
// =====================================================================
var DAPUKAN_NONSTRUKTUR_ = ['Mubalegh Mubaleghot', 'MT', 'Anggota Senkom', 'Guru ASAD', 'Pendidik', 'Pengusaha', 'Donatur Desa'];
var ATURAN_BAWAAN_ = [
  ['', 'Ibu Ibu', '', '', 'Ibu Ibu Sedesa, Ibu Ibu Sedaerah, Keputrian Daerah, Ibu Ibu Kelompok'],
  ['', 'Muda Mudi, Remaja, Pra Remaja', '', '', 'Muda Mudi Kelompok, Muda Mudi Desa, Muda Mudi Daerah'],
  ['', 'Muda Mudi, Remaja', 'Perempuan', '', 'Keputrian Daerah'],
  ['Rokyah', '', '', 'Baby, Paud, Cabe Rawit', "Daerahan Daerah, Sambung Desa, Asrama Al-Qur'an, Materi Organisasi, Turba Desa, Turba Daerah, Sambung Kelompok"],
  ['', 'Paud, Cabe Rawit', '', '', 'Cabe Rawit Kelompok'],
  ['Pengurus Desa, Pengurus Kelompok', '', '', '', 'Pengurus Total Desa, Pengurus Total Daerah'],
  ['Pengurus Desa, Empat Serangkai Kelompok', '', '', '', 'Musyawarah Pleno Desa'],
  ['Empat Serangkai Desa', '', '', '', 'Teks Daerah'],
  ['Donatur Desa', '', '', '', 'Donatur Desa'],
  ['Imam Desa, Imam Kelompok', '', '', '', 'Agniyak Daerah'],
  ['Pengurus Ibu Ibu Desa, Imam Desa, Wakil Imam Desa', '', '', '', 'Musyawarah Ibu Ibu Desa'],
  ['Imam Desa, Wakil Imam Desa, Imam Kelompok, Wakil Imam Kelompok, KU Desa, KU Kelompok, Penerobos Desa', '', '', '', 'Musyawarah KU Sedesa']
];
function _paKolomJamaah_(sh) {
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0], kDap = 10, kAc = 11;
  for (var h = 0; h < head.length; h++) {
    var t = String(head[h] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (t.indexOf('klasifikasi') !== -1 || t.indexOf('dapukan') !== -1) { kDap = h + 1; break; }
  }
  return { dap: kDap, acara: kAc };
}
function _paNorm_(s) { return String(s || '').toLowerCase().replace(/[-_/]+/g, ' ').replace(/\bse(desa|daerah)\b/g, '$1').replace(/\s+/g, ' ').trim(); }
function _paPecah_(s) { return String(s || '').split(/[,;\n]+/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean); }

function _aturanSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('AturanAcara');
  if (!sh) {
    sh = ss.insertSheet('AturanAcara');
    sh.getRange(1, 1, 1, 6).setValues([['No', 'Siapa: Dapukan (salah satu)', 'Siapa: Kategori (salah satu)', 'Gender (kosong = semua)', 'Kecuali Kategori', 'Acara Wajib']]).setFontWeight('bold');
    sh.getRange(2, 1, ATURAN_BAWAAN_.length, 6).setValues(ATURAN_BAWAAN_.map(function (r, i) { return [i + 1].concat(r); }));
    sh.setFrozenRows(1); sh.setColumnWidths(2, 5, 260);
  }
  return sh;
}
/** Daftar aturan: [{no, dapukan:[], kategori:[], gender, kecuali:[], acara:[]}] */
function getAturanAcara() {
  var sh = _aturanSheet_(); if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues().map(function (r) {
    return { no: r[0], dapukan: _paPecah_(r[1]), kategori: _paPecah_(r[2]), gender: String(r[3] || '').trim(), kecuali: _paPecah_(r[4]), acara: _paPecah_(r[5]) };
  }).filter(function (a) { return a.acara.length && (a.dapukan.length || a.kategori.length); });
}
/** Simpan seluruh aturan dari aplikasi. list: [{dapukan:[], kategori:[], gender, kecuali:[], acara:[]}] */
function simpanAturanAcara(list) {
  var sh = _aturanSheet_();
  var rows = (list || []).map(function (a) {
    function j(x) { return (x || []).map(function (v) { return String(v).trim(); }).filter(Boolean).join(', '); }
    return [j(a.dapukan), j(a.kategori), String(a.gender || '').trim(), j(a.kecuali), j(a.acara)];
  }).filter(function (r) { return r[4] && (r[0] || r[1]); }).map(function (r, i) { return [i + 1].concat(r); });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 6).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 6).setValues(rows);
  return getAturanAcara();
}

/** Peserta tiap acara (untuk baris "Peserta" di pengumuman), diturunkan dari aturan. */
function getPesertaAcara() {
  var out = {};
  getAturanAcara().forEach(function (a) {
    var desk = a.dapukan.map(function (d) { return d + (a.kecuali.length ? ' (kecuali ' + a.kecuali.join(', ') + ')' : ''); })
      .concat(a.kategori.map(function (k) { return k + (a.gender ? ' ' + a.gender : ''); }));
    a.acara.forEach(function (ac) {
      var k = _paNorm_(ac); if (!out[k]) out[k] = { acara: ac, dapukan: [], kategori: [] };
      desk.forEach(function (d) { if (out[k].dapukan.indexOf(d) === -1) out[k].dapukan.push(d); });
    });
  });
  return out;
}

/** Peta dapukan otomatis dari Kepengurusan: { 'id:JMH-0001' | 'n:nama' : [dapukan...] } */
function _dapukanStruktur_() {
  var acuan = _kpBacaSemuaAcuan_(), byId = {}; acuan.forEach(function (x) { byId[x.id] = x; });
  var sh = _kpSheetSusunan_(), out = {};
  if (sh.getLastRow() < 2) return out;
  var kelompokSet = {}; _kpDaftarKelompok_().forEach(function (k) { kelompokSet[_paNorm_(k)] = 1; });
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues().forEach(function (r) {
    var jab = byId[String(r[0]).trim()], nama = String(r[2] || '').trim(); if (!jab || !nama) return;
    var fid = _kpFid_(r[6]), F = _kpFormasi_(fid), aF = _kpAcuanDari_(fid);
    if (jab.formasi !== aF) return;
    var akhir = { desa: ' Desa', kelompok: ' Kelompok', ibu: ' Ibu Ibu Desa', yayasan: ' Yayasan' }[aF] || '';
    var d = [F.dapukan];
    function bersih(x) { return String(x || '').replace(/\s*,\s*/g, ' & ').trim(); }   // koma dipakai pemisah dapukan
    if (aF === 'desa' || aF === 'kelompok') d.push(bersih(/\b(desa|kelompok)\b/i.test(jab.bagian) ? jab.bagian : jab.bagian + akhir));
    function pos(j) {
      if (aF === 'ibu' && kelompokSet[_paNorm_(j.jabatan)]) { d.push(bersih(j.bagian)); return; }   // Istri Imam Kelompok <nama kelompok>
      d.push(bersih(j.jabatan) + akhir);
    }
    pos(jab); if (jab.induk && byId[jab.induk]) pos(byId[jab.induk]);
    var kunci = String(r[3] || '').trim() ? 'id:' + String(r[3]).trim() : 'n:' + _lowNama_(nama);
    out[kunci] = (out[kunci] || []).concat(d);
  });
  return out;
}

/** Hitung dapukan & acara wajib baru untuk semua jamaah (atau satu baris). Tidak menulis apa pun. */
function _hitungSinkron_(hanyaBaris) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Jamaah');
  if (!sh || sh.getLastRow() < 2) throw new Error('Sheet Jamaah kosong.');
  var M = getAllMasterData(), manualSet = {}, manualNama = {};
  (M.klasifikasi || []).forEach(function (x) { manualSet[_paNorm_(x)] = 1; manualNama[_paNorm_(x)] = x; });
  var acaraMaster = M.acaraWajib || [], acaraNorm = acaraMaster.map(_paNorm_), tidakDikenal = {};
  function kanonAcara(a) {
    var n = _paNorm_(a), i = acaraNorm.indexOf(n);
    if (i === -1) { var c = acaraNorm.filter(function (m) { return m && (n.indexOf(m + ' ') === 0 || m.indexOf(n + ' ') === 0); }); if (c.length === 1) i = acaraNorm.indexOf(c[0]); }
    if (i === -1) { tidakDikenal[a] = 1; return a; }
    return acaraMaster[i];
  }
  var aturan = getAturanAcara().map(function (a) {
    function set(arr) { var o = {}; arr.forEach(function (x) { o[_paNorm_(x)] = 1; }); return o; }
    return { d: set(a.dapukan), k: set(a.kategori), adaD: a.dapukan.length, adaK: a.kategori.length, g: _paNorm_(a.gender).charAt(0), x: set(a.kecuali), acara: a.acara.map(kanonAcara) };
  });
  var struktur = _dapukanStruktur_(), K = _paKolomJamaah_(sh), kolId = _kolomIdJamaah_(sh), n = sh.getLastRow() - 1;
  var v = sh.getRange(2, 1, n, 5).getDisplayValues(), dap = sh.getRange(2, K.dap, n, 1).getDisplayValues(), acr = sh.getRange(2, K.acara, n, 1).getDisplayValues(), ids = sh.getRange(2, kolId, n, 1).getDisplayValues();
  var hasil = [];
  for (var i = 0; i < n; i++) {
    if (hanyaBaris && (typeof hanyaBaris === 'object' ? !hanyaBaris[i + 2] : i + 2 !== hanyaBaris)) continue;
    var nama = String(v[i][0] || '').trim(); if (!nama) continue;
    var lamaD = _paPecah_(dap[i][0]), lamaA = _paPecah_(acr[i][0]);
    // (b) manual non-struktur yang masih ada di Master
    var baruD = [], sudah = {};
    function tambah(x) { var k = _paNorm_(x); if (k && !sudah[k]) { sudah[k] = 1; baruD.push(x); } }
    lamaD.forEach(function (x) { var k = _paNorm_(x); if (manualSet[k]) tambah(manualNama[k]); });
    if (sudah[_paNorm_('MT')]) tambah('Mubalegh Mubaleghot');           // MT juga Mubalegh Mubaleghot
    // (a) otomatis dari kepengurusan
    var id = String(ids[i][0] || '').trim();
    (struktur['id:' + id] || []).concat(struktur['n:' + _lowNama_(nama)] || []).forEach(tambah);
    tambah('Rokyah');                                                    // (c) semua jamaah
    // acara wajib dari aturan
    var kat = {}; _paPecah_(v[i][3]).forEach(function (x) { kat[_paNorm_(x)] = 1; });
    var g = _paNorm_(v[i][4]).charAt(0), dS = {}; baruD.forEach(function (x) { dS[_paNorm_(x)] = 1; });
    var baruA = [], sA = {};
    aturan.forEach(function (a) {
      var cocok = (a.adaD && Object.keys(a.d).some(function (k) { return dS[k]; })) || (a.adaK && Object.keys(a.k).some(function (k) { return kat[k]; }));
      if (!cocok) return;
      if (a.g && a.g !== g) return;
      if (Object.keys(a.x).some(function (k) { return kat[k]; })) return;
      a.acara.forEach(function (x) { var k = _paNorm_(x); if (!sA[k]) { sA[k] = 1; baruA.push(x); } });
    });
    baruA.sort(function (p, q) { var a = acaraNorm.indexOf(_paNorm_(p)), b = acaraNorm.indexOf(_paNorm_(q)); return (a < 0 ? 999 : a) - (b < 0 ? 999 : b); });
    hasil.push({ baris: i + 2, nama: nama, kelompok: v[i][2], lamaD: lamaD, baruD: baruD, lamaA: lamaA, baruA: baruA });
  }
  return { rows: hasil, kolDap: K.dap, kolAcara: K.acara, tidakDikenal: Object.keys(tidakDikenal) };
}

function _beda_(lama, baru) {
  var L = {}, B = {}; lama.forEach(function (x) { L[_paNorm_(x)] = x; }); baru.forEach(function (x) { B[_paNorm_(x)] = x; });
  return { tambah: Object.keys(B).filter(function (k) { return !L[k]; }).map(function (k) { return B[k]; }), buang: Object.keys(L).filter(function (k) { return !B[k]; }).map(function (k) { return L[k]; }) };
}

/** Pratinjau sinkron total. */
function pratinjauSinkronDapukan() {
  var H = _hitungSinkron_(), ring = { berubah: 0, dapukanBuang: {}, dapukanTambah: {}, acaraBuang: {}, acaraTambah: {}, contoh: [], total: H.rows.length, tidakDikenal: H.tidakDikenal };
  H.rows.forEach(function (r) {
    var dD = _beda_(r.lamaD, r.baruD), dA = _beda_(r.lamaA, r.baruA);
    if (!dD.tambah.length && !dD.buang.length && !dA.tambah.length && !dA.buang.length) return;
    ring.berubah++;
    dD.buang.forEach(function (x) { ring.dapukanBuang[x] = (ring.dapukanBuang[x] || 0) + 1; });
    dD.tambah.forEach(function (x) { ring.dapukanTambah[x] = (ring.dapukanTambah[x] || 0) + 1; });
    dA.buang.forEach(function (x) { ring.acaraBuang[x] = (ring.acaraBuang[x] || 0) + 1; });
    dA.tambah.forEach(function (x) { ring.acaraTambah[x] = (ring.acaraTambah[x] || 0) + 1; });
    if (ring.contoh.length < 300) ring.contoh.push({ nama: r.nama, kelompok: r.kelompok, dTambah: dD.tambah, dBuang: dD.buang, aTambah: dA.tambah, aBuang: dA.buang });
  });
  ring.masterDapukan = getAllMasterData().klasifikasi || [];
  return ring;
}

/** Terapkan sinkron total (dengan cadangan sheet Jamaah). */
function terapkanSinkronDapukan(tanpaCadangan) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Jamaah');
    var tz = Session.getScriptTimeZone() || 'Asia/Jakarta', cad = null;
    if (!tanpaCadangan) {
      cad = sh.copyTo(ss); cad.setName('Cadangan Jamaah ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH.mm.ss'));
      // simpan 3 cadangan terakhir saja
      var lama = ss.getSheets().filter(function (x) { return x.getName().indexOf('Cadangan Jamaah ') === 0; })
        .sort(function (p, q) { return q.getName().localeCompare(p.getName()); });
      lama.slice(3).forEach(function (x) { ss.deleteSheet(x); });
    }
    var H = _hitungSinkron_(), n = sh.getLastRow() - 1;
    var dap = sh.getRange(2, H.kolDap, n, 1).getValues(), acr = sh.getRange(2, H.kolAcara, n, 1).getValues(), ubah = 0;
    H.rows.forEach(function (r) {
      var d = r.baruD.join(', '), a = r.baruA.join(', ');
      if (String(dap[r.baris - 2][0]) !== d || String(acr[r.baris - 2][0]) !== a) ubah++;
      dap[r.baris - 2][0] = d; acr[r.baris - 2][0] = a;
    });
    sh.getRange(2, H.kolDap, n, 1).setValues(dap);
    sh.getRange(2, H.kolAcara, n, 1).setValues(acr);
    PropertiesService.getScriptProperties().setProperty('ATURAN_AKTIF', '1');
    return { diubah: ubah, cadangan: cad ? cad.getName() : '' };
  } finally { lock.releaseLock(); }
}

/** Ganti daftar Master Dapukan (sheet "Klasifikasi") menjadi daftar non-struktur. Daftar lama dicadangkan. */
function siapkanMasterDapukanBaru() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Klasifikasi');
  if (!sh) { sh = ss.insertSheet('Klasifikasi'); sh.getRange(1, 1).setValue('Klasifikasi'); }
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  sh.copyTo(ss).setName('Klasifikasi Lama ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH.mm'));
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(1, sh.getLastColumn())).clearContent();
  sh.getRange(2, 1, DAPUKAN_NONSTRUKTUR_.length, 1).setValues(DAPUKAN_NONSTRUKTUR_.map(function (x) { return [x]; }));
  return getAllMasterData().klasifikasi;
}

/** Setelah data satu jamaah disimpan dari form: hitung ulang dapukan & acara wajibnya (bila aturan sudah aktif). */
var SINKRON_OTOMATIS_ = false;   // fitur sinkron dinonaktifkan (Nov 2026): data jamaah tidak diubah otomatis
function _sinkronSatuJamaah_(nama) {
  if (!SINKRON_OTOMATIS_ || !PropertiesService.getScriptProperties().getProperty('ATURAN_AKTIF')) return;
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'); if (!sh || sh.getLastRow() < 2) return;
  var nm = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues(), t = _lowNama_(nama), baris = 0;
  for (var i = nm.length - 1; i >= 0; i--) if (_lowNama_(nm[i][0]) === t) { baris = i + 2; break; }
  if (!baris) return;
  var H = _hitungSinkron_(baris), r = H.rows[0]; if (!r) return;
  sh.getRange(baris, H.kolDap).setValue(r.baruD.join(', '));
  sh.getRange(baris, H.kolAcara).setValue(r.baruA.join(', '));
}
(function () {
  var g = this;
  ['saveDataJamaah', 'updateDataJamaah', 'saveDataJamaahOperator'].forEach(function (fn) {
    var asli = g[fn]; if (typeof asli !== 'function') return;
    g[fn] = function (data) {
      var h = asli.apply(this, arguments);
      try { _sinkronSatuJamaah_(data && (data.nama || data.namaLengkap || data.namaJamaah) || ''); } catch (e) {}
      return h;
    };
  });
})();

/** Perubahan susunan kepengurusan langsung memperbarui dapukan & acara wajib (bila aturan sudah aktif). */
(function () {
  var g = this, asli = g.simpanSusunanKepengurusan;
  if (typeof asli !== 'function') return;
  g.simpanSusunanKepengurusan = function () {
    var h = asli.apply(this, arguments);
    try { if (SINKRON_OTOMATIS_ && PropertiesService.getScriptProperties().getProperty('ATURAN_AKTIF')) h.sinkron = terapkanSinkronDapukan(true); } catch (e) { h.sinkronGagal = String(e && e.message || e); }
    return h;
  };
})();

/**
 * Cari jamaah (untuk tab Kepengurusan): dapukan & acara wajib yang tersimpan sekarang,
 * hasil hitung menurut aturan (bila disinkronkan), dan jabatan di kepengurusan.
 */
/** Langkah 1 pencarian: daftar nama yang cocok (ringan, tanpa menghitung dapukan). */
function cariNamaJamaahRingan(q) {
  q = _lowNama_(q); if (q.length < 2) return [];
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues(), out = [];
  for (var i = 0; i < v.length && out.length < 20; i++) {
    var nm = String(v[i][0] || '').trim(), pg = String(v[i][1] || '').trim();
    if (nm && (_lowNama_(nm).indexOf(q) !== -1 || (pg && _lowNama_(pg).indexOf(q) !== -1))) out.push({ baris: i + 2, nama: nm, kelompok: v[i][2], kategori: v[i][3] });
  }
  return out;
}

/** Langkah 2: info lengkap satu jamaah (baris sheet), atau pencarian lama bila diberi teks. */
function cariInfoDapukan(q) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getDisplayValues(), pilih = {}, n = 0;
  if (typeof q === 'number' || /^\d+$/.test(String(q))) {
    var b = Number(q); if (b >= 2 && v[b - 2] && String(v[b - 2][0] || '').trim()) { pilih[b] = { kategori: v[b - 2][3], gender: v[b - 2][4] }; n = 1; }
  } else {
    q = _lowNama_(q); if (q.length < 2) return [];
    for (var i = 0; i < v.length && n < 15; i++) {
      var nm = String(v[i][0] || '').trim(), pg = String(v[i][1] || '').trim();
      if (nm && (_lowNama_(nm).indexOf(q) !== -1 || (pg && _lowNama_(pg).indexOf(q) !== -1))) { pilih[i + 2] = { kategori: v[i][3], gender: v[i][4] }; n++; }
    }
  }
  if (!n) return [];
  var H = _hitungSinkron_(pilih);
  // jabatan dari susunan kepengurusan
  var acuan = {}; _kpBacaSemuaAcuan_().forEach(function (x) { acuan[x.id] = x; });
  var jab = {}, sus = _kpSheetSusunan_();
  if (sus.getLastRow() >= 2) sus.getRange(2, 1, sus.getLastRow() - 1, 7).getDisplayValues().forEach(function (r) {
    var a = acuan[String(r[0]).trim()], nama = String(r[2] || '').trim(); if (!a || !nama) return;
    var F = _kpFormasi_(_kpFid_(r[6])), induk = a.induk && acuan[a.induk] ? acuan[a.induk].jabatan + ' › ' : '';
    var t = induk + a.jabatan + ' — ' + F.nama, k1 = String(r[3] || '').trim() ? 'id:' + String(r[3]).trim() : '', k2 = 'n:' + _lowNama_(nama);
    [k1, k2].forEach(function (k) { if (k) (jab[k] = jab[k] || []).push(t); });
  });
  var kolId = _kolomIdJamaah_(sh);
  return H.rows.map(function (r) {
    var id = String(sh.getRange(r.baris, kolId).getDisplayValue() || '').trim();
    var j = (id && jab['id:' + id]) || jab['n:' + _lowNama_(r.nama)] || [];
    var dD = _beda_(r.lamaD, r.baruD), dA = _beda_(r.lamaA, r.baruA);
    return { nama: r.nama, kelompok: r.kelompok, kategori: pilih[r.baris].kategori, gender: pilih[r.baris].gender, jabatan: j.filter(function (x, i) { return j.indexOf(x) === i; }),
      dapukan: r.lamaD, acara: r.lamaA, dapukanBaru: r.baruD, acaraBaru: r.baruA,
      sesuai: !dD.tambah.length && !dD.buang.length && !dA.tambah.length && !dA.buang.length };
  });
}

// =====================================================================
// KEAKTIFAN JAMAAH: Aktif / Pasif / Jeda / Pindah (+ keterangan bebas)
// Disimpan di kolom "Keaktifan" & "Keterangan Keaktifan" (dibuat otomatis di ujung sheet Jamaah).
// Kosong = Aktif. Pasif, Jeda & Pindah tidak muncul di daftar presensi dan tidak dihitung wajib hadir.
// =====================================================================
var KEAKTIFAN_ = ['Aktif', 'Pasif', 'Jeda', 'Pindah'];
function _tidakAktif_(v) { v = String(v || '').trim().toLowerCase(); return v === 'pasif' || v === 'jeda' || v === 'pindah'; }
function _kolKeaktifan_(sh, buat) {
  var lc = Math.max(1, sh.getLastColumn()), head = sh.getRange(1, 1, 1, lc).getDisplayValues()[0], k = 0, ket = 0;
  head.forEach(function (h, i) { var t = String(h || '').trim().toLowerCase(); if (t === 'keaktifan') k = i + 1; if (t === 'keterangan keaktifan') ket = i + 1; });
  if (buat) {
    if (!k) { k = sh.getLastColumn() + 1; sh.getRange(1, k).setValue('Keaktifan').setFontWeight('bold'); }
    if (!ket) { ket = sh.getLastColumn() + 1; sh.getRange(1, ket).setValue('Keterangan Keaktifan').setFontWeight('bold'); }
  }
  return { k: k, ket: ket };
}
/** { 'nama kecil': 'Jeda' } untuk semua jamaah yang tidak aktif. */
function _petaKeaktifan_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  var K = _kolKeaktifan_(sh, false); if (!K.k) return out;
  var n = sh.getLastRow() - 1, nm = sh.getRange(2, 1, n, 1).getDisplayValues(), ka = sh.getRange(2, K.k, n, 1).getDisplayValues();
  for (var i = 0; i < n; i++) if (String(nm[i][0] || '').trim() && String(ka[i][0] || '').trim()) out[_lowNama_(nm[i][0])] = String(ka[i][0]).trim();
  return out;
}
/** Simpan keaktifan satu jamaah. namaCek dipakai untuk memastikan barisnya benar. */
function setKeaktifanJamaah(rowIndex, nilai, keterangan, namaCek) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  if (!sh) throw new Error('Sheet Jamaah tidak ditemukan.');
  nilai = String(nilai || 'Aktif').trim();
  if (KEAKTIFAN_.indexOf(nilai) === -1) throw new Error('Pilihan keaktifan tidak dikenal.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var r = parseInt(rowIndex, 10);
    if (!(r >= 2) || _lowNama_(sh.getRange(r, 1).getDisplayValue()) !== _lowNama_(namaCek)) {
      r = 0; var nm = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).getDisplayValues();
      for (var i = 0; i < nm.length; i++) if (_lowNama_(nm[i][0]) === _lowNama_(namaCek)) { r = i + 2; break; }
      if (!r) throw new Error('Data jamaah "' + namaCek + '" tidak ditemukan. Muat ulang daftar.');
    }
    var K = _kolKeaktifan_(sh, true);
    sh.getRange(r, K.k).setValue(nilai === 'Aktif' ? '' : nilai);
    sh.getRange(r, K.ket).setValue(nilai === 'Aktif' ? '' : String(keterangan || '').trim());
    return { rowIndex: r, keaktifan: nilai, ketKeaktifan: nilai === 'Aktif' ? '' : String(keterangan || '').trim() };
  } finally { lock.releaseLock(); }
}
(function () {
  var g = this;
  // Daftar jamaah membawa keaktifan & keterangannya
  var asliList = g.getJamaahList;
  if (typeof asliList === 'function') g.getJamaahList = function () {
    var L = asliList.apply(this, arguments) || [];
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah'); if (!sh || !L.length) return L;
    var K = _kolKeaktifan_(sh, false); if (!K.k) { L.forEach(function (x) { x.keaktifan = 'Aktif'; x.ketKeaktifan = ''; }); return L; }
    var n = sh.getLastRow() - 1, ka = sh.getRange(2, K.k, n, 1).getDisplayValues(), kt = K.ket ? sh.getRange(2, K.ket, n, 1).getDisplayValues() : [];
    L.forEach(function (x) { var i = (x.rowIndex || 0) - 2; x.keaktifan = (i >= 0 && ka[i] && String(ka[i][0]).trim()) || 'Aktif'; x.ketKeaktifan = (i >= 0 && kt[i] && String(kt[i][0]).trim()) || ''; });
    return L;
  };
  // Presensi: Pasif, Jeda & Pindah tidak ditampilkan
  var asliPres = g.getJamaahForPresensi;
  if (typeof asliPres === 'function') g.getJamaahForPresensi = function () {
    var L = asliPres.apply(this, arguments) || [], P = _petaKeaktifan_();
    // Nama dirapikan (spasi ganda/di ujung) supaya cocok dengan kunci status presensi di server.
    L.forEach(function (x) { if (x && typeof x.nama === 'string') x.nama = sesiTeks_(x.nama); });
    return L.filter(function (x) { return !_tidakAktif_(P[_lowNama_(x.nama)]); });
  };
})();

/** Isi halaman operator (untuk tombol Muat ulang di halaman operator). */
function getHalamanOperator() {
  return HtmlService.createHtmlOutputFromFile('Index_Operator').getContent();
}


// =====================================================================
// KONSISTENSI SEMUA LAPORAN (laptop & HP memakai aturan yang sama)
// 1. Satu jamaah pada satu sesi (acara + tanggal + waktu) dihitung SEKALI,
//    memakai catatan terbaru (sama dengan Rekap Harian). Catatan ganda akibat
//    simpan ulang tidak lagi menambah angka di Rekap/Rapor/Rekap Acara.
// 2. Kelompok, gender, kategori diambil dari master Jamaah (lewat ID, lalu nama).
// 3. Setiap perubahan data presensi menaikkan "versi" sehingga daftar
//    Acara & Tanggal di Rekap Harian langsung diperbarui.
// =====================================================================
function _presensiVersi_() {
  try { return CacheService.getScriptCache().get('verPresensi') || '0'; } catch (e) { return '0'; }
}
function _presensiUbahVersi_() {
  try { CacheService.getScriptCache().put('verPresensi', String(Date.now()), 21600); } catch (e) {}
}

function _presensiUnik_(data) {
  if (!data || !data.length) return data || [];
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var memoT = {}, memoJ = {};
  function tgl(v) {
    if (v instanceof Date) { var t = v.getTime(); if (isNaN(t)) return ''; if (!(t in memoT)) memoT[t] = Utilities.formatDate(v, tz, 'yyyy-MM-dd'); return memoT[t]; }
    var s = String(v == null ? '' : v).trim(); if (!s) return '';
    if (!(s in memoT)) memoT[s] = normalisasiTanggalOperator_(s);
    return memoT[s];
  }
  function jam(v) {
    if (v instanceof Date) { var t = v.getTime(); if (isNaN(t)) return ''; if (!(t in memoJ)) memoJ[t] = Utilities.formatDate(v, tz, 'HH:mm').toLowerCase(); return memoJ[t]; }
    var s = String(v == null ? '' : v).trim(); if (!s) return '';
    if (!(s in memoJ)) memoJ[s] = sesiJamKey_(s);
    return memoJ[s];
  }
  var pilih = {}, wajibSimpan = {};
  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var acara = sesiTeks_(row[1]).toLowerCase(), t = tgl(row[3]), nama = sesiTeks_(row[4]).toLowerCase();
    if (!acara || !t || !nama) { wajibSimpan[i] = 1; continue; }
    var k = nama + '|' + acara + '|' + t + '|' + jam(row[9]);
    var ts = row[0] instanceof Date ? row[0].getTime() : 0;
    var lama = pilih[k];
    if (lama === undefined || ts >= lama.ts) pilih[k] = { i: i, ts: ts };
  }
  Object.keys(pilih).forEach(function (k) { wajibSimpan[pilih[k].i] = 1; });
  return data.filter(function (row, i) { return wajibSimpan[i] === 1; });
}

// Peta master Jamaah untuk laporan: cari lewat ID Jamaah, lalu nama.
function _petaJamaahLaporan_() {
  var peta = {};
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jamaah');
  if (sh && sh.getLastRow() >= 2) {
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues();
    var kolId = 0; try { kolId = _kolomIdJamaah_(sh); } catch (e) {}
    var ids = kolId ? sh.getRange(2, kolId, sh.getLastRow() - 1, 1).getDisplayValues() : [];
    rows.forEach(function (r, ix) {
      var nama = String(r[0] || '').trim(); if (!nama) return;
      var info = { kelompok: String(r[2] || '-').trim() || '-', kategori: String(r[3] || '-').trim() || '-', gender: String(r[4] || '-').trim() || '-' };
      peta['n:' + _lowNama_(nama)] = info;
      var id = ids[ix] ? String(ids[ix][0] || '').trim() : '';
      if (id) peta['id:' + id] = info;
    });
  }
  return { cari: function (id, nama) { return (id && peta['id:' + id]) || peta['n:' + _lowNama_(nama)] || null; } };
}

// EDIT SESI dari menu Histori Presensi: ubah tanggal, waktu, dan tempat semua catatan dalam satu sesi.
function editSesiHistoriPresensi(acara, tanggal, jam, tanggalBaru, jamBaru, tempatBaru, tempatLama) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Presensi');
    if (!sheet || sheet.getLastRow() < 2) throw new Error('Data presensi tidak ditemukan.');
    var tA = sesiTeks_(acara).toLowerCase(), tT = normalisasiTanggalOperator_(tanggal), tJ = normalisasiJamPresensi_(jam);
    var tglBaru = normalisasiTanggalOperator_(tanggalBaru);
    if (!tA || !tT) throw new Error('Identitas sesi tidak lengkap.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglBaru)) throw new Error('Tanggal baru harus berformat YYYY-MM-DD.');
    var jmBaru = sesiTeks_(normalisasiJamPresensi_(jamBaru)) || sesiTeks_(jamBaru) || sesiTeks_(jam);
    var cekTempat = tempatLama !== undefined && tempatLama !== null;
    var tTempat = cekTempat ? sesiTeks_(tempatLama).toLowerCase() : '';
    var tpBaru = tempatBaru === undefined || tempatBaru === null ? null : sesiTeks_(tempatBaru);

    var lastCol = Math.max(sheet.getLastColumn(), 12);
    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
    var a1D = [], a1J = [], a1K = [];
    data.forEach(function (row, i) {
      if (sesiTeks_(row[1]).toLowerCase() !== tA) return;
      if (normalisasiTanggalOperator_(row[3]) !== tT) return;
      if (normalisasiJamPresensi_(row[9]) !== tJ) return;
      if (cekTempat && sesiTeks_(row[10]).toLowerCase() !== tTempat) return;
      var r = i + 2;
      a1D.push('D' + r); a1J.push('J' + r); a1K.push('K' + r);
    });
    if (!a1D.length) return { success: false, message: 'Catatan sesi tidak ditemukan. Tidak ada yang diubah.' };
    sheet.getRangeList(a1D).setValue(tglBaru);
    sheet.getRangeList(a1J).setValue(jmBaru);
    if (tpBaru !== null) sheet.getRangeList(a1K).setValue(tpBaru);

    // Link sesi (bila ada) ikut disesuaikan agar tidak muncul sesi "hantu".
    var shL = ss.getSheetByName('LinkSesi');
    if (shL && shL.getLastRow() >= 2) {
      var lv = shL.getRange(2, 1, shL.getLastRow() - 1, 6).getValues();
      lv.forEach(function (v, i) {
        if (sesiTeks_(v[1]).toLowerCase() !== tA || normalisasiTanggalOperator_(v[2]) !== tT || normalisasiJamPresensi_(v[3]) !== tJ) return;
        shL.getRange(i + 2, 3, 1, 2).setValues([[tglBaru, jmBaru]]);
        if (tpBaru !== null) shL.getRange(i + 2, 5).setValue(tpBaru);
        shL.getRange(i + 2, 6).setValue(_linkNamaHari_(tglBaru));
      });
    }
    SpreadsheetApp.flush();
    _presensiUbahVersi_();
    return { success: true, message: a1D.length + ' catatan presensi dipindah ke ' + tglBaru + ', ' + jmBaru + (tpBaru !== null ? ', ' + tpBaru : '') + '.' };
  } finally {
    lock.releaseLock();
  }
}

// Setiap fungsi yang mengubah data presensi menaikkan versi data (daftar Rekap Harian ikut segar).
(function () {
  var g = this;
  ['simpanDataPresensiJam', 'simpanDataPresensiSesi', 'simpanStatusJamaahSesi', 'simpanInfaqSesiPresensi', 'simpanInfaqSesiOperator',
   'simpanPresensiOperatorJamaah', 'hapusSesiHistoriPresensi', 'gabungkanSesiPresensi', 'setStatusSesiPresensi', '_sesiRapikan_'].forEach(function (nama) {
    var asli = g[nama];
    if (typeof asli !== 'function') return;
    g[nama] = function () { var h = asli.apply(this, arguments); _presensiUbahVersi_(); return h; };
  });
})();
