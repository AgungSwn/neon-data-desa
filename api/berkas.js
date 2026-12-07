'use strict';
// Membuka foto / berkas yang dulu disimpan di Google Drive:  /berkas/ID
const { db } = require('../lib/db');

module.exports = async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const id = String(url.searchParams.get('id') || url.pathname.split('/').pop() || '');
  if (!/^[A-Za-z0-9]{8,64}$/.test(id)) { res.statusCode = 404; return res.end('Tidak ditemukan'); }
  try {
    const pool = await db();
    const r = await pool.query('SELECT nama, tipe, isi FROM berkas WHERE id = $1', [id]);
    if (!r.rows[0]) { res.statusCode = 404; return res.end('Berkas tidak ditemukan'); }
    const b = r.rows[0];
    // Hanya gambar, PDF, dan halaman cetak yang dilayani apa adanya.
    const aman = /^(image\/(jpeg|png|webp|gif)|application\/pdf|text\/html)/.test(b.tipe);
    res.setHeader('Content-Type', aman ? b.tipe : 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    const nama = encodeURIComponent(b.nama);
    res.setHeader('Content-Disposition', (url.searchParams.get('unduh') ? 'attachment' : 'inline') + "; filename*=UTF-8''" + nama);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (/^text\/html/.test(b.tipe)) res.setHeader('Content-Security-Policy', 'sandbox allow-scripts allow-modals allow-popups allow-downloads');
    res.end(b.isi);
  } catch (e) {
    console.error('[berkas]', e);
    res.statusCode = 500; res.end('Gagal membuka berkas');
  }
};
