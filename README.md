# SIM Layanan Psikologi AROFTA PADC

Sistem Informasi Manajemen Layanan Psikologi Berbasis Web pada AROFTA PADC (Psychological Assessment and Development Center, Kartasura, Sukoharjo). Proyek Capstone Informatika UMY.

- `backend/`: REST API Node.js + Express + Sequelize + MySQL (detail teknis di [backend/README.md](backend/README.md))
- `frontend/`: Next.js 15 (App Router) + Tailwind CSS (detail di [frontend/README.md](frontend/README.md))

Panduan di bawah untuk anggota tim yang ingin menjalankan dan mencoba aplikasi di laptop sendiri. Setiap laptop memakai database sendiri, jadi data yang kamu buat tidak tercampur dengan data teman.

## Ringkasan fitur

| Role | Fitur |
|---|---|
| Pengunjung | Beranda, daftar layanan dan harga, tim psikolog (foto, profil, ulasan), jadwal tersedia, panduan pemesanan, kebijakan privasi, persetujuan layanan |
| Klien | Daftar (email atau Google), multi-profil (diri sendiri dan anak), formulir data diri dan keluarga, pesan Tes atau Konsultasi, konfirmasi pesanan lewat WhatsApp, unggah hasil tes, daftar pesanan, unduh laporan PDF, ulasan, notifikasi |
| Psikolog | Kalender dan slot jadwal per jam, daftar sesi, mulai dan selesaikan sesi, catatan klinis (anamnesis, observasi, SOAP), laporan hasil dari template, fee, ulasan, profil dan foto |
| Admin | Dashboard, kalender, sesi dan pesanan, tandai pembayaran Lunas, ubah nominal, tandai link tes terkirim, jadwal ulang atau ganti psikolog, batalkan pesanan, booking mendesak (walk-in), data klien, psikolog, layanan dan tarif fee, template laporan, fee psikolog, keuangan, ulasan, pengaturan |
| Super Admin | Semua hak Admin, ditambah kelola akun, audit log, dan backup |

## Alur layanan

Ada dua jenis layanan. Klien wajib membaca panduan pemesanan (centang setiap kali memesan) dan melengkapi formulir data diri serta data ayah atau ibu sebelum memesan. Nomor rekening tidak ditampilkan di website; pembayaran diatur lewat WhatsApp admin.

**Tes asesmen** (dikerjakan di aplikasi tes pihak ketiga, tanpa jadwal dan psikolog)

1. Klien memilih tes dan profil yang dites, lalu menekan Pesan dan mengonfirmasi.
2. WhatsApp admin terbuka dengan pesan pesanan yang sudah terisi. Admin membalas dengan nomor rekening, klien mengirim bukti transfer.
3. Admin menandai pembayaran **Lunas** di web.
4. Admin mengirim link tes dan kode token lewat WhatsApp, lalu menekan **Link dan token sudah dikirim**. Pesanan berstatus Selesai.

**Konsultasi** (bersama psikolog, slot per jam 08.00 sampai 17.00 WIB)

1. Psikolog membuat slot jadwal per jam.
2. Klien memilih layanan konsultasi, jenis sesi (online atau tatap muka), tanggal, jam, dan psikolog. Bila terkait hasil tes, klien wajib mengunggah file hasil tes (PDF, PNG, JPG, DOC, DOCX, maksimal 5 MB). Pemesanan paling lambat 3 jam sebelum jadwal.
3. Konfirmasi dan pembayaran lewat WhatsApp seperti alur tes, lalu admin menandai **Lunas**.
4. Admin mengirim tautan Zoom atau lokasi sesi lewat WhatsApp.
5. Psikolog memulai sesi (paling cepat 1 jam sebelum jadwal), mengisi catatan klinis, menyelesaikan sesi (fee psikolog tercatat otomatis), lalu menyusun dan memfinalisasi laporan.
6. Klien mengunduh laporan PDF dan memberi ulasan.

Aturan lain: maksimal 5 pesanan belum dibayar per akun, pesanan yang belum Lunas sampai batas bayar dibatalkan otomatis, tidak ada penolakan pembayaran di web (kekurangan transfer diselesaikan di WhatsApp), dan file hasil tes hanya bisa diunduh klien pemilik, psikolog yang menangani, dan admin.

---

## 1. Yang perlu dipasang

| Aplikasi | Versi | Keterangan |
|---|---|---|
| [Git](https://git-scm.com/downloads) | terbaru | untuk mengambil kode |
| [Node.js](https://nodejs.org/) | 20 atau lebih baru (pilih LTS) | cek dengan `node -v` |
| [MySQL Server + MySQL Workbench](https://dev.mysql.com/downloads/installer/) | 8.x | catat **port** dan **password root** saat instalasi |
| [LibreOffice](https://www.libreoffice.org/download/) | opsional | agar laporan hasil keluar sebagai PDF; tanpa ini laporan berupa file Word (.docx) |

## 2. Ambil kode

```bash
git clone <alamat-repository>
cd arofta-padc
```

## 3. Siapkan database

Buka MySQL Workbench, masuk ke koneksi lokal (user root), lalu jalankan:

```sql
CREATE DATABASE arofta_padc CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE arofta_padc_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'arofta_app'@'localhost' IDENTIFIED BY 'PasswordKamuSendiri1';
GRANT ALL PRIVILEGES ON arofta_padc.* TO 'arofta_app'@'localhost';
GRANT ALL PRIVILEGES ON arofta_padc_test.* TO 'arofta_app'@'localhost';
FLUSH PRIVILEGES;
```

Ganti `PasswordKamuSendiri1` dengan password pilihanmu.

## 4. Jalankan backend

```bash
cd backend
npm install
copy .env.example .env
```

(Di Mac/Linux pakai `cp .env.example .env`.)

Buka `backend/.env`, lalu isi minimal bagian berikut:

| Kunci | Isi |
|---|---|
| `DB_PORT` | port MySQL kamu (biasanya `3306`) |
| `DB_PASSWORD` | password `arofta_app` dari langkah 3, **apit dengan tanda kutip**, contoh `DB_PASSWORD="PasswordKamuSendiri1"` |
| `JWT_SECRET` | teks acak panjang, buat dengan perintah di bawah |
| `SEED_SUPERADMIN_PASSWORD` | password untuk akun Super Admin, contoh `"SuperAdmin123"` |
| `SEED_DUMMY_DATA` | `true` (membuat akun dan jadwal contoh untuk mencoba) |
| `SOFFICE_PATH` | Windows: `"C:\Program Files\LibreOffice\program\soffice.exe"`; kosongkan bila tidak memasang LibreOffice |

Membuat `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Bagian **Login dengan Google** dan **Email (SMTP)** boleh dikosongkan:
- Tanpa Google: tombol "Masuk dengan Google" tidak muncul, login memakai email dan password.
- Tanpa SMTP: email (misalnya tautan lupa password) tidak dikirim, tetapi isinya dan tautannya dicetak di terminal backend.

Lalu buat tabel, data awal, dan jalankan:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Backend berjalan bila terminal menampilkan "Terhubung ke database" dan server di port 5000. Biarkan terminal ini tetap terbuka.

## 5. Jalankan frontend

Buka terminal **kedua**:

```bash
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Isi bawaan `.env.local` sudah cocok untuk laptop, tidak perlu diubah. Setelah muncul "Ready", buka **http://localhost:3000**.

## 6. Akun untuk mencoba

Semua akun contoh memakai password `Password123`:

| Role | Email |
|---|---|
| Admin | `admin@arofta.id` |
| Psikolog | `psikolog1@arofta.id`, `psikolog2@arofta.id` |
| Klien | `klien1@mail.com`, `klien2@mail.com` |
| Super Admin | `superadmin@arofta.id` (password dari `SEED_SUPERADMIN_PASSWORD`) |

Semua role masuk lewat halaman yang sama: http://localhost:3000/masuk. Kamu juga bisa mendaftar akun klien baru di http://localhost:3000/daftar.

Skenario lengkap ada di bagian [10. Skenario pengujian](#10-skenario-pengujian-black-box). Tombol WhatsApp membuka chat ke nomor di menu Pengaturan admin; ganti dengan nomormu sendiri bila ingin mencoba.

## 7. Mencoba login Google dan email sungguhan (opsional)

1. Minta `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` ke Irza lewat **pesan pribadi**, jangan di grup atau di repository. Isi di `backend/.env`.
2. Minta Irza menambahkan Gmail kamu ke daftar **Test users** di Google Cloud. Selama aplikasi Google masih status Testing, hanya email di daftar itu yang bisa login.
3. Untuk email sungguhan, buat App Password dari Gmail kamu sendiri (Akun Google, Keamanan, Verifikasi 2 Langkah, Sandi aplikasi), lalu isi `SMTP_*` dan `MAIL_FROM` sesuai contoh di `.env.example`.
4. Hentikan backend (Ctrl+C), lalu jalankan lagi `npm run dev`.

## 8. Masalah yang sering muncul

| Pesan / gejala | Penyebab dan solusi |
|---|---|
| `Konfigurasi .env wajib diisi: ...` | Kunci tersebut masih kosong di `backend/.env` |
| `Access denied for user 'arofta_app'` | Password di `.env` tidak sama dengan langkah 3, atau lupa tanda kutip |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL belum jalan, atau `DB_PORT` tidak sesuai port MySQL kamu |
| `EADDRINUSE :::5000` / `:3000` | Port dipakai program lain atau backend/frontend sudah berjalan di terminal lain; tutup yang lama |
| Halaman terbuka tetapi data tidak muncul | Backend belum berjalan; cek terminal pertama |
| Laporan keluar sebagai .docx, bukan PDF | LibreOffice belum terpasang atau `SOFFICE_PATH` salah |

**Jangan** menjalankan `npm run db:reset` kecuali memang ingin menghapus semua data dan mengulang dari awal. Untuk perubahan struktur database dari kode terbaru cukup `npm run db:migrate`.

## 9. Mengambil pembaruan kode

```bash
git pull
cd backend && npm install && npm run db:migrate
cd ../frontend && npm install
```

Lalu jalankan ulang backend dan frontend.

## 10. Skenario pengujian (black-box)

Skenario berikut dipakai untuk menguji aplikasi dari sisi pengguna. Kolom **Hasil** diisi saat pengujian (Sesuai / Tidak sesuai). Sebelum mulai: psikolog membuat slot jadwal (menu Kalender, Buat jadwal berulang), dan klien melengkapi formulir.

### A. Autentikasi dan akun

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| BB-01 | Daftar akun klien | Buka /daftar, isi data, centang Kebijakan Privasi, kirim | Akun dibuat dan masuk ke dashboard klien | |
| BB-02 | Daftar tanpa menyetujui privasi | Isi form daftar tanpa centang Kebijakan Privasi | Tidak bisa dikirim, muncul pesan wajib | |
| BB-03 | Login benar | Masuk dengan email dan password benar | Diarahkan ke dashboard sesuai role | |
| BB-04 | Login salah 5 kali | Masukkan password salah 5 kali | Akun terkunci sementara 15 menit | |
| BB-05 | Login Google | Klik Masuk dengan Google (email terdaftar sebagai Test user) | Berhasil masuk; akun lama dengan email sama tertaut | |
| BB-06 | Lupa password | Minta reset di /lupa-password, buka tautan email, isi password baru | Password berubah dan bisa login dengan password baru; email yang belum terdaftar mendapat pesan "Email ini belum terdaftar" | |
| BB-07 | Akses tanpa hak | Klien membuka URL /admin | Ditolak dan diarahkan keluar dari halaman admin | |

### B. Layanan (Admin)

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| BB-08 | Daftar layanan | Buka menu Layanan | Tabel dengan kolom Jenis layanan, total data, dan pagination 10 baris | |
| BB-09 | Filter jenis | Pilih filter Tes asesmen lalu Konsultasi | Daftar tersaring sesuai jenis | |
| BB-10 | Tambah layanan Tes | Tambah layanan, jenis Tes asesmen, isi harga, Simpan | Isian durasi, template, dan fee tersembunyi; kembali ke daftar dengan notifikasi | |
| BB-11 | Ubah layanan dan tarif fee | Buka layanan Konsultasi, ubah harga dan komponen fee, Simpan | Satu tombol menyimpan keduanya; kembali ke daftar | |
| BB-12 | Kunci jenis layanan | Ubah jenis layanan yang sudah pernah dipesan | Ditolak, tetap di form | |
| BB-13 | Hapus layanan | Hapus layanan yang belum pernah dipesan | Terhapus dan kembali ke daftar | |

### C. Formulir klien

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| BB-14 | Profil dewasa | Buka profil Diri Sendiri | Tab Data, Keluarga, Kegiatan | |
| BB-15 | Kolom wajib kosong | Kosongkan kolom bertanda *, Simpan | Ditolak dengan pesan kolom wajib | |
| BB-16 | Data keluarga minimal | Tambah Ayah hanya dengan nama | Tersimpan | |
| BB-17 | Profil anak | Tambah profil anak lalu buka | Tab Data anak, Orang tua, Saudara, Serumah; kolom khusus dewasa tidak muncul | |
| BB-18 | Pesan dengan formulir belum lengkap | Hapus data ayah/ibu atau sekolah anak, lalu pesan layanan | Ditolak dengan pesan dan tautan Lengkapi sekarang | |

### D. Panduan dan pemesanan

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| BB-19 | Halaman panduan | Buka menu Cara memesan | Panduan umum, alur tes, dan alur konsultasi tampil | |
| BB-20 | Wajib baca panduan | Buka Pesan layanan | Hanya panduan yang tampil; langkah lain terbuka setelah dicentang | |
| BB-21 | Centang ulang | Pindah menu lalu kembali ke Pesan layanan | Centang kosong lagi | |
| BB-22 | Bulan tanpa slot | Pilih Konsultasi saat bulan berjalan tidak punya slot | Kalender membuka bulan pertama yang punya slot, atau muncul pesan beserta tautan WhatsApp | |
| BB-23 | Pilih slot | Klik tanggal yang punya slot | Daftar jam 08.00 sampai 16.00 beserta psikolog | |
| BB-24 | Batas 3 jam | Coba memesan slot yang mulai kurang dari 3 jam lagi | Slot tidak tersedia untuk dipesan | |
| BB-25 | Kotak konfirmasi | Lengkapi pesanan lalu klik Pesan | Ringkasan pesanan tampil; di luar 08.00 sampai 17.00 WIB ada catatan admin mungkin lambat membalas | |
| BB-26 | Batas 5 pesanan | Pesan saat sudah punya 5 pesanan belum dibayar | Ditolak | |

### E. Alur Tes asesmen

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| BB-27 | Pesan tes | Pilih Tes asesmen, pilih tes dan profil, Pesan, konfirmasi | WhatsApp terbuka dengan pesan terisi (kode, nama, layanan, harga, tanggal); halaman pindah ke detail pesanan | |
| BB-28 | Tanpa rekening | Buka detail pesanan | Tidak ada nomor rekening; ada tombol Kirim ulang ke WhatsApp admin | |
| BB-29 | Notifikasi admin | Admin buka Notifikasi | Ada notifikasi pesanan baru | |
| BB-30 | Tombol link sebelum Lunas | Admin buka detail pesanan tes | Tombol Link dan token sudah dikirim tidak aktif | |
| BB-31 | Tandai Lunas | Admin klik Lunas di menu Pembayaran | Status Lunas, klien diberi tahu; tidak ada tombol Tolak | |
| BB-32 | Link terkirim | Admin klik Link dan token sudah dikirim | Pesanan Selesai dan klien diberi tahu | |

### F. Alur Konsultasi

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| BB-33 | Slot per jam | Psikolog tambah slot | Jam mulai 08.00 sampai 16.00, jam selesai otomatis +1 jam | |
| BB-34 | Slot bentrok | Tambah slot di jam yang sudah ada | Ditolak | |
| BB-35 | Unggah hasil tes wajib | Centang terkait hasil tes tanpa file | Pesanan tidak bisa dikirim | |
| BB-36 | Format dan ukuran file | Unggah .txt atau file di atas 5 MB | Ditolak dengan pesan format atau ukuran | |
| BB-37 | Pesan konsultasi | Unggah PDF valid, Pesan, konfirmasi | WhatsApp berisi jadwal, psikolog, jenis sesi, dan terkait hasil tes | |
| BB-38 | Slot terpesan | Coba pesan slot yang sama | Slot tidak muncul lagi | |
| BB-39 | Lunas konsultasi | Admin tandai Lunas | Klien dan psikolog diberi tahu | |
| BB-40 | Jadwal ulang | Admin pindahkan ke slot lain | Jadwal berubah, slot lama tersedia lagi | |
| BB-41 | Admin tidak memulai sesi | Admin buka detail sesi | Tidak ada tombol Mulai sesi | |
| BB-42 | Mulai terlalu awal | Psikolog klik Mulai sesi lebih dari 1 jam sebelum jadwal | Ditolak | |
| BB-43 | Mulai dan selesai | Psikolog mulai lalu selesaikan sesi | Status Berjalan lalu Selesai; fee tercatat | |
| BB-44 | Catatan klinis | Isi anamnesis, observasi, SOAP | Tersimpan | |
| BB-45 | Laporan | Isi psikogram dan kesimpulan, Finalisasi | PDF terbentuk dan laporan terkunci | |
| BB-46 | Unduh laporan | Klien buka Hasil asesmen | Laporan PDF dapat diunduh | |
| BB-47 | Ulasan | Klien beri rating dan komentar | Tampil di profil psikolog dengan nama disamarkan | |
| BB-48 | Hak akses file hasil tes | Buka URL unduhan hasil tes dengan akun klien atau psikolog lain | Ditolak | |

### G. Admin lainnya

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| BB-49 | Booking mendesak | Admin buat booking untuk klien walk-in tanpa akun | Pesanan dibuat dan langsung Lunas; hanya layanan Konsultasi | |
| BB-50 | Ubah nominal | Ubah nominal dengan alasan | Nominal berubah setelah konfirmasi, klien diberi tahu | |
| BB-51 | Batalkan pesanan | Admin batalkan pesanan | Status Batal, slot kembali tersedia, klien diberi tahu | |
| BB-52 | Kedaluwarsa otomatis | Biarkan pesanan belum Lunas melewati batas bayar | Pesanan batal otomatis (job tiap 15 menit) | |
| BB-53 | Dashboard | Buka Ringkasan | Angka pembayaran belum lunas dan tes perlu dikirim link sesuai data | |
| BB-54 | Pagination | Buka tabel dengan lebih dari 10 data | 10 baris per halaman, total data dan nomor halaman tampil | |
| BB-55 | Simpan kembali ke daftar | Tambah atau ubah data di form halaman (layanan, template, psikolog) | Kembali ke daftar dengan notifikasi; bila gagal tetap di form | |
| BB-56 | Kredit pengembang | Buka beranda dan halaman masuk | Logo TI UMY dan keterangan pengembang tampil | |

Pengujian otomatis backend (Jest + Supertest) dijalankan dengan `cd backend && npm test` dan memakai database `arofta_padc_test`.
