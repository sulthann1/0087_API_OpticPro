const pool = require('../db/pool');
const { wibNow } = require('../utils/wib');
const { STOK_MENIPIS } = require('../config/garansi');

async function ringkasan() {
  const hariIni = wibNow().date;
  const r = await pool.query(
    `SELECT
       (SELECT count(*) FROM pesanan_kacamata WHERE status_pengerjaan = 'Menunggu Konfirmasi')::int AS pesanan_menunggu,
       (SELECT count(*) FROM pesanan_kacamata WHERE status_pengerjaan = 'Diproses')::int AS pesanan_diproses,
       (SELECT count(*) FROM pesanan_kacamata WHERE status_pengerjaan = 'Siap Diambil')::int AS pesanan_siap_diambil,
       (SELECT count(*) FROM jadwal_kunjungan WHERE tanggal = $1 AND status IN ('Menunggu','Dikonfirmasi'))::int AS jadwal_hari_ini,
       (SELECT count(*) FROM klaim_garansi WHERE status = 'Diajukan')::int AS klaim_diajukan,
       (SELECT count(*) FROM resep_lensa WHERE status_verifikasi = 'Belum Terverifikasi')::int AS resep_belum_terverifikasi,
       (SELECT count(*) FROM katalog_frame WHERE stok <= $2)::int AS frame_stok_menipis`,
    [hariIni, STOK_MENIPIS]
  );
  return { ...r.rows[0], tanggal: hariIni, batas_stok_menipis: STOK_MENIPIS };
}

module.exports = { ringkasan };