'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/layout/PageHeader';
import Panel from '@/components/dashboard/Panel';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import DynamicForm from '@/components/form/DynamicForm';
import SaveBar from '@/components/form/SaveBar';
import { useFormSubmit } from '@/components/form/useForm';
import { Loading, ErrorState } from '@/components/ui/DataState';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { rupiah } from '@/lib/format';
import { pickFields } from '@/lib/form-defs';
import { LAYANAN } from '@/lib/form-defs-admin';

/** Ringkasan bagi hasil fee psikolog (hanya layanan Konsultasi): persentase dari Pengaturan, dihitung dari harga layanan. */
function RingkasanFee({ harga }) {
  const [persen, setPersen] = useState(null);
  useEffect(() => {
    api.get('/admin/pengaturan')
      .then((r) => setPersen(Number(r.data.find((x) => x.kunci === 'persen_fee_psikolog')?.nilai) || 25))
      .catch(() => setPersen(25));
  }, []);
  const h = Number(harga) || 0;
  const bagian = persen == null ? null : Math.round((h * persen) / 100);
  return (
    <Panel title="Fee psikolog">
      <dl className="divide-y divide-line text-sm">
        <div className="flex justify-between gap-3 px-5 py-3"><dt className="text-ink-soft">Harga layanan</dt><dd className="font-semibold tabular">{rupiah(h)}</dd></div>
        <div className="flex justify-between gap-3 px-5 py-3"><dt className="text-ink-soft">Bagian psikolog{persen != null ? ` (${persen}%)` : ''}</dt><dd className="font-semibold tabular">{bagian == null ? '-' : rupiah(bagian)}</dd></div>
        <div className="flex justify-between gap-3 px-5 py-3"><dt className="text-ink-soft">Bagian AROFTA</dt><dd className="font-semibold tabular">{bagian == null ? '-' : rupiah(h - bagian)}</dd></div>
      </dl>
      <p className="border-t border-line px-5 py-3 text-[13px] text-ink-faint">
        Fee tercatat otomatis saat sesi selesai, dari harga layanan (potongan nominal tidak mengurangi fee). Persentase diatur di <Link href="/admin/pengaturan" className="font-semibold text-violet-deep hover:underline">Pengaturan</Link>.
      </p>
    </Panel>
  );
}

export default function FormLayananPage({ params }) {
  const { id } = use(params);
  const baru = id === 'baru';
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState(baru ? { is_active: true, durasi_menit: 60, jenis_intake: 'Dewasa', jenis_layanan: 'Konsultasi' } : null);
  const [templates, setTemplates] = useState([]);
  const [error, setError] = useState(null);
  const [hapus, setHapus] = useState(false);
  const f = useFormSubmit(data || {});

  const load = () => api.get(`/admin/layanan/${id}`).then((r) => {
    const d = { ...r.data, harga: Number(r.data.harga), id_template: r.data.id_template ? String(r.data.id_template) : '' };
    setData(d); f.setValue(d);
  }).catch((e) => setError(e.message));
  useEffect(() => {
    api.get('/admin/template-laporan').then((r) => setTemplates(r.data.filter((t) => t.is_active))).catch(() => {});
    if (!baru) load(); else f.setValue(data);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <Loading />;
  const sections = LAYANAN(templates);

  const simpan = async (e) => {
    e.preventDefault();
    const body = pickFields(sections, f.value);
    const tes = body.jenis_layanan === 'Tes';
    body.id_template = !tes && body.id_template ? Number(body.id_template) : null;
    const r = await f.submit(
      () => (baru ? api.post('/admin/layanan', body) : api.put(`/admin/layanan/${id}`, body)),
      baru ? 'Layanan ditambahkan' : 'Perubahan layanan tersimpan');
    if (r) router.push('/admin/layanan');
  };

  return (
    <>
      <Link href="/admin/layanan" className="text-sm text-ink-soft hover:text-ink">Layanan & harga</Link>
      <PageHeader title={baru ? 'Tambah layanan' : data.nama_layanan} action={!baru && <Button variant="ghost-danger" onClick={() => setHapus(true)}>Hapus layanan</Button>} />
      <div className="grid gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_380px]">
        <form onSubmit={simpan} className="h-fit rounded-panel border border-line bg-white px-5 pt-6">
          <DynamicForm sections={sections} value={f.value} onChange={f.setValue} errors={f.errors} />
          <SaveBar saving={f.saving} label={baru ? 'Buat layanan' : 'Simpan perubahan'} />
        </form>
        {f.value.jenis_layanan === 'Tes'
          ? <p className="text-sm text-ink-faint">Layanan tes asesmen tidak memakai psikolog, sehingga tidak ada fee psikolog.</p>
          : <RingkasanFee harga={f.value.harga} />}
      </div>
      <ConfirmDialog open={hapus} onClose={() => setHapus(false)} title="Hapus layanan?" variant="danger" confirmLabel="Hapus"
        onConfirm={async () => { try { const r = await api.del(`/admin/layanan/${id}`); toast(r.message); router.replace('/admin/layanan'); } catch (e) { toast(e.message, 'error'); setHapus(false); } }}>
        Layanan yang sudah pernah dipesan tidak dihapus permanen, tetapi dinonaktifkan agar riwayat sesi tetap aman.
      </ConfirmDialog>
    </>
  );
}
