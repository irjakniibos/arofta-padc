/**
 * Panduan pemesanan layanan untuk klien. Dipakai di halaman publik /panduan-pemesanan
 * dan di halaman Pesan layanan (klien wajib mencentang "sudah membaca" setiap kali memesan).
 */
export const PANDUAN_UMUM = [
  'Lengkapi Profil dan formulir terlebih dahulu: data diri (termasuk nomor WhatsApp) dan data ayah atau ibu. Untuk anak, lengkapi juga data anak dan sekolahnya.',
  'Pembayaran melalui transfer bank. Nomor rekening hanya diberikan admin melalui WhatsApp, tidak ditampilkan di website.',
  'Pesanan yang belum dibayar sampai batas waktu dibatalkan otomatis.',
  'Admin membalas pada jam kerja, 08.00 sampai 17.00 WIB. Pesan di luar jam kerja dibalas pada jam kerja berikutnya.',
];

export const PANDUAN_TES = [
  'Pilih Tes asesmen, lalu pilih jenis tes dan siapa yang akan mengikuti tes.',
  'Tekan Pesan, periksa ringkasan, lalu konfirmasi. WhatsApp admin terbuka dengan pesan pesanan yang sudah terisi; kirim pesan tersebut.',
  'Admin membalas dengan nomor rekening. Transfer sesuai nominal, lalu kirim foto bukti transfer di percakapan WhatsApp yang sama.',
  'Setelah pembayaran diverifikasi, admin mengirim link tes dan kode token melalui WhatsApp.',
  'Kerjakan tes melalui link tersebut. Bila ingin membahas hasilnya bersama psikolog, pesan layanan Konsultasi dan unggah hasil tes Anda.',
];

/** batasJam: batas pemesanan sebelum jadwal, dari Pengaturan (info lembaga `batas_booking_jam`). */
export const panduanKonsultasi = (batasJam = 3) => [
  'Pilih Konsultasi, lalu pilih layanan konsultasi dan siapa yang akan berkonsultasi.',
  `Pilih jenis sesi (online melalui Zoom atau tatap muka di klinik), tanggal, jam, dan psikolog. Setiap sesi berdurasi 1 jam, paling lambat dipesan ${batasJam} jam sebelum jadwal.`,
  'Bila konsultasi berkaitan dengan hasil tes asesmen, centang "terkait hasil tes" dan unggah file hasil tes (PDF, PNG, JPG, atau Word, maksimal 5 MB).',
  'Tekan Pesan, periksa ringkasan, lalu konfirmasi. WhatsApp admin terbuka dengan pesan pesanan yang sudah terisi; kirim pesan tersebut.',
  'Admin membalas dengan nomor rekening. Transfer sesuai nominal, lalu kirim foto bukti transfer di percakapan WhatsApp yang sama.',
  'Setelah pembayaran diverifikasi, admin mengirim tautan Zoom (online) atau lokasi sesi (tatap muka) melalui WhatsApp.',
  'Hadiri sesi sesuai jadwal. Bila layanan menyertakan laporan, laporan hasil dapat diunduh di menu Hasil asesmen setelah diselesaikan psikolog.',
];
