// Uji Klaim Garansi, Dashboard Admin, dan filter daftar untuk dashboard.
// Server harus menyala dan akun demo sudah di-seed. Data uji dibuat lewat API lalu dibersihkan di akhir.
const pool = require('../src/db/pool');

const BASE = process.env.BASE_URL || 'http://localhost:3000/api';
let pass = 0;
let fail = 0;

async function call(method, path, body, token, form) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body && !form) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  return { status: res.status, json: await res.json() };
}
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'LULUS' : 'GAGAL'}  ${name}`);
}

// ---- SETUP: login dan pembuatan pesanan uji lewat API ----
let A;
let B;
let S;
let budiId;
let sitiId;
const made = { frames: [], reseps: [], orders: [] };
const RESEP = { tanggal_periksa: '2026-11-15', od_sph: -2.25, od_cyl: -0.75, od_axis: 180, os_sph: -2, os_cyl: -0.5, os_axis: 170, pd: 62 };

async function init() {
  const login = async (email, password) => (await call('POST', '/auth/login', { email, password })).json.data;
  const admin = await login('admin@opticpro.test', process.env.SEED_ADMIN_PASSWORD || 'Admin123');
  const budi = await login('budi@opticpro.test', process.env.SEED_CUSTOMER_PASSWORD || 'Customer123');
  const siti = await login('siti@opticpro.test', process.env.SEED_CUSTOMER_PASSWORD || 'Customer123');
  A = admin.accessToken;
  B = budi.accessToken;
  S = siti.accessToken;
  budiId = budi.user.id;
  sitiId = siti.user.id;
}
async function makeOrder() {
  const f = new FormData();
  const d = { merk: 'UjiKlm', nama_model: `UK-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, bahan: 'Plastik', jenis_bingkai: 'Full Rim', warna: 'Hitam', harga: '500000', stok: '5' };
  Object.entries(d).forEach(([k, v]) => f.append(k, v));
  const frameId = (await call('POST', '/frames', null, A, f)).json.data.id;
  const resepId = (await call('POST', '/resep', { ...RESEP, user_id: budiId }, A)).json.data.id;
  const orderId = (await call('POST', '/pesanan', { resep_id: resepId, frame_id: frameId, jenis_lensa: 'Single Vision', coating: 'Tanpa' }, B)).json.data.id;
  made.frames.push(frameId);
  made.reseps.push(resepId);
  made.orders.push(orderId);
  return orderId;
}
// Pesanan Selesai milik Budi; daysAgo = berapa hari lalu pesanan selesai (untuk menguji batas 30 hari)
async function makeSelesai(daysAgo = 0) {
  const id = await makeOrder();
  for (const status of ['Diproses', 'Siap Diambil', 'Selesai']) await call('PATCH', `/pesanan/${id}/status`, { status }, A);
  if (daysAgo) await pool.query('UPDATE pesanan_kacamata SET tanggal_selesai = now() - make_interval(days => $2) WHERE id = $1', [id, daysAgo]);
  return id;
}
const makePending = () => makeOrder(); // Menunggu Konfirmasi
async function cleanup() {
  if (made.orders.length) {
    await pool.query('DELETE FROM klaim_garansi WHERE pesanan_id = ANY($1)', [made.orders]);
    await pool.query('DELETE FROM pesanan_kacamata WHERE id = ANY($1)', [made.orders]);
  }
  for (const id of made.reseps) await call('DELETE', `/resep/${id}`, null, A);
  for (const id of made.frames) await call('DELETE', `/frames/${id}`, null, A);
}
// ---- AKHIR SETUP ----

const todayWib = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const klaim = (pesananId, over = {}) => ({ pesanan_id: pesananId, jenis_klaim: 'Kerusakan Frame', deskripsi: 'Engsel kiri patah saat dipakai', ...over });
const sqlCount = async (sql, params = []) => (await pool.query(sql, params)).rows[0].n;

(async () => {
  await init();
  let r;
  const oSelesai = await makeSelesai(0);
  const oLama = await makeSelesai(31);
  const oBatas = await makeSelesai(29);
  const oMenunggu = await makePending();

  console.log('--- Mengajukan klaim');
  r = await call('POST', '/klaim', klaim(oSelesai), A);
  check('admin mengajukan klaim -> 403', r.status === 403);
  r = await call('POST', '/klaim', klaim(oSelesai));
  check('tanpa token -> 401', r.status === 401);
  r = await call('POST', '/klaim', klaim(oSelesai), B);
  const k1 = r.json.data && r.json.data.id;
  check('customer mengajukan klaim -> 201, status Diajukan', r.status === 201 && r.json.data.status === 'Diajukan' && r.json.data.jenis_klaim === 'Kerusakan Frame');
  check('data gabungan: kode pesanan terisi', !!r.json.data.kode_pesanan);
  check('nama pelanggan dan tanggal klaim hari ini (WIB)', r.json.data.nama_pelanggan === 'Budi Santoso' && r.json.data.tanggal_klaim === todayWib());
  r = await call('POST', '/klaim', klaim(oSelesai, { jenis_klaim: 'Lensa Tergores', deskripsi: 'Lensa kanan tergores halus' }), B);
  const k2 = r.json.data && r.json.data.id;
  check('satu pesanan boleh punya lebih dari satu klaim', r.status === 201);
  r = await call('POST', '/klaim', klaim(oBatas, { jenis_klaim: 'Servis' }), B);
  const k3 = r.json.data && r.json.data.id;
  check('pesanan selesai 29 hari lalu masih dalam masa klaim -> 201', r.status === 201);
  r = await call('POST', '/klaim', klaim(oLama), B);
  check('pesanan selesai 31 hari lalu -> 400 (pesanan_id), masa klaim berakhir', r.status === 400 && /30 hari/.test(r.json.data.errors.pesanan_id));
  r = await call('POST', '/klaim', klaim(oMenunggu), B);
  check('pesanan belum Selesai -> 400 (pesanan_id)', r.status === 400 && /Selesai/.test(r.json.data.errors.pesanan_id));
  r = await call('POST', '/klaim', klaim(oSelesai), S);
  check('klaim atas pesanan milik orang lain -> 400 (pesanan_id)', r.status === 400 && r.json.data.errors.pesanan_id);
  r = await call('POST', '/klaim', klaim(999999), B);
  check('pesanan tidak ada -> 400 (pesanan_id)', r.status === 400 && r.json.data.errors.pesanan_id);
  const bad = [
    ['pesanan_id kosong', { pesanan_id: undefined }, 'pesanan_id'],
    ['jenis klaim tidak valid', { jenis_klaim: 'Hilang' }, 'jenis_klaim'],
    ['deskripsi kurang dari 10 karakter', { deskripsi: 'rusak' }, 'deskripsi'],
    ['deskripsi lebih dari 500 karakter', { deskripsi: 'x'.repeat(501) }, 'deskripsi'],
  ];
  for (const [nama, patch, field] of bad) {
    r = await call('POST', '/klaim', klaim(oSelesai, patch), B);
    check(`validasi: ${nama} -> 400 (${field})`, r.status === 400 && r.json.data.errors[field]);
  }

  console.log('--- Membaca dan mencari');
  r = await call('GET', '/klaim', null, B);
  check('customer hanya melihat klaim miliknya', r.status === 200 && r.json.data.items.length >= 3 && r.json.data.items.every((x) => x.user_id === budiId));
  r = await call('GET', '/klaim', null, S);
  check('customer lain tidak melihat klaim Budi', r.status === 200 && r.json.data.items.every((x) => x.user_id === sitiId));
  r = await call('GET', '/klaim', null, A);
  check('admin melihat semua klaim beserta nama pelanggan', r.status === 200 && r.json.data.items.some((x) => x.id === k1 && x.nama_pelanggan === 'Budi Santoso'));
  r = await call('GET', `/klaim/${k1}`, null, B);
  check('detail oleh pemilik -> 200', r.status === 200 && r.json.data.id === k1);
  r = await call('GET', `/klaim/${k1}`, null, S);
  check('detail oleh customer lain -> 403', r.status === 403);
  r = await call('GET', `/klaim/${k1}`, null, A);
  check('detail oleh admin -> 200', r.status === 200);
  r = await call('GET', '/klaim/999999', null, A);
  check('klaim tak ada -> 404', r.status === 404);
  r = await call('GET', '/klaim?q=Servis', null, B);
  check('cari berdasarkan jenis klaim', r.json.data.items.length >= 1 && r.json.data.items.every((x) => x.jenis_klaim === 'Servis'));
  r = await call('GET', '/klaim?q=Diajukan', null, B);
  check('cari berdasarkan status', r.json.data.items.length >= 3 && r.json.data.items.every((x) => x.status === 'Diajukan'));
  const kode = (await call('GET', `/klaim/${k3}`, null, B)).json.data.kode_pesanan;
  r = await call('GET', `/klaim?q=${encodeURIComponent(kode)}`, null, B);
  check('cari berdasarkan kode pesanan', r.json.data.items.length >= 1 && r.json.data.items.every((x) => x.kode_pesanan === kode));
  r = await call('GET', '/klaim?q=budi', null, A);
  check('admin mencari dengan nama pelanggan', r.json.data.items.length >= 3 && r.json.data.items.every((x) => x.nama_pelanggan === 'Budi Santoso'));
  r = await call('GET', '/klaim?q=siti', null, B);
  check('customer tidak dapat menelusuri lewat nama orang lain', r.status === 200 && r.json.data.items.length === 0);
  r = await call('GET', '/klaim?status=Diajukan&limit=1', null, A);
  check('filter status dan limit', r.json.data.limit === 1 && r.json.data.items.length === 1 && r.json.data.items[0].status === 'Diajukan');
  r = await call('GET', '/klaim?status=Ngawur', null, A);
  check('status filter tidak dikenal -> 400', r.status === 400);

  console.log('--- Mengubah klaim');
  r = await call('PUT', `/klaim/${k1}`, { jenis_klaim: 'Servis', deskripsi: 'Mohon dikencangkan kembali sekrupnya' }, B);
  check('customer mengubah klaim Diajukan -> 200', r.status === 200 && r.json.data.jenis_klaim === 'Servis' && r.json.data.deskripsi.startsWith('Mohon'));
  r = await call('PUT', `/klaim/${k1}`, { pesanan_id: oBatas, jenis_klaim: 'Servis', deskripsi: 'Pesanan tidak boleh berpindah' }, B);
  check('pesanan_id pada perubahan diabaikan', r.status === 200 && r.json.data.pesanan_id !== oBatas);
  r = await call('PUT', `/klaim/${k1}`, { jenis_klaim: 'Hilang', deskripsi: 'pendek' }, B);
  check('perubahan tidak valid -> 400', r.status === 400 && r.json.data.errors.jenis_klaim && r.json.data.errors.deskripsi);
  r = await call('PUT', `/klaim/${k1}`, { jenis_klaim: 'Servis', deskripsi: 'Diubah oleh orang lain' }, S);
  check('customer lain mengubah klaim -> 403', r.status === 403);
  r = await call('PUT', `/klaim/${k1}`, { jenis_klaim: 'Servis', deskripsi: 'Diubah oleh admin saja' }, A);
  check('admin mengubah isi klaim -> 403', r.status === 403);

  console.log('--- Alur status');
  r = await call('PATCH', `/klaim/${k2}/status`, { status: 'Disetujui' }, B);
  check('customer mengubah status -> 403', r.status === 403);
  r = await call('PATCH', `/klaim/${k2}/status`, { status: 'Ngawur' }, A);
  check('status tidak dikenal -> 400', r.status === 400);
  r = await call('PATCH', `/klaim/${k2}/status`, { status: 'Selesai' }, A);
  check('lompat dari Diajukan ke Selesai -> 409', r.status === 409);
  r = await call('PATCH', `/klaim/${k2}/status`, { status: 'Ditolak' }, A);
  check('menolak tanpa alasan -> 400 (catatan_admin)', r.status === 400 && r.json.data.errors.catatan_admin);
  r = await call('PATCH', `/klaim/${k2}/status`, { status: 'Ditolak', catatan_admin: 'Kerusakan akibat pemakaian' }, A);
  check('menolak dengan alasan -> Ditolak + catatan_admin', r.status === 200 && r.json.data.status === 'Ditolak' && r.json.data.catatan_admin === 'Kerusakan akibat pemakaian');
  r = await call('PATCH', `/klaim/${k2}/status`, { status: 'Disetujui' }, A);
  check('klaim Ditolak tidak dapat disetujui -> 409', r.status === 409);
  r = await call('PATCH', `/klaim/${k1}/status`, { status: 'Disetujui', catatan_admin: 'Silakan bawa kacamata ke toko' }, A);
  check('admin menyetujui (catatan opsional tersimpan)', r.status === 200 && r.json.data.status === 'Disetujui' && r.json.data.catatan_admin === 'Silakan bawa kacamata ke toko');
  r = await call('PUT', `/klaim/${k1}`, { jenis_klaim: 'Servis', deskripsi: 'Diubah setelah disetujui oleh pemilik' }, B);
  check('ubah klaim setelah Disetujui -> 409', r.status === 409);
  r = await call('DELETE', `/klaim/${k1}`, null, B);
  check('hapus klaim Disetujui -> 409', r.status === 409);
  r = await call('PATCH', `/klaim/${k1}/status`, { status: 'Selesai' }, A);
  check('admin: Disetujui -> Selesai', r.status === 200 && r.json.data.status === 'Selesai');
  r = await call('PATCH', `/klaim/${k1}/status`, { status: 'Ditolak', catatan_admin: 'x' }, A);
  check('mengubah klaim Selesai -> 409', r.status === 409);
  r = await call('DELETE', `/klaim/${k1}`, null, A);
  check('hapus klaim Selesai -> 409', r.status === 409);

  console.log('--- Menghapus klaim');
  r = await call('DELETE', `/klaim/${k2}`, null, S);
  check('customer lain menghapus klaim orang -> 403', r.status === 403);
  r = await call('DELETE', `/klaim/${k2}`, null, B);
  check('hapus klaim Ditolak oleh pemilik -> 200', r.status === 200);
  r = await call('GET', `/klaim/${k2}`, null, A);
  check('klaim terhapus -> 404', r.status === 404);
  r = await call('DELETE', `/klaim/${k3}`, null, B);
  check('hapus klaim Diajukan oleh pemilik -> 200', r.status === 200);
  r = await call('POST', '/klaim', klaim(oSelesai, { deskripsi: 'Klaim yang akan dihapus admin' }), B);
  const k4 = r.json.data && r.json.data.id;
  r = await call('DELETE', `/klaim/${k4}`, null, A);
  check('admin menghapus klaim Diajukan -> 200', r.status === 200);

  console.log('--- Dashboard dan filter daftar');
  r = await call('GET', '/admin/ringkasan');
  check('ringkasan tanpa token -> 401', r.status === 401);
  r = await call('GET', '/admin/ringkasan', null, B);
  check('ringkasan oleh customer -> 403', r.status === 403);
  await call('POST', '/klaim', klaim(oSelesai, { deskripsi: 'Klaim pending untuk dihitung dashboard' }), B);
  r = await call('GET', '/admin/ringkasan', null, A);
  const d = r.json.data;
  const keys = ['pesanan_menunggu', 'pesanan_diproses', 'pesanan_siap_diambil', 'jadwal_hari_ini', 'klaim_diajukan', 'resep_belum_terverifikasi', 'frame_stok_menipis'];
  check('ringkasan admin -> 200 dengan semua angka', r.status === 200 && keys.every((key) => Number.isInteger(d[key])));
  check(
    'angka pesanan sesuai isi database',
    d.pesanan_menunggu === (await sqlCount("SELECT count(*)::int AS n FROM pesanan_kacamata WHERE status_pengerjaan='Menunggu Konfirmasi'")) &&
      d.pesanan_diproses === (await sqlCount("SELECT count(*)::int AS n FROM pesanan_kacamata WHERE status_pengerjaan='Diproses'")) &&
      d.pesanan_siap_diambil === (await sqlCount("SELECT count(*)::int AS n FROM pesanan_kacamata WHERE status_pengerjaan='Siap Diambil'"))
  );
  check(
    'angka klaim, resep, jadwal, dan stok sesuai isi database',
    d.klaim_diajukan === (await sqlCount("SELECT count(*)::int AS n FROM klaim_garansi WHERE status='Diajukan'")) &&
      d.resep_belum_terverifikasi === (await sqlCount("SELECT count(*)::int AS n FROM resep_lensa WHERE status_verifikasi='Belum Terverifikasi'")) &&
      d.jadwal_hari_ini === (await sqlCount("SELECT count(*)::int AS n FROM jadwal_kunjungan WHERE tanggal=$1 AND status IN ('Menunggu','Dikonfirmasi')", [todayWib()])) &&
      d.frame_stok_menipis === (await sqlCount('SELECT count(*)::int AS n FROM katalog_frame WHERE stok <= $1', [d.batas_stok_menipis]))
  );
  check('klaim Diajukan yang baru ikut terhitung', d.klaim_diajukan >= 1);
  r = await call('GET', '/frames?stok_maks=3', null, A);
  check('filter frame stok menipis: semua stok <= 3 dan jumlahnya sama dengan kartu dashboard', r.status === 200 && r.json.data.items.every((x) => x.stok <= 3) && r.json.data.total === d.frame_stok_menipis);
  r = await call('GET', '/frames?stok_maks=abc', null, A);
  check('stok_maks bukan angka -> 400', r.status === 400);
  r = await call('GET', '/resep?status=Belum%20Terverifikasi', null, A);
  check('filter resep Belum Terverifikasi: jumlahnya sama dengan kartu dashboard', r.status === 200 && r.json.data.items.every((x) => x.status_verifikasi === 'Belum Terverifikasi') && r.json.data.total === d.resep_belum_terverifikasi);
  r = await call('GET', '/resep?status=Ngawur', null, A);
  check('status resep tidak dikenal -> 400', r.status === 400);

  await cleanup();
  console.log('');
  console.log(`${pass} lulus, ${fail} gagal`);
  await pool.end();
  process.exit(fail ? 1 : 0);
})().catch(async (e) => {
  console.error('Uji berhenti:', e.message);
  await cleanup().catch(() => {});
  await pool.end();
  process.exit(1);
});