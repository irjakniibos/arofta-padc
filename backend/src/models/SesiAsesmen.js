const { DataTypes } = require('sequelize');
const { STATUS_SESI } = require('../config/constants');

module.exports = (sequelize) => sequelize.define('SesiAsesmen', {
  id_sesi: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  kode_booking: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  id_klien: { type: DataTypes.INTEGER, allowNull: false },
  id_psikolog: DataTypes.INTEGER, // NULL = pesanan Tes
  id_layanan: { type: DataTypes.INTEGER, allowNull: false },
  id_jadwal: { type: DataTypes.INTEGER, unique: true },
  tanggal: { type: DataTypes.DATEONLY, allowNull: false },
  waktu: DataTypes.TIME,
  tipe_sesi: DataTypes.ENUM('Online', 'Offline'),
  status_asesmen: { type: DataTypes.ENUM(...Object.values(STATUS_SESI)), allowNull: false, defaultValue: 'Terdaftar' },
  tautan_zoom: DataTypes.STRING(512),
  lokasi_ruangan: DataTypes.STRING(255),
  catatan_klien: DataTypes.TEXT,
  alasan_batal: DataTypes.TEXT,
  persetujuan_at: DataTypes.DATE,
  persetujuan_versi: DataTypes.STRING(20),
  dibuat_oleh: DataTypes.INTEGER,
  reminder_terkirim: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  akses_tes_dikirim_at: DataTypes.DATE,
  terkait_tes: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  hasil_tes_path: DataTypes.STRING(255),
  hasil_tes_nama: DataTypes.STRING(255),
  hasil_tes_mime: DataTypes.STRING(100),
  hasil_tes_ukuran: DataTypes.INTEGER,
}, { tableName: 'sesi_asesmen' });
