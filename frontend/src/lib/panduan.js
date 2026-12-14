/**
 * Panduan pemesanan layanan untuk klien. Dipakai di halaman publik /panduan-pemesanan
 * dan di halaman Pesan layanan (klien wajib mencentang "sudah membaca" setiap kali memesan).
 */
export const PANDUAN_UMUM = [
  'Lengkapi bagian wajib formulir terlebih dahulu: Formulir Identitas Klien bagian A-B (dewasa) atau Informasi Riwayat Anak bagian A-D (anak). Bagian lain boleh diisi menyusul.',
  'Pembayaran melalui transfer bank ke rekening yang tampil di halaman pesanan (ada tombol salin).',
  'Setelah transfer, tekan Konfirmasi via WhatsApp paling lambat 1 jam setelah memesan dan kirim foto bukti transfer. Pesanan yang belum dikonfirmasi sampai batas waktu dibatalkan otomatis.',
  'Konfirmasi dilayani admin pada jam kerja, 08.00 sampai 16.00 WIB. Pesanan atau jadwal di luar jam kerja mungkin direspons agak lambat.',
];

export const PANDUAN_TES = [
  'Pilih Tes asesmen, lalu pilih jenis tes dan siapa yang akan mengikuti tes.',
  'Tekan Pesan, periksa ringkasan, lalu konfirmasi. Halaman pesanan menampilkan nominal dan rekening tujuan.',
  'Transfer sesuai nominal, lalu tekan Konfirmasi via WhatsApp. WhatsApp admin terbuka dengan pesan yang sudah terisi; lampirkan foto bukti transfer dan kirim.',
  'Setelah pembayaran diverifikasi, admin mengirim kode token dan tautan tes. Keduanya tampil di halaman pesanan dan juga dikirim lewat WhatsApp.',
  'Kerjakan tes melalui tautan tersebut. File hasil tes dari admin dapat diunduh di halaman pesanan. Bila ingin membahas hasilnya bersama psikolog, pesan layanan Konsultasi dan unggah hasil tes Anda.',
];

/** batasJam: batas pemesanan sebelum jadwal, dari Pengaturan (info lembaga `batas_booking_jam`). */
export const panduanKonsultasi = (batasJam = 3) => [
  'Pilih Konsultasi, lalu pilih layanan konsultasi dan siapa yang akan berkonsultasi.',
  `Pilih jenis sesi (online melalui Zoom atau tatap muka di klinik), tanggal, jam, dan psikolog. Setiap sesi berdurasi 1 jam, paling lambat dipesan ${batasJam} jam sebelum jadwal. Jadwal di luar jam kerja (08.00 sampai 16.00 WIB) tetap bisa dipesan, tetapi respons admin mungkin agak lambat.`,
  'Bila konsultasi berkaitan dengan hasil tes asesmen, centang "terkait hasil tes" dan unggah file hasil tes (PDF, PNG, JPG, atau Word, maksimal 5 MB).',
  'Tekan Pesan, periksa ringkasan, lalu konfirmasi. Halaman pesanan menampilkan nominal dan rekening tujuan.',
  'Transfer sesuai nominal, lalu tekan Konfirmasi via WhatsApp. WhatsApp admin terbuka dengan pesan yang sudah terisi; lampirkan foto bukti transfer dan kirim.',
  'Setelah pembayaran diverifikasi, admin mengirim tautan Zoom (online) atau lokasi sesi (tatap muka). Informasi ini tampil di halaman pesanan dan juga dikirim lewat WhatsApp.',
  'Hadiri sesi sesuai jadwal. Bila layanan menyertakan laporan, laporan hasil dapat diunduh di menu Hasil asesmen setelah diselesaikan psikolog.',
];
