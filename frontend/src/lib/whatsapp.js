/**
 * Tautan WhatsApp (wa.me) dengan pesan yang sudah terisi.
 * Nomor diambil dari pengaturan lembaga (kontak_whatsapp), tidak ditulis di komponen.
 */
import { rupiah } from './format';
import { WA_URL } from './config';

/** '0822-2888-5529' / '+62822...' -> '62822...' (format internasional tanpa tanda +) */
export function nomorWa(nomor) {
  const angka = String(nomor || '').replace(/\D/g, '');
  if (!angka) return '';
  if (angka.startsWith('62')) return angka;
  if (angka.startsWith('0')) return `62${angka.slice(1)}`;
  return angka;
}

export function tautanWa(nomor, pesan = '') {
  const n = nomorWa(nomor);
  if (!n) return '';
  return `${WA_URL}/${n}${pesan ? `?text=${encodeURIComponent(pesan)}` : ''}`;
}

/** Jam kerja admin (WIB). Di luar jam ini klien diberi tahu balasan admin bisa tertunda. */
export const JAM_KERJA = { mulai: 8, selesai: 17 };

export function diLuarJamKerja(waktu = new Date()) {
  const jamWib = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(waktu));
  return jamWib < JAM_KERJA.mulai || jamWib >= JAM_KERJA.selesai;
}

export const PESAN_LUAR_JAM_KERJA = 'Saat ini di luar jam kerja (08.00–17.00 WIB), sehingga balasan admin mungkin baru diterima pada jam kerja berikutnya. Mohon maaf atas keterlambatannya.';

const tglIndo = (iso) => new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });

/**
 * Pesan WhatsApp dari klien ke admin setelah memesan: detail pesanan + permintaan info rekening.
 * Admin membalas dengan rekening, klien mengirim bukti transfer di percakapan yang sama.
 */
export function pesanPesanan(sesi) {
  const tes = sesi.layanan?.jenis_layanan === 'Tes';
  const pemesan = sesi.pemesan?.nama_lengkap || sesi.klien?.nama_lengkap || '-';
  const diperiksa = sesi.klien?.nama_lengkap;
  const baris = [
    `Halo AROFTA PADC, saya ingin konfirmasi pesanan ${tes ? 'tes' : 'konsultasi'}.`,
    '',
    `Kode pesanan: ${sesi.kode_booking}`,
    `Nama pemesan: ${pemesan}`,
    ...(diperiksa && diperiksa !== pemesan ? [`Yang diperiksa: ${diperiksa}`] : []),
    `Layanan: ${sesi.layanan?.nama_layanan || '-'}`,
    `Harga: ${rupiah(sesi.pembayaran?.total_bayar)}`,
    `Tanggal pesan: ${tglIndo(sesi.created_at || Date.now())}`,
  ];
  if (!tes) {
    baris.push(
      `Jadwal: ${tglIndo(`${sesi.tanggal}T00:00:00+07:00`)}, pukul ${String(sesi.waktu || '').slice(0, 5)} WIB`,
      `Psikolog: ${sesi.psikolog?.nama_lengkap || '-'}`,
      `Jenis sesi: ${sesi.tipe_sesi}`,
      `Terkait hasil tes: ${sesi.terkait_tes ? 'Ya, file sudah diunggah' : 'Tidak'}`,
    );
  }
  baris.push('', 'Mohon info rekening untuk pembayaran. Terima kasih.');
  return baris.join('\n');
}
