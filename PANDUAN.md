# Panduan Pindah Aplikasi Jamaah ke Neon + Vercel (Gratis)

Panduan ini untuk orang awam. Ikuti berurutan. Perkiraan waktu: 45–60 menit.

**Hasil akhirnya:**

- Data jamaah, presensi, jadwal, dan lain-lain pindah dari Google Sheets ke **PostgreSQL di Neon** (gratis).
- Aplikasi (halaman Laptop, HP, Operator, dan masuk lewat Portal) berjalan di **Vercel** (gratis), dengan alamat seperti `https://aplikasi-jamaah.vercel.app`.
- Tampilan dan cara pakai **sama persis** seperti sekarang. Password admin, akun operator, dan akun admin HP tetap sama.

> Yang perlu disiapkan: akun Google (sudah ada), akun GitHub (gratis), dan berkas `aplikasi-jamaah-vercel.zip` dari Claude.

---

## Langkah 1. Buat database di Neon

1. Buka **https://neon.com** lalu klik **Sign up**. Paling mudah: **Continue with Google**.
2. Saat diminta membuat proyek:
   - **Project name:** `aplikasi-jamaah`
   - **Postgres version:** biarkan bawaan.
   - **Region:** pilih **AWS Asia Pacific (Singapore)**. Ini yang terdekat dengan Indonesia.
   - Klik **Create project**.
3. Di halaman proyek, klik tombol **Connect** (kanan atas).
4. Pastikan **Connection pooling** dalam keadaan **menyala**.
5. Salin alamat koneksi yang tampil. Bentuknya seperti ini:
   `postgresql://neondb_owner:xxxx@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`
   Simpan sementara di Notepad. **Ini rahasia, jangan dibagikan.**

Tabel tidak perlu dibuat manual. Aplikasi membuatnya sendiri saat pertama kali dibuka.

## Langkah 2. Taruh kode di GitHub

1. Buka **https://github.com** dan buat akun bila belum punya.
2. Klik **+** (kanan atas) lalu **New repository**.
   - **Repository name:** `aplikasi-jamaah`
   - Pilih **Private**.
   - Klik **Create repository**.
3. Ekstrak (unzip) `aplikasi-jamaah-vercel.zip` di komputer.
4. Di halaman repository yang baru dibuat, klik tautan **uploading an existing file**.
5. Buka folder hasil ekstrak, pilih **semua isinya** (folder `api`, `lib`, `gas`, `html`, `sql`, `alat`, dan berkas `package.json`, `package-lock.json`, `vercel.json`, `PANDUAN.md`, `README.md`, `.gitignore`), lalu seret ke halaman GitHub.
6. Tunggu semua berkas terunggah, lalu klik **Commit changes**.

> Pastikan `package.json` dan `vercel.json` berada langsung di halaman utama repository, bukan di dalam folder lain.

## Langkah 3. Siapkan 3 kunci rahasia

Isi ketiganya di Notepad dulu:

| Nama | Isi |
|---|---|
| `KUNCI_PORTAL` | Kunci SSO yang **sama** dengan Portal. Buka proyek Apps Script **Portal**, berkas `SSO_Portal.gs`, salin teks di antara tanda kutip pada baris `var KUNCI_PORTAL_ = '....';` (tanpa tanda kutip). |
| `IMPOR_KUNCI` | Kata acak minimal 16 karakter, misalnya `impor-jamaah-7Kq2pX9mWz`. Dipakai sekali saja untuk memindah data. |
| `CRON_SECRET` | Kata acak minimal 16 karakter, misalnya `jadwal-harian-R4tY8uLp2Q`. Dipakai fitur "sesi otomatis harian". |

## Langkah 4. Pasang aplikasi di Vercel

1. Buka **https://vercel.com** lalu klik **Sign Up**. Pilih **Hobby** (gratis), lalu **Continue with GitHub**.
2. Klik **Add New… → Project**.
3. Pada daftar repository, klik **Import** di sebelah `aplikasi-jamaah`.
   Bila tidak muncul, klik **Adjust GitHub App Permissions** dan izinkan repository tersebut.
4. **Framework Preset:** pilih **Other**. Bagian lain biarkan.
5. Buka **Environment Variables** dan tambahkan 4 baris ini (Name lalu Value):
   - `DATABASE_URL` = alamat koneksi Neon dari Langkah 1
   - `KUNCI_PORTAL` = dari Langkah 3
   - `IMPOR_KUNCI` = dari Langkah 3
   - `CRON_SECRET` = dari Langkah 3
6. Klik **Deploy** dan tunggu sampai muncul tulisan selamat (sekitar 1 menit).
7. Klik **Continue to Dashboard**. Alamat aplikasi tertulis di bagian **Domains**, misalnya `https://aplikasi-jamaah.vercel.app`.
8. Buka alamat itu. Bila muncul layar masuk **"Buat Password Admin"**, aplikasi sudah jalan (datanya masih kosong). **Jangan buat password dulu.** Lanjut ke Langkah 5.

## Langkah 5. Pindahkan data dari Google Sheets

1. Buka Google Sheets Aplikasi Jamaah, lalu **Ekstensi → Apps Script** (proyek yang lama).
2. Di sebelah kiri, klik **+** di samping **File → Skrip**. Beri nama `Ekspor_ke_Neon`.
3. Hapus isi bawaannya, lalu tempel seluruh isi berkas `alat/Ekspor_ke_Neon.gs` dari zip.
4. Ubah dua baris di atas:
   - `NEON_ALAMAT` = alamat Vercel Anda, misalnya `'https://aplikasi-jamaah.vercel.app'`
   - `NEON_KUNCI` = isi `IMPOR_KUNCI` dari Langkah 3
5. Klik **Simpan** (ikon disket).
6. Di bagian atas, pilih fungsi **eksporKeNeon** lalu klik **Jalankan**.
7. Saat diminta izin, klik **Tinjau izin**, pilih akun Google Anda, **Lanjutan → Buka (tidak aman)**, lalu **Izinkan**. Izin ini agar skrip boleh mengirim data ke alamat Vercel.
8. Tunggu sampai **Log eksekusi** menampilkan `SELESAI`. Bandingkan dua baris terakhir:
   jumlah baris **"Di Google Sheets"** harus sama dengan **"Tersimpan di Neon"**.

Bila muncul batas waktu (lebih dari 6 menit), jalankan saja lagi. Data di Neon dikosongkan dulu setiap kali dijalankan, jadi aman diulang.

## Langkah 6. Coba aplikasi baru

1. Buka alamat Vercel Anda. Masuk dengan **password admin yang lama**.
2. Periksa: Daftar Nama, Presensi, Laporan, Jadwal.
3. Buka `https://ALAMAT-ANDA.vercel.app/exec?mode=operator` di HP, lalu coba masuk dengan akun operator.
4. Setiap HP/laptop perlu **masuk sekali lagi** karena alamatnya baru. Setelah itu tersimpan seperti biasa.

## Langkah 7. Sambungkan Portal

Di proyek **Portal**, cari tempat alamat Aplikasi Jamaah disimpan (alamat yang berakhiran `/exec`). Ganti bagian depannya dengan alamat baru:

- Lama: `https://script.google.com/macros/s/XXXX/exec`
- Baru: `https://aplikasi-jamaah.vercel.app/exec`

Simpan, lalu buat **Versi baru** di deployment Portal. Coba masuk ke Jamaah dari Portal sebagai admin dan sebagai operator.

## Langkah 8. Alihkan alamat lama (disarankan)

Supaya link lama (bookmark, link sesi di WhatsApp, aplikasi Flutter) tetap jalan dan tidak ada yang mengisi data di tempat lama:

1. Di proyek Apps Script lama, buka `Code.gs`.
   - Ganti `function doGet(e)` menjadi `function doGetLama(e)`
   - Ganti `function doPost(e)` menjadi `function doPostLama(e)`
2. Tambah berkas skrip baru `Pengalihan`, lalu tempel isi `alat/Pengalihan_Lama.gs`. Isi `ALAMAT_BARU`.
3. Klik **Terapkan → Kelola deployment → ikon pensil → Versi: Versi baru → Terapkan**.

Google Sheets lama tetap ada sebagai **cadangan**. Jangan diubah lagi.

## Langkah 9. Matikan fitur impor

Di Vercel: **Settings → Environment Variables**, hapus `IMPOR_KUNCI`. Lalu **Deployments → titik tiga pada deployment teratas → Redeploy**.

Bila suatu saat perlu impor ulang, tambahkan lagi `IMPOR_KUNCI`.

---

## Mengubah kode di kemudian hari

Struktur kodenya sama dengan Apps Script:

| Di Apps Script | Di GitHub |
|---|---|
| `Code.gs` | `gas/Code.gs` |
| `SSO_Jamaah.gs` | `gas/SSO_Jamaah.gs` |
| `SSO_Portal.gs` | `gas/SSO_Portal.gs` (kunci diambil dari `KUNCI_PORTAL`, **jangan tulis kunci di berkas ini**) |
| `Index.html` | `html/Index.html` |
| `Index_HP.html` | `html/Index_HP.html` |
| `Index_Operator.html` | `html/Index_Operator.html` |

Cara mengubah: buka berkas di GitHub, klik ikon pensil, tempel isi baru, **Commit changes**. Vercel otomatis memasang versi baru dalam ±1 menit. Tidak perlu lagi "Versi baru di deployment".

Berkas baru `.gs` di folder `gas/` ikut dimuat otomatis. Halaman HTML baru cukup ditaruh di folder `html/`.

## Hal yang berbeda dari versi Google

- **Foto baru** disimpan di database (alamat `/berkas/...`). Foto lama tetap di Google Drive dan tetap tampil.
- **"Simpan PDF" dari HP** (Jadwal, Susunan Petugas, Acuan Acara) sekarang membuka halaman cetak. Pilih **Simpan sebagai PDF** atau **Bagikan → Cetak** di HP. Rapor JPG/PDF tetap seperti biasa.
- **Menu di Google Sheets** ("Cek sesi presensi ganda", "Rapikan tempat & duplikat sesi", "Gabungkan dua sesi presensi") tidak ada, karena tidak ada lagi Google Sheets. Fitur di halaman admin tetap ada.
- **Sesi otomatis harian** dijalankan Vercel Cron sekitar pukul 00.01–01.00 WIB.
- Fungsi yang dulu dijalankan dari editor (mis. `aturAkunAdminHP`) tidak bisa dijalankan dari editor lagi. Pengaturan yang sudah ada ikut pindah.

## Validasi keaktifan oleh imam kelompok

1. Admin buka **`/exec?mode=validasi`** (mis. https://aplikasi-jamaah-two.vercel.app/exec?mode=validasi) dan masuk dengan password admin Aplikasi Jamaah.
2. Ada **satu link** untuk semua kelompok. Tekan **Kirim WA** untuk mengirimnya ke para imam. Saat dibuka, imam memilih kelompoknya dulu.
3. Setelah memilih kelompok, imam menulis namanya sekali, lalu menekan **Aktif / Pasif / Jeda / Pindah** di bawah tiap nama (urut Bapak-Bapak, Ibu-Ibu, Muda-Mudi, Remaja, Pra Remaja, Cabe Rawit, PAUD, Baby). Pilihan langsung tersimpan sebagai usulan di sheet **Validasi**.
4. Di halaman admin, bagian **Perubahan menunggu diterapkan** berisi nama yang statusnya berbeda dari usulan imam. Centang lalu tekan **Terapkan yang dipilih**: kolom Keaktifan di sheet Jamaah ikut berubah. Jamaah Pasif, Jeda, dan Pindah tidak muncul di daftar presensi.
5. Imam bisa menekan **+ Tambah nama** untuk mengusulkan jamaah yang belum tercantum. Usulan muncul di bagian **Usulan jamaah baru** di halaman admin: **Tambahkan** memasukkannya ke sheet Jamaah, **Tolak** membatalkannya. Usulan disimpan di sheet **Usulan Jamaah**.
6. **Daftar Aktif** (di halaman imam, atau tombol di kartu kelompok halaman admin) berisi No, Nama, Kategori jamaah yang Aktif menurut hasil validasi, dan bisa dicetak / disimpan PDF.
7. **Ganti link** membuat link baru; link lama tidak bisa dibuka lagi, jadi kirim ulang link barunya ke para imam.

## Kuota gratis (pantau sebulan sekali)

- **Neon Free:** penyimpanan 1 GB, 100 CU-jam komputasi, dan transfer data 5 GB per bulan. Lihat di Neon → **Usage**. Database tidur sendiri setelah 5 menit tidak dipakai, jadi pembukaan pertama bisa lambat 1–2 detik.
- **Vercel Hobby:** 1 juta permintaan dan 4 jam CPU per bulan. Lihat di Vercel → **Usage**.
- Bila sheet Presensi sudah sangat besar (puluhan ribu baris) dan transfer Neon mendekati 5 GB, minta Claude membuatkan pengarsipan presensi tahun lama.

## Bila ada masalah

| Gejala | Penyebab & solusi |
|---|---|
| "DATABASE_URL belum diatur" | Isi `DATABASE_URL` di Vercel → Settings → Environment Variables, lalu Redeploy. |
| Masuk dari Portal: "Tiket masuk tidak sah" | `KUNCI_PORTAL` di Vercel tidak sama dengan kunci di `SSO_Portal.gs` Portal. Salin ulang, lalu Redeploy. |
| Ekspor: "Kunci impor salah" / "Fitur impor mati" | `NEON_KUNCI` di skrip harus sama dengan `IMPOR_KUNCI` di Vercel (min. 16 karakter), lalu Redeploy. |
| Halaman kosong / error | Vercel → proyek → **Logs** untuk melihat pesan error. Kirim tangkapan layarnya ke Claude. |
