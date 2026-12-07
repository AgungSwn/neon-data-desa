# Aplikasi Jamaah — versi Vercel + Neon (PostgreSQL)

Kode Apps Script lama (folder `gas/` dan `html/`) dijalankan apa adanya di Vercel.
Layanan Google (SpreadsheetApp, PropertiesService, CacheService, LockService,
Utilities, HtmlService, ContentService, ScriptApp, DriveApp) digantikan oleh
`lib/emulator.js`, dengan data tersimpan di PostgreSQL (Neon).

**Cara pasang: baca [PANDUAN.md](PANDUAN.md).**

## Struktur

| Folder / berkas | Isi |
|---|---|
| `gas/` | Kode server Apps Script (`Code.gs`, `SSO_Jamaah.gs`, `SSO_Portal.gs`) + `zz_vercel.gs` (pengganti fungsi Google Drive) |
| `html/` | Halaman `Index` (laptop), `Index_HP`, `Index_Operator` — tidak diubah |
| `api/exec.js` | Alamat utama `/` dan `/exec` (doGet / doPost) |
| `api/rpc.js` | Pengganti `google.script.run` |
| `api/berkas.js` | Foto & berkas: `/berkas/ID` |
| `api/cron.js` | Pemicu harian (sesi otomatis), dijalankan Vercel Cron |
| `api/impor.js` | Menerima data dari Google Sheets (aktif hanya bila `IMPOR_KUNCI` diisi) |
| `lib/` | Mesin, emulator layanan Google, koneksi database, shim browser |
| `sql/skema.sql` | Skema tabel (dibuat otomatis) |
| `alat/` | Skrip ekspor dari Sheets, skrip pengalihan alamat lama, server & uji lokal |

## Penyimpanan

Setiap sheet lama = satu baris di tabel `lembar`; setiap baris sheet = satu baris di tabel
`baris` (kolom `nilai` berisi JSON). Script Properties → tabel `properti`, CacheService →
`cache_kv`, berkas Drive → `berkas`. Contoh melihat data di Neon SQL Editor:

```sql
SELECT * FROM v_jamaah LIMIT 20;
SELECT * FROM v_presensi ORDER BY baris DESC LIMIT 50;
```

## Keamanan penulisan

Fungsi yang hanya membaca dijalankan langsung. Fungsi yang menulis dijalankan ulang di dalam
transaksi PostgreSQL dengan `pg_advisory_xact_lock`, jadi penulisan berjalan satu per satu dan
tidak saling menimpa (lebih aman daripada Sheets).

## Environment Variables

| Nama | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | ya | Alamat koneksi Neon (pakai yang *pooled*) |
| `KUNCI_PORTAL` | ya | Kunci SSO, sama dengan Portal |
| `CRON_SECRET` | ya | Pengaman `/api/cron` |
| `IMPOR_KUNCI` | sementara | Menyalakan `/api/impor`; hapus setelah impor |
| `ALAMAT_APLIKASI` | tidak | Paksa alamat dasar (mis. bila memakai domain sendiri) |
| `ZONA_WAKTU` | tidak | Bawaan `Asia/Jakarta` |

## Coba di komputer sendiri

```bash
npm install
DATABASE_URL=postgres://user:pass@localhost:5432/jamaah KUNCI_PORTAL=uji CRON_SECRET=uji npm run dev
# terminal lain:
KUNCI_PORTAL=uji CRON_SECRET=uji npm run uji
```
