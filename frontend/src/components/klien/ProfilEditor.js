'use client';

/**
 * Editor profil & formulir klien, mengikuti formulir kertas versi revisi:
 * - Dewasa: A. Data pribadi, A. Data keluarga, B. Kegiatan lainnya (hobi, kursus, organisasi).
 * - Anak  : A. Data anak (identitas + sekolah), B. Data orang tua, C. Saudara, D. Orang lain serumah.
 * Dipakai klien untuk profilnya sendiri dan Admin untuk melengkapi data klien (mis. klien walk-in tanpa akun).
 * `apiBase`: /klien/profil/:id (klien) atau /admin/klien/:id (admin).
 */
import { useState } from 'react';
import Tabs from '@/components/ui/Tabs';
import Alert from '@/components/ui/Alert';
import ChildList from '@/components/klien/ChildList';
import FormSimpan from '@/components/form/FormSimpan';
import { api } from '@/lib/api';
import { PROFIL_KLIEN, INTAKE_DEWASA, INTAKE_ANAK, KELUARGA_LABEL, ORGANISASI, formKeluarga } from '@/lib/form-defs';

/** Respons API memakai `pendidikanSosial`; dipertahankan agar kompatibel dengan data lama. */
export function normalisasiProfil(d) {
  if (d?.intakeAnak) return { ...d, intakeAnak: { ...d.intakeAnak, pendidikan_sosial: d.intakeAnak.pendidikanSosial || {} } };
  return d;
}

const FormSection = (props) => <FormSimpan {...props} className="rounded-panel border border-line bg-white px-5 pt-6" />;
const Kotak = ({ children }) => <div className="space-y-8 rounded-panel border border-line bg-white p-5">{children}</div>;

const ringkasKeluarga = (r) => (
  <>
    <p className="font-medium">{r.nama} <span className="font-normal text-ink-soft">({KELUARGA_LABEL[r.kategori]}{r.status_hubungan ? `, ${r.status_hubungan.toLowerCase()}` : ''})</span></p>
    <p className="text-[13px] text-ink-faint">{[r.jenis_kelamin, r.usia && `${r.usia} th`, r.pendidikan, r.pekerjaan, r.keterangan, r.masih_hidup === false && 'sudah meninggal'].filter(Boolean).join(', ') || '-'}</p>
  </>
);

/** Daftar anggota keluarga untuk kategori tertentu. */
function Keluarga({ apiBase, opsi, mode, judul, keterangan, kosong }) {
  return (
    <ChildList apiBase={apiBase} jenis="keluarga" sections={formKeluarga(opsi, mode)} judul={judul} pk="id_keluarga" tambahLabel="Tambah"
      filter={(r) => opsi.includes(r.kategori)} defaults={{ kategori: opsi[0], masih_hidup: true }} ringkas={ringkasKeluarga}
      keterangan={keterangan} kosong={kosong} />
  );
}

export default function ProfilEditor({ data, apiBase, tabAwal = 'data', onSaved, staf = false }) {
  const isAnak = data.hubungan_akun === 'Anak';
  const tabs = isAnak
    ? [
      { value: 'data', label: 'A. Data anak' },
      { value: 'ortu', label: 'B. Data orang tua' },
      { value: 'saudara', label: 'C. Saudara' },
      { value: 'serumah', label: 'D. Orang lain serumah' },
    ]
    : [
      { value: 'data', label: 'A. Data pribadi' },
      { value: 'keluarga', label: 'A. Data keluarga' },
      { value: 'kegiatan', label: 'B. Kegiatan lainnya' },
    ];
  const [tab, setTab] = useState(tabs.some((t) => t.value === tabAwal) ? tabAwal : 'data');
  const simpan = (path) => (body) => api.put(path, body);

  return (
    <>
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-6" />
      {staf && <Alert type="info" className="mb-4">Salin isian dari formulir kertas yang diisi klien.</Alert>}

      {tab === 'data' && (
        <div className="space-y-6">
          <FormSection sections={PROFIL_KLIEN} initial={data} label={isAnak ? 'Simpan data anak' : 'Simpan data pribadi'}
            onReload={onSaved} save={(body) => { const { hubungan_akun: _h, ...rest } = body; return simpan(apiBase)(rest); }} />
          {isAnak && (
            <FormSection sections={INTAKE_ANAK} initial={data.intakeAnak} label="Simpan data sekolah" onReload={onSaved} save={simpan(`${apiBase}/intake-anak`)} />
          )}
        </div>
      )}

      {tab === 'keluarga' && (
        <Kotak>
          <Keluarga apiBase={apiBase} opsi={['Pasangan', 'Anak']} mode="dewasa" judul="Susunan keluarga"
            keterangan="Istri/suami dan anak. Lewati bila belum menikah." />
          <Keluarga apiBase={apiBase} opsi={['Ayah', 'Ibu', 'Saudara']} mode="dewasa" judul="Keluarga asal"
            keterangan="Ayah, ibu, dan saudara kandung. Data ayah atau ibu wajib diisi sebelum memesan." />
        </Kotak>
      )}
      {tab === 'kegiatan' && (
        <div className="space-y-6">
          <FormSection sections={INTAKE_DEWASA} initial={data.intakeDewasa} label="Simpan kegiatan" onReload={onSaved} save={simpan(`${apiBase}/intake-dewasa`)} />
          <Kotak>
            <ChildList apiBase={apiBase} jenis="organisasi" sections={ORGANISASI} judul="Organisasi yang pernah diikuti" pk="id_organisasi"
              ringkas={(r) => <><p className="font-medium">{r.nama_organisasi}</p><p className="text-[13px] text-ink-faint">{[r.jenis_organisasi, r.jabatan, r.tahun].filter(Boolean).join(', ')}</p></>} />
          </Kotak>
        </div>
      )}

      {tab === 'ortu' && (
        <Kotak>
          <Keluarga apiBase={apiBase} opsi={['Ayah', 'Ibu']} mode="ortu" judul="Data orang tua"
            keterangan="Isi data ayah dan ibu (kandung, tiri, atau angkat). Minimal salah satu wajib diisi sebelum memesan." />
        </Kotak>
      )}
      {tab === 'saudara' && (
        <Kotak>
          <Keluarga apiBase={apiBase} opsi={['Saudara']} mode="anggota" judul="Saudara" kosong="Belum ada data saudara. Lewati bila anak tunggal." />
        </Kotak>
      )}
      {tab === 'serumah' && (
        <Kotak>
          <Keluarga apiBase={apiBase} opsi={['Serumah']} mode="anggota" judul="Orang lain yang tinggal serumah"
            keterangan="Misalnya kakek, nenek, atau saudara lain." kosong="Belum ada data. Lewati bila tidak ada." />
        </Kotak>
      )}
    </>
  );
}
