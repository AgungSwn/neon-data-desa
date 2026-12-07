'use strict';
/* Fungsi yang perlu internet/database secara langsung (tidak bisa di dalam kode Apps Script). */

async function ambilGambar(url, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms || 8000);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ac.signal });
    if (!r.ok) return null;
    const tipe = String(r.headers.get('content-type') || '').split(';')[0];
    if (!/^image\//.test(tipe)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return { tipe, buf };
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Foto jamaah untuk Rapor Kehadiran -> { url: 'data:image/...;base64,...' } */
async function getFotoRaporDataUrl(daftarUrl, konteks) {
  const pool = await konteks.db();
  const hasil = {};
  const daftar = (Array.isArray(daftarUrl) ? daftarUrl : []).slice(0, 80).map((u) => String(u || '').trim()).filter(Boolean);
  let i = 0;
  async function pekerja() {
    while (i < daftar.length) {
      const url = daftar[i++];
      let g = null;
      const lokal = url.match(/\/berkas\/([A-Za-z0-9]+)/);
      if (lokal) {
        const r = await pool.query('SELECT tipe, isi FROM berkas WHERE id = $1', [lokal[1]]);
        if (r.rows[0] && /^image\//.test(r.rows[0].tipe)) g = { tipe: r.rows[0].tipe, buf: r.rows[0].isi };
      } else {
        const m = url.match(/[?&]id=([^&]+)/) || url.match(/\/file\/d\/([^/?]+)/) || url.match(/\/d\/([^/?]+)/);
        const id = m ? decodeURIComponent(m[1]) : '';
        if (id) g = await ambilGambar('https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w240');
        if (!g && id) g = await ambilGambar('https://lh3.googleusercontent.com/d/' + encodeURIComponent(id) + '=w240');
        if (!g && /^https?:\/\//.test(url)) g = await ambilGambar(url);
      }
      if (g && g.buf.length < 4 * 1024 * 1024) hasil[url] = 'data:' + g.tipe + ';base64,' + g.buf.toString('base64');
    }
  }
  await Promise.all([pekerja(), pekerja(), pekerja(), pekerja(), pekerja(), pekerja()]);
  return hasil;
}

module.exports = { getFotoRaporDataUrl };
