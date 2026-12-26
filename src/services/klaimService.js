const pool = require('../db/pool');
const HttpError = require('../utils/httpError');
const { likePattern } = require('../utils/params');
const { wibNow } = require('../utils/wib');
const { MASA_GARANSI_HARI } = require('../config/garansi');
const { validateKlaim } = require('../validators/klaim');

const STATUS = ['Diajukan', 'Disetujui', 'Ditolak', 'Selesai'];
// REQ-KLM-03
const NEXT = { Diajukan: ['Disetujui', 'Ditolak'], Disetujui: ['Selesai'], Ditolak: [], Selesai: [] };

const BASE = `
  SELECT k.*, p.kode_pesanan, p.tanggal_selesai AS pesanan_selesai, u.nama_lengkap AS nama_pelanggan
  FROM klaim_garansi k
  JOIN pesanan_kacamata p ON p.id = k.pesanan_id
  JOIN users u ON u.id = k.user_id`;

const isAdmin = (user) => user.role === 'ADMIN';

async function loadOr404(id) {
  const r = await pool.query(`${BASE} WHERE k.id = $1`, [id]);
  if (!r.rows[0]) throw new HttpError(404, 'Klaim tidak ditemukan');
  return r.rows[0];
}

const assertOwnerOrAdmin = (user, k) => {
  if (!isAdmin(user) && k.user_id !== user.id) throw new HttpError(403, 'Anda tidak memiliki akses');
};

// REQ-KLM-06
async function list(user, { q, status, page, limit, offset }) {
  const params = [];
  const conds = [];
  if (!isAdmin(user)) { params.push(user.id); conds.push(`k.user_id = $${params.length}`); }
  if (q && String(q).trim()) {
    params.push(likePattern(q));
    const n = params.length;
    conds.push(
      isAdmin(user)
        ? `(k.jenis_klaim ILIKE $${n} OR k.status ILIKE $${n} OR p.kode_pesanan ILIKE $${n} OR u.nama_lengkap ILIKE $${n})`
        : `(k.jenis_klaim ILIKE $${n} OR k.status ILIKE $${n} OR p.kode_pesanan ILIKE $${n})`
    );
  }
  if (status) {
    if (!STATUS.includes(status)) throw new HttpError(400, 'Data tidak valid', { status: 'Status tidak dikenal' });
    params.push(status);
    conds.push(`k.status = $${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const from = 'FROM klaim_garansi k JOIN pesanan_kacamata p ON p.id = k.pesanan_id JOIN users u ON u.id = k.user_id';
  const total = (await pool.query(`SELECT count(*)::int AS n ${from} ${where}`, params)).rows[0].n;
  const items = (
    await pool.query(`${BASE} ${where} ORDER BY k.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, limit, offset])
  ).rows;
  return { items, page, limit, total };
}

async function getById(user, id) {
  const k = await loadOr404(id);
  assertOwnerOrAdmin(user, k);
  return k;
}

// REQ-KLM-01: pesanan milik pemohon, berstatus Selesai, dan paling lama 30 hari sejak selesai.
// Batas hari dihitung di SQL (now() - tanggal_selesai) agar tidak bergantung zona waktu server aplikasi.
async function create(user, body) {
  const { errors, value } = validateKlaim(body, true);
  if (Object.keys(errors).length) throw new HttpError(400, 'Data tidak valid', errors);
  const r = await pool.query(
    `SELECT status_pengerjaan,
            (tanggal_selesai IS NOT NULL AND now() - tanggal_selesai <= make_interval(days => $3)) AS dalam_garansi
     FROM pesanan_kacamata WHERE id = $1 AND user_id = $2`,
    [value.pesanan_id, user.id, MASA_GARANSI_HARI]
  );
  const p = r.rows[0];
  const refuse = (msg) => new HttpError(400, 'Data tidak valid', { pesanan_id: msg });
  if (!p) throw refuse('Pilih pesanan Anda yang sudah Selesai');
  if (p.status_pengerjaan !== 'Selesai') throw refuse('Klaim hanya untuk pesanan berstatus Selesai');
  if (!p.dalam_garansi) throw refuse(`Masa klaim ${MASA_GARANSI_HARI} hari sejak pesanan selesai telah berakhir`);
  const ins = await pool.query(
    `INSERT INTO klaim_garansi (user_id, pesanan_id, jenis_klaim, deskripsi, tanggal_klaim)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [user.id, value.pesanan_id, value.jenis_klaim, value.deskripsi, wibNow().date]
  );
  return loadOr404(ins.rows[0].id);
}

// REQ-KLM-04: hanya pemilik, hanya saat Diajukan (UPDATE bersyarat = pemeriksaan dan perubahan satu langkah)
async function update(user, id, body) {
  const { errors, value } = validateKlaim(body, false);
  if (Object.keys(errors).length) throw new HttpError(400, 'Data tidak valid', errors);
  const r = await pool.query(
    `UPDATE klaim_garansi SET jenis_klaim = $1, deskripsi = $2
     WHERE id = $3 AND user_id = $4 AND status = 'Diajukan' RETURNING id`,
    [value.jenis_klaim, value.deskripsi, id, user.id]
  );
  if (!r.rowCount) {
    const k = await loadOr404(id);
    if (k.user_id !== user.id) throw new HttpError(403, 'Anda tidak memiliki akses');
    throw new HttpError(409, 'Klaim hanya dapat diubah saat Diajukan');
  }
  return loadOr404(id);
}

// REQ-KLM-03 (hanya ADMIN, dijaga di route)
async function changeStatus(id, body) {
  const status = body.status;
  const catatan = String(body.catatan_admin ?? '').trim();
  if (!STATUS.includes(status)) throw new HttpError(400, 'Data tidak valid', { status: `Status harus salah satu dari: ${STATUS.join(', ')}` });
  if (catatan.length > 300) throw new HttpError(400, 'Data tidak valid', { catatan_admin: 'Catatan maksimal 300 karakter' });
  const k = await loadOr404(id);
  if (!NEXT[k.status].includes(status)) throw new HttpError(409, `Status tidak dapat diubah dari ${k.status} ke ${status}`);
  if (status === 'Ditolak' && !catatan) throw new HttpError(400, 'Data tidak valid', { catatan_admin: 'Alasan penolakan wajib diisi' });
  const r = await pool.query(
    `UPDATE klaim_garansi SET status = $1::text, catatan_admin = COALESCE($2::text, catatan_admin)
     WHERE id = $3 AND status = $4::text RETURNING id`,
    [status, catatan || null, id, k.status]
  );
  if (!r.rowCount) throw new HttpError(409, 'Status klaim sudah berubah, muat ulang');
  return loadOr404(id);
}

// REQ-KLM-07
async function remove(user, id) {
  const k = await loadOr404(id);
  assertOwnerOrAdmin(user, k);
  const r = await pool.query("DELETE FROM klaim_garansi WHERE id = $1 AND status IN ('Diajukan','Ditolak') RETURNING id", [id]);
  if (!r.rowCount) throw new HttpError(409, 'Klaim hanya dapat dihapus saat Diajukan atau Ditolak');
}

module.exports = { list, getById, create, update, changeStatus, remove };