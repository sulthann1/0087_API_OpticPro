const JENIS_KLAIM = ['Kerusakan Frame', 'Lensa Tergores', 'Servis'];

const wholePositive = (v) => (/^[0-9]{1,9}$/.test(String(v ?? '').trim()) && Number(v) > 0 ? Number(v) : null);

// REQ-KLM-02. needPesanan = true saat membuat; saat mengubah, pesanan tidak boleh diganti
function validateKlaim(b, needPesanan) {
  const e = {};
  let pesananId = null;
  if (needPesanan) {
    pesananId = wholePositive(b.pesanan_id);
    if (pesananId === null) e.pesanan_id = 'Pilih pesanan';
  }
  const jenis = String(b.jenis_klaim ?? '').trim();
  if (!JENIS_KLAIM.includes(jenis)) e.jenis_klaim = `Jenis klaim harus salah satu dari: ${JENIS_KLAIM.join(', ')}`;
  const deskripsi = String(b.deskripsi ?? '').trim();
  if (deskripsi.length < 10 || deskripsi.length > 500) e.deskripsi = 'Deskripsi wajib 10 sampai 500 karakter';
  return { errors: e, value: { pesanan_id: pesananId, jenis_klaim: jenis, deskripsi } };
}

module.exports = { JENIS_KLAIM, validateKlaim };