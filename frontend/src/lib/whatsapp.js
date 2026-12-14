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

/** Jam kerja admin (WIB). Di luar jam ini klien diberi tahu balasan admin bisa tertunda. Sama dengan JAM_KERJA backend. */
export const JAM_KERJA = { mulai: 8, selesai: 16 };
export const LABEL_JAM_KERJA = '08.00–16.00 WIB';

export function diLuarJamKerja(waktu = new Date()) {
  const jamWib = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(waktu));
  return jamWib < JAM_KERJA.mulai || jamWib >= JAM_KERJA.selesai;
}

/** Slot jadwal ('HH:mm[:ss]') yang dimulai di luar jam kerja admin. */
export function slotLuarJamKerja(jamMulai) {
  const h = Number(String(jamMulai || '').slice(0, 2));
  return Number.isFinite(h) && (h < JAM_KERJA.mulai || h >= JAM_KERJA.selesai);
}

export const PESAN_LUAR_JAM_KERJA = `Saat ini di luar jam kerja admin (${LABEL_JAM_KERJA}), sehingga respons admin mungkin agak lambat dan konfirmasi baru diproses pada jam kerja berikutnya. Mohon maaf atas keterlambatannya.`;
export const PESAN_SLOT_LUAR_JAM_KERJA = `Jadwal yang dipilih di luar jam kerja admin (${LABEL_JAM_KERJA}), sehingga respons admin terkait sesi ini mungkin agak lambat.`;

const tglIndo = (iso) => new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });

/**
 * Pesan WhatsApp dari klien ke admin setelah transfer: detail pesanan untuk konfirmasi pembayaran.
 * Klien melampirkan foto bukti transfer di percakapan yang sama.
 */
export function pesanPesanan(sesi) {
  const tes = sesi.layanan?.jenis_layanan === 'Tes';
  const pemesan = sesi.pemesan?.nama_lengkap || sesi.klien?.nama_lengkap || '-';
  const diperiksa = sesi.klien?.nama_lengkap;
  const baris = [
    `Halo AROFTA PADC, saya ingin konfirmasi pembayaran pesanan ${tes ? 'tes' : 'konsultasi'}.`,
    '',
    `Kode pesanan: ${sesi.kode_booking}`,
    `Nama pemesan: ${pemesan}`,
    ...(diperiksa && diperiksa !== pemesan ? [`Yang diperiksa: ${diperiksa}`] : []),
    `Layanan: ${sesi.layanan?.nama_layanan || '-'}`,
    `Nominal: ${rupiah(sesi.pembayaran?.total_bayar)}`,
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
  baris.push('', 'Foto bukti transfer saya lampirkan. Terima kasih.');
  return baris.join('\n');
}

/** Pesan WhatsApp admin ke klien berisi token + tautan tes (admin mengirim dari halaman detail pesanan). */
export function pesanTokenTes(sesi) {
  return [
    `Halo ${sesi.klien?.nama_lengkap || ''}, berikut akses ${sesi.layanan?.nama_layanan || 'tes'} dari AROFTA PADC.`,
    '',
    `Kode pesanan: ${sesi.kode_booking}`,
    `Kode token: ${sesi.token_tes || '-'}`,
    ...(sesi.url_tes ? [`Tautan tes: ${sesi.url_tes}`] : []),
    ...(sesi.instruksi_tes ? ['', sesi.instruksi_tes] : []),
    '',
    'Token dan tautan ini juga tampil di halaman pesanan Anda di web AROFTA PADC. Terima kasih.',
  ].join('\n');
}

/** Pesan WhatsApp admin ke klien berisi tautan Zoom atau lokasi sesi. */
export function pesanTautanSesi(sesi) {
  const online = sesi.tipe_sesi === 'Online';
  return [
    `Halo ${sesi.klien?.nama_lengkap || ''}, berikut ${online ? 'tautan sesi daring' : 'lokasi sesi'} ${sesi.layanan?.nama_layanan || ''} di AROFTA PADC.`,
    '',
    `Kode pesanan: ${sesi.kode_booking}`,
    `Jadwal: ${tglIndo(`${sesi.tanggal}T00:00:00+07:00`)}, pukul ${String(sesi.waktu || '').slice(0, 5)} WIB`,
    `Psikolog: ${sesi.psikolog?.nama_lengkap || '-'}`,
    online ? `Tautan Zoom: ${sesi.tautan_zoom || '-'}` : `Lokasi: ${sesi.lokasi_ruangan || '-'}`,
    '',
    'Informasi ini juga tampil di halaman pesanan Anda di web AROFTA PADC. Terima kasih.',
  ].join('\n');
}
