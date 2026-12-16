'use strict';

/**
 * Membuat akun Super Admin pertama dari SEED_SUPERADMIN_EMAIL & SEED_SUPERADMIN_PASSWORD (.env).
 * Bila SEED_ADMIN_EMAIL diisi, akun Admin lembaga ikut dibuat. Tanpa SEED_ADMIN_PASSWORD, Admin masuk
 * dengan Google atau mengatur password lewat menu Lupa password.
 */
const bcrypt = require('bcrypt');
require('../src/config/env');

module.exports = {
  async up(queryInterface) {
    const email = process.env.SEED_SUPERADMIN_EMAIL;
    const password = process.env.SEED_SUPERADMIN_PASSWORD;
    if (!email || !password || password.length < 8) {
      throw new Error('Isi SEED_SUPERADMIN_EMAIL dan SEED_SUPERADMIN_PASSWORD (min 8 karakter) di .env');
    }
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || '';
    if (adminPassword && adminPassword.length < 8) throw new Error('SEED_ADMIN_PASSWORD minimal 8 karakter');
    if (adminEmail && adminEmail === email.trim().toLowerCase()) {
      throw new Error('SEED_ADMIN_EMAIL harus berbeda dari SEED_SUPERADMIN_EMAIL');
    }

    const now = new Date();
    const hash = (teks) => bcrypt.hash(teks, Number(process.env.BCRYPT_ROUNDS || 12));
    const akun = [{ email: email.trim().toLowerCase(), password: await hash(password), role: 'Super Admin' }];
    if (adminEmail) akun.push({ email: adminEmail, password: adminPassword ? await hash(adminPassword) : null, role: 'Admin' });
    await queryInterface.bulkInsert('users', akun.map((a) => ({ ...a, is_active: true, created_at: now, updated_at: now })));
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { role: 'Super Admin' }, {});
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
    if (adminEmail) await queryInterface.bulkDelete('users', { email: adminEmail, role: 'Admin' }, {});
  },
};
