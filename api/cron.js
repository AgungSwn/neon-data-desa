'use strict';
// Pengganti "pemicu waktu" Apps Script. Dijalankan Vercel Cron setiap hari 00.01 WIB.
const { jalankan } = require('../lib/mesin');
const { db } = require('../lib/db');
const { alamatDasar, kirimJson } = require('../lib/http');

module.exports = async (req, res) => {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia || req.headers.authorization !== 'Bearer ' + rahasia) return kirimJson(res, 401, { ok: false, e: 'Tidak diizinkan.' });
  try {
    const pool = await db();
    const r = await pool.query("SELECT nilai FROM properti WHERE kunci = '__PEMICU__'");
    let daftar = [];
    try { daftar = JSON.parse((r.rows[0] && r.rows[0].nilai) || '[]'); } catch (e) { daftar = []; }
    const nama = Array.from(new Set(daftar.map((p) => p.f)));
    const hasil = {};
    for (const f of nama) {
      try { hasil[f] = (await jalankan(f, [], { baseUrl: alamatDasar(req) })).v; } catch (e) { hasil[f] = 'Gagal: ' + e.message; }
    }
    kirimJson(res, 200, { ok: true, dijalankan: nama, hasil });
  } catch (e) {
    console.error('[cron]', e);
    kirimJson(res, 500, { ok: false, e: e.message });
  }
};
