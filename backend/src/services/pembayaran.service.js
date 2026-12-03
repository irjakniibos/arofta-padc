/** Verifikasi pembayaran transfer manual oleh Admin/Direksi & pembatalan otomatis tagihan kedaluwarsa. */
const { Op } = require('sequelize');
const { sequelize, Pembayaran, SesiAsesmen, Klien, Layanan, Psikolog, User } = require('../models');
const { STATUS_BAYAR, STATUS_SESI, TIPE_NOTIF } = require('../config/constants');
const AppError = require('../utils/AppError');
const { getPagination, buildMeta } = require('../utils/pagination');
const { formatTanggalIndo, formatWaktuIndo, combineDateTime, addHours } = require('../utils/date');
const notif = require('./notifikasi.service');
const booking = require('./booking.service');
const logger = require('../utils/logger');

const INCLUDE = [{
  model: SesiAsesmen, as: 'sesi', attributes: ['id_sesi', 'kode_booking', 'tanggal', 'waktu', 'tipe_sesi', 'status_asesmen'],
  include: [
    { model: Klien, as: 'klien', attributes: ['id_klien', 'id_user', 'nama_lengkap', 'no_hp'] },
    { model: Layanan, as: 'layanan', attributes: ['nama_layanan', 'jenis_layanan'] },
    { model: Psikolog, as: 'psikolog', attributes: ['id_psikolog', 'id_user', 'nama_lengkap'] },
  ],
}, { model: User, as: 'verifikator', attributes: ['email'] }];

async function list(query) {
  const pg = getPagination(query);
  const where = {};
  if (query.status) where.status_pembayaran = query.status;
  const { rows, count } = await Pembayaran.findAndCountAll({
    where, include: INCLUDE, order: [['updated_at', 'DESC']], limit: pg.limit, offset: pg.offset, distinct: true,
  });
  return { rows, meta: buildMeta(pg, count) };
}

async function detail(id) {
  const p = await Pembayaran.findByPk(id, { include: INCLUDE });
  if (!p) throw AppError.notFound('Pembayaran tidak ditemukan');
  return p;
}

/** status: 'Lunas' | 'Ditolak' */
async function verifikasi(id, { status, catatan_admin: catatan }, adminUser) {
  const allowedFrom = [STATUS_BAYAR.MENUNGGU_VERIFIKASI, STATUS_BAYAR.MENUNGGU_PEMBAYARAN, STATUS_BAYAR.DITOLAK];
  await sequelize.transaction(async (t) => {
    const p = await Pembayaran.findByPk(id, { include: INCLUDE, transaction: t, lock: t.LOCK.UPDATE });
    if (!p) throw AppError.notFound('Pembayaran tidak ditemukan');
    if (p.sesi.status_asesmen === STATUS_SESI.BATAL) throw AppError.conflict('Sesi sudah dibatalkan');
    if (!allowedFrom.includes(p.status_pembayaran)) throw AppError.conflict(`Pembayaran berstatus ${p.status_pembayaran} tidak dapat diverifikasi`);
    if (status === STATUS_BAYAR.DITOLAK && !catatan) throw AppError.badRequest('Alasan penolakan wajib diisi');

    const s = p.sesi;
    const values = { status_pembayaran: status, catatan_admin: catatan || null, diverifikasi_oleh: adminUser.id_user, tanggal_verifikasi: new Date() };
    if (status === STATUS_BAYAR.DITOLAK) {
      // Klien diberi waktu baru untuk membayar ulang sesuai aturan batas bayar
      const aturan = await booking.aturanBooking();
      values.batas_bayar = s.waktu ? booking.hitungBatasBayar(combineDateTime(s.tanggal, s.waktu), aturan) : addHours(new Date(), aturan.batasBayarJam);
    }
    await p.update(values, { transaction: t });

    const jadwal = s.waktu ? `${formatTanggalIndo(s.tanggal)} pukul ${String(s.waktu).slice(0, 5)} WIB` : null;
    if (status === STATUS_BAYAR.LUNAS) {
      await notif.kirim({
        idUser: s.klien.id_user, idSesi: s.id_sesi, tipe: TIPE_NOTIF.PEMBAYARAN, transaction: t,
        judul: `Pembayaran ${s.kode_booking} terverifikasi`,
        pesan: jadwal
          ? `Pembayaran Anda untuk ${s.layanan.nama_layanan} telah diterima. Jadwal sesi: ${jadwal} (${s.tipe_sesi}). `
            + `${s.tipe_sesi === 'Online' ? 'Tautan Zoom' : 'Lokasi sesi'} dikirim admin melalui WhatsApp.`
          : `Pembayaran Anda untuk ${s.layanan.nama_layanan} telah diterima. Link dan kode token tes dikirim admin melalui WhatsApp.`,
      });
      if (s.psikolog) {
        await notif.kirim({
          idUser: s.psikolog.id_user, idSesi: s.id_sesi, tipe: TIPE_NOTIF.JADWAL, transaction: t,
          judul: `Jadwal sesi baru ${s.kode_booking}`,
          pesan: `Sesi ${s.layanan.nama_layanan} bersama ${s.klien.nama_lengkap} pada ${jadwal} (${s.tipe_sesi}) telah dikonfirmasi.`,
        });
      }
    } else {
      await notif.kirim({
        idUser: s.klien.id_user, idSesi: s.id_sesi, tipe: TIPE_NOTIF.PEMBAYARAN, transaction: t,
        judul: `Pembayaran ${s.kode_booking} belum dapat diverifikasi`,
        pesan: `Alasan: ${catatan}\nSilakan periksa kembali pembayaran Anda dan hubungi admin melalui WhatsApp `
          + `paling lambat ${formatWaktuIndo(values.batas_bayar)}.`,
      });
    }
  });
  return detail(id);
}

const BISA_UBAH_NOMINAL = [STATUS_BAYAR.MENUNGGU_PEMBAYARAN, STATUS_BAYAR.MENUNGGU_VERIFIKASI, STATUS_BAYAR.DITOLAK];

/** Admin mengubah nominal tagihan (misalnya diskon). Fee psikolog tidak terpengaruh karena mengikuti tarif layanan. */
async function ubahNominal(id, { total_bayar: total, alasan_ubah_nominal: alasan }) {
  await sequelize.transaction(async (t) => {
    const p = await Pembayaran.findByPk(id, { include: INCLUDE, transaction: t, lock: t.LOCK.UPDATE });
    if (!p) throw AppError.notFound('Pembayaran tidak ditemukan');
    if (!BISA_UBAH_NOMINAL.includes(p.status_pembayaran)) throw AppError.conflict(`Nominal pembayaran berstatus ${p.status_pembayaran} tidak dapat diubah`);
    const lama = Number(p.total_bayar);
    await p.update({ total_bayar: total, alasan_ubah_nominal: alasan }, { transaction: t });
    await notif.kirim({
      idUser: p.sesi.klien.id_user, idSesi: p.sesi.id_sesi, tipe: TIPE_NOTIF.PEMBAYARAN, transaction: t,
      judul: `Nominal tagihan ${p.sesi.kode_booking} diperbarui`,
      pesan: `Nominal tagihan berubah dari ${booking.rupiah(lama)} menjadi ${booking.rupiah(total)}. Keterangan: ${alasan}`,
    });
  });
  return detail(id);
}

/** Job: peringatan ke Admin bila batas bayar tinggal kurang dari 1 jam tetapi pembayaran belum ditandai Lunas. */
async function peringatkanBelumVerifikasi() {
  const now = new Date();
  const rows = await Pembayaran.findAll({
    where: {
      status_pembayaran: [STATUS_BAYAR.MENUNGGU_PEMBAYARAN, STATUS_BAYAR.MENUNGGU_VERIFIKASI, STATUS_BAYAR.DITOLAK],
      peringatan_terkirim: false,
      batas_bayar: { [Op.between]: [now, addHours(now, 1)] },
    },
    include: INCLUDE,
    limit: 100,
  });
  let jumlah = 0;
  for (const p of rows) {
    if (p.sesi.status_asesmen !== STATUS_SESI.TERDAFTAR) continue;
    await notif.kirimKeAdmin({
      idSesi: p.sesi.id_sesi, tipe: TIPE_NOTIF.PEMBAYARAN, email: true,
      judul: `Batas bayar ${p.sesi.kode_booking} segera berakhir`,
      pesan: `Pesanan ${p.sesi.klien.nama_lengkap} (${p.sesi.layanan.nama_layanan}) belum ditandai Lunas dan akan dibatalkan otomatis pada `
        + `${formatWaktuIndo(new Date(p.batas_bayar))}. Bila bukti transfer sudah diterima di WhatsApp, tandai Lunas di menu Pembayaran.`,
    });
    await p.update({ peringatan_terkirim: true });
    jumlah += 1;
  }
  return jumlah;
}

/** Job: tagihan yang melewati batas bayar dibatalkan otomatis dan slot dibuka kembali. */
async function batalkanKedaluwarsa() {
  const expired = await Pembayaran.findAll({
    where: { status_pembayaran: [STATUS_BAYAR.MENUNGGU_PEMBAYARAN, STATUS_BAYAR.DITOLAK], batas_bayar: { [Op.lt]: new Date() } },
    attributes: ['id_pembayaran', 'id_sesi'],
    limit: 100,
  });
  let jumlah = 0;
  for (const e of expired) {
    try {
      await sequelize.transaction(async (t) => {
        const sesi = await SesiAsesmen.findByPk(e.id_sesi, { include: [{ model: Klien, as: 'klien', attributes: ['id_user'] }], transaction: t, lock: t.LOCK.UPDATE });
        if (!sesi || sesi.status_asesmen !== STATUS_SESI.TERDAFTAR) return;
        await booking.batalkan(sesi, 'Dibatalkan otomatis: melewati batas waktu pembayaran', t);
        await notif.kirim({
          idUser: sesi.klien.id_user, idSesi: sesi.id_sesi, tipe: TIPE_NOTIF.PEMBAYARAN, transaction: t,
          judul: `Pesanan ${sesi.kode_booking} dibatalkan`,
          pesan: 'Pesanan dibatalkan otomatis karena pembayaran belum diterima sampai batas waktu. Silakan pesan ulang.',
        });
      });
      jumlah += 1;
    } catch (err) {
      logger.error('Gagal membatalkan tagihan kedaluwarsa', e.id_pembayaran, err.message);
    }
  }
  return jumlah;
}

module.exports = { list, detail, verifikasi, ubahNominal, peringatkanBelumVerifikasi, batalkanKedaluwarsa };
