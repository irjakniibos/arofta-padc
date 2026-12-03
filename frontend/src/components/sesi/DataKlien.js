'use client';

/** Data klien untuk psikolog/admin: identitas (bagian A), keluarga (A / B-D anak), dan kegiatan lainnya (B dewasa). */
import { useState } from 'react';
import Tabs from '@/components/ui/Tabs';
import DataView from './DataView';
import { PROFIL_KLIEN, INTAKE_DEWASA, INTAKE_ANAK, KELUARGA_LABEL, KELUARGA_KATEGORI, ORGANISASI } from '@/lib/form-defs';
import { hitungUsia } from '@/lib/usia';

export default function DataKlien({ klien }) {
  const [tab, setTab] = useState('identitas');
  const isAnak = klien.hubungan_akun === 'Anak';
  const keluarga = [...(klien.keluarga || [])].sort((a, b) => KELUARGA_KATEGORI.indexOf(a.kategori) - KELUARGA_KATEGORI.indexOf(b.kategori));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-lg font-semibold">{klien.nama_lengkap}</p>
        <p className="text-sm text-ink-soft">{[klien.nomor_rekam_psikologi, klien.jenis_kelamin, klien.tanggal_lahir && hitungUsia(klien.tanggal_lahir)].filter(Boolean).join(', ')}</p>
      </div>
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[
        { value: 'identitas', label: isAnak ? 'Data anak' : 'Data pribadi' },
        { value: 'keluarga', label: isAnak ? 'Orang tua, saudara, serumah' : 'Keluarga', count: keluarga.length },
        ...(!isAnak ? [{ value: 'kegiatan', label: 'Kegiatan lainnya' }] : []),
      ]} />
      {tab === 'identitas' && (
        <div className="space-y-5">
          <DataView sections={PROFIL_KLIEN} data={klien} />
          {isAnak && <DataView sections={INTAKE_ANAK} data={klien.intakeAnak} kosong="Data sekolah belum diisi." />}
        </div>
      )}
      {tab === 'kegiatan' && (
        <div className="space-y-5">
          <DataView sections={INTAKE_DEWASA} data={klien.intakeDewasa} kosong="Kegiatan lainnya belum diisi." />
          {klien.organisasi?.map((o) => <DataView key={o.id_organisasi} sections={ORGANISASI} data={o} />)}
        </div>
      )}
      {tab === 'keluarga' && (
        keluarga.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-line text-left text-[12px] text-ink-faint">
                {['Hubungan', 'Nama', 'L/P', 'Usia', 'Pendidikan', 'Pekerjaan', 'Keterangan'].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-line">
                {keluarga.map((k) => (
                  <tr key={k.id_keluarga}>
                    <td className="py-2 pr-4">{KELUARGA_LABEL[k.kategori]}{k.status_hubungan ? ` (${k.status_hubungan.toLowerCase()})` : ''}</td>
                    <td className="py-2 pr-4 font-medium">{k.nama}</td>
                    <td className="py-2 pr-4">{k.jenis_kelamin === 'Laki-laki' ? 'L' : k.jenis_kelamin === 'Perempuan' ? 'P' : '-'}</td>
                    <td className="py-2 pr-4">{k.usia || '-'}</td>
                    <td className="py-2 pr-4">{k.pendidikan || '-'}</td>
                    <td className="py-2 pr-4">{k.pekerjaan || '-'}</td>
                    <td className="py-2 pr-4">{[k.keterangan, k.masih_hidup === false && 'sudah meninggal'].filter(Boolean).join(', ') || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-ink-faint">Belum ada data keluarga.</p>
      )}
    </div>
  );
}
