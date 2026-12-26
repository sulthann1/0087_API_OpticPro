# OpticPro

Aplikasi manajemen rekam ukuran resep lensa dan pesanan kacamata custom untuk toko optik lokal. Project Akhir Pengembangan Aplikasi Mobile 2026 (Universitas Muhammadiyah Yogyakarta).

- **Penulis:** Sulthan Awaliya Firmansyah (NIM 20240140087)
- **Android:** Kotlin, Jetpack Compose, MVVM, Navigation Compose, Hilt, Retrofit
- **Backend:** Node.js + Express, JWT (access + refresh token)
- **Database:** PostgreSQL (Supabase), tanpa Room
- **Dokumen:** SRS (`docs/`)

## Struktur

```text
backend/   REST API (Express) + skema dan seed database
android/   Aplikasi Android (Jetpack Compose)
docs/      SRS
postman/   Koleksi Postman
```

## Akun Demo (setelah `npm run db:seed`)

| Peran | Email | Password |
| :--- | :--- | :--- |
| `ADMIN` | `admin@opticpro.test` | `Admin123` |
| `CUSTOMER` | `budi@opticpro.test` | `Customer123` |
| `CUSTOMER` | `siti@opticpro.test` | `Customer123` |

## Menjalankan Backend

```bash
cd backend
cp .env.example .env        # isi DATABASE_URL (Supabase) dan rahasia JWT
npm install
npm run db:init             # membuat tabel
npm run db:seed             # akun demo
npm start                   # http://localhost:3000/api
npm run test:smoke          # uji alur autentikasi (server harus berjalan)
```

## Menjalankan Aplikasi Android

Lihat `android/SETUP.md`.

## Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan proyek **OpticPro** berdasarkan riwayat git commit:

### 📅 Minggu 1 (23–24 November 2026)
- **Inisialisasi & Database** ( `d2d7d2a` , `c0c2674` , `4ec4e23` , `35a3548` , `f3ad923` ): Setup repo, server Express dan endpoint health, koneksi PostgreSQL Supabase, skema database, skrip init, format respons, dan penanganan error.
- **Autentikasi Backend** ( `e0ed99f` , `7175e30` , `d51b399` , `bc470e6` ): Endpoint register, login dan penerbitan JWT, refresh token, logout, otorisasi peran, seed akun demo, dan smoke test auth.
- **Setup & Autentikasi Android** ( `d28eab3` , `4264c51` , `4f129a9` , `b67b0ab` , `a85f575` , `d600425` , `a3b754c` ): Proyek Compose dasar, Hilt/Retrofit/DataStore/Tink, konfigurasi jaringan, token terenkripsi, interceptor dan refresh otomatis, `AuthRepository`, validator, serta layar login dan register.
- **Dokumentasi** ( `cb8a9e3` , `1b5eaff` , `0b8bd26` ): Pembuatan README, pembaruan progres minggu 1, dan kelengkapan file pendukung.

### 📅 Minggu 2 (30 November–2 Desember 2026)
- **Katalog Frame & Resep Lensa (Backend)** ( `22a8afe` , `8e62bc2` , `9402990` , `270d911` , `44a5a29` , `bd1eb5b` , `d6a2c78` ): Konfigurasi Supabase Storage dan multer, util paginasi/id/tipe data, unggah foto, CRUDS katalog frame, CRUDS resep lensa, seed contoh, dan smoke test.
- **Katalog Frame (Android)** ( `bc93cfd` , `47cb248` , `9c175f5` , `b51d564` , `bfc711e` , `0f3a581` , `1971043` , `f2afd28` ): Model dan API frame, repository dengan kompresi foto, komponen loading/error/kosong, daftar frame dengan pencarian dan paginasi, detail frame, form unggah foto, navigasi per peran, dan merge PR #1.
- **Resep Lensa (Android)** ( `be38422` , `3cf049c` , `c537aed` , `1bfff4f` , `5fdb02f` , `9af2b16` , `eda6411` ): Model dan API resep, repository dengan format ukuran, daftar resep, detail dan verifikasi, form resep, navigasi per peran, dan merge PR #2.

### 📅 Minggu 3 (10–12 Desember 2026)
- **Manajemen Pesanan (Backend)** ( `1837101` , `a3449b7` , `0232253` , `07d0957` , `0cc4303` ): Harga lensa dan validasi pesanan, logika stok atomik, endpoint pesanan, seed pesanan contoh, dan smoke test pesanan.
- **Manajemen Pesanan (Android)** ( `ecbdc96` , `12c783c` , `10ebb46` , `c8c3ffd` , `97e2717` , `73b78bf` , `6259177` ): Model dan API pesanan, repository, logika status dan perkiraan harga, daftar dengan filter status, detail/status/pembayaran, form pesanan, dan navigasi per peran.

### 📅 Minggu 4 (17 Desember 2026)
- **Jadwal Kunjungan (Backend)** ( `9f88c70` , `ff62e37` , `f5d8f6f` , `f73cf5a` ): Validasi jadwal kunjungan, logika jadwal dan slot, endpoint jadwal, serta smoke test jadwal.
- **PDF & File Tersimpan (Android)** ( `2fa7353` , `fac8f46` , `d442cfc` , `727fd11` , `db1947b` ): Konfigurasi penyimpanan file, pembuat PDF kartu resep dan nota, komponen simpan/buka PDF, unduh kartu resep dan nota, serta layar file tersimpan.
- **Jadwal Kunjungan (Android)** ( `f6c0f2a` , `dd9abc4` , `ac7f0e9` , `469eed1` , `fcd5fa3` , `4ef7945` , `238367b` ): Model dan API jadwal, repository, logika jadwal dan tanggal cepat, daftar dengan filter status, detail dan aksi admin, form dengan pilihan slot, serta navigasi per peran.

### 📅 Minggu 5 (26 Desember 2026)
- **Klaim Garansi & Dashboard (Backend — `0087_API_OpticPro`, branch `feature/klaim-dashboard`)** ( `623a56a` , `55ba298` , `ea421c8` , `d94700b` , `4bcc5b9` , `8e64ff0` ): Validasi klaim garansi, logika klaim, endpoint klaim, endpoint ringkasan dashboard, filter stok menipis dan status resep, serta smoke test klaim dan dashboard.

### 📅 Minggu 6 (27 Desember 2026–2 Januari 2027)
- **Finalisasi & Pengumpulan** (⬜ *berjalan*): Perapian, pengujian alur lengkap, pembaruan README, build APK, dan latihan presentasi (batas pengumpulan 3 Januari 2027).

## Status Fitur (sesuai SRS)

| Fitur | Kode | Status |
| :--- | :---: | :--- |
| Autentikasi dan sesi (JWT) | `AUTH` | ✅ backend dan Android selesai |
| Otorisasi berbasis peran | `AUTHZ` | ✅ backend dan Android selesai |
| Katalog Frame | `FRM` | ✅ backend dan Android selesai |
| Resep Lensa | `RSP` | ✅ backend dan Android selesai |
| Pesanan Kacamata | `PSN` | ✅ backend dan Android selesai |
| Jadwal Kunjungan | `JDW` | ✅ backend dan Android selesai |
| File lokal (PDF) | `FIL` | ✅ Android selesai (kartu resep & nota) |
| Klaim Garansi | `KLM` | 🟨 backend selesai (`8e64ff0`), Android belum |
| Dashboard Admin | `DSH` | 🟨 backend selesai (`d94700b`, `4bcc5b9`), Android belum |
