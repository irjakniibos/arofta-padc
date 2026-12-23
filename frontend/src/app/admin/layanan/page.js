'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Pencil } from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import Panel from '@/components/dashboard/Panel';
import Tabs from '@/components/ui/Tabs';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Select } from '@/components/ui/Field';
import Pagination, { usePaginasiLokal } from '@/components/ui/Pagination';
import DynamicForm from '@/components/form/DynamicForm';
import { useFormSubmit } from '@/components/form/useForm';
import { Loading, ErrorState } from '@/components/ui/DataState';
import { useApi } from '@/lib/use-api';
import { api } from '@/lib/api';
import { rupiah, durasi } from '@/lib/format';
import { pickFields } from '@/lib/form-defs';
import { KATEGORI_FEE } from '@/lib/form-defs-admin';
import { PER_HALAMAN } from '@/lib/config';

function KategoriFeeTab() {
  const { data, error, loading, reload } = useApi('/admin/kategori-fee');
  const hal = usePaginasiLokal(data, PER_HALAMAN);
  const f = useFormSubmit({});
  const [edit, setEdit] = useState(null);
  
  const buka = (row) => { 
    f.setValue(row === 'baru' ? { is_active: true } : { ...row, nominal_default: Number(row.nominal_default) }); 
    setEdit(row); 
  };
  
  const simpan = async (e) => {
    e.preventDefault();
    const body = pickFields(KATEGORI_FEE, f.value);
    const ok = await f.submit(() => (edit === 'baru' ? api.post('/admin/kategori-fee', body) : api.put(`/admin/kategori-fee/${edit.id_kategori_fee}`, body)), 'Kategori fee tersimpan');
    if (ok) { setEdit(null); reload(); }
  };
  
  if (loading && !data) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  
  return (
    <Panel title="Kategori fee psikolog" action={<Button size="sm" onClick={() => buka('baru')}><Plus className="h-4 w-4" />Tambah kategori</Button>}>
      <Table rowKey="id_kategori_fee" rows={hal.rows} columns={[
        { key: 'nama', label: 'Kategori', render: (k) => <><span className="block font-medium">{k.nama_kategori}</span>{k.keterangan && <span className="text-[13px] text-ink-faint">{k.keterangan}</span>}</> },
        { key: 'nominal', label: 'Nominal default', className: 'tabular', render: (k) => rupiah(k.nominal_default) },
        { key: 'status', label: 'Status', render: (k) => <Badge tone={k.is_active ? 'success' : 'neutral'}>{k.is_active ? 'Aktif' : 'Nonaktif'}</Badge> },
        { key: 'aksi', label: '', render: (k) => <button type="button" onClick={() => buka(k)} className="rounded-control p-1.5 text-ink-soft hover:bg-mist" aria-label="Ubah"><Pencil className="h-4 w-4" /></button> },
      ]} />
      <Pagination satuan="kategori fee" meta={hal.meta} onPage={hal.setPage} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'baru' ? 'Tambah kategori fee' : 'Ubah kategori fee'}>
        <form onSubmit={simpan}>
          <DynamicForm sections={KATEGORI_FEE} value={f.value} onChange={f.setValue} errors={f.errors} />
          <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setEdit(null)}>Batal</Button><Button type="submit" loading={f.saving}>Simpan</Button></div>
        </form>
      </Modal>
    </Panel>
  );
}

export default function LayananAdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState('layanan');
  const [page, setPage] = useState(1);
  const [jenis, setJenis] = useState('');
  const { data, meta, error, loading, reload } = useApi(tab === 'layanan' ? '/admin/layanan' : null, { page, limit: PER_HALAMAN, jenis_layanan: jenis || undefined });
  
  return (
    <>
      <PageHeader title="Layanan & harga" description="Atur layanan, harga, dan template laporan untuk setiap layanan. Persentase fee psikolog diatur di menu Pengaturan."
        action={tab === 'layanan' && <Button href="/admin/layanan/baru"><Plus className="h-4 w-4" />Tambah layanan</Button>} />
      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[{ value: 'layanan', label: 'Layanan' }, { value: 'fee', label: 'Kategori fee' }]} />
      {tab === 'fee' ? <KategoriFeeTab /> : (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <Select aria-label="Jenis layanan" className="w-full sm:w-56" value={jenis} placeholder="Semua jenis layanan"
              options={[{ value: 'Tes', label: 'Tes asesmen' }, { value: 'Konsultasi', label: 'Konsultasi' }]}
              onChange={(e) => { setJenis(e.target.value); setPage(1); }} />
          </div>
          {loading && !data && <Loading />}
          {error && <ErrorState message={error} onRetry={reload} />}
          {data && (
            <Panel>
              {/* onRowClick telah dihapus di sini */}
              <Table rowKey="id_layanan" rows={data} empty={jenis ? `Belum ada layanan ${jenis === 'Tes' ? 'tes asesmen' : 'konsultasi'}.` : 'Belum ada layanan.'} 
                columns={[
                  { key: 'nama', label: 'Layanan', render: (l) => <><span className="block font-medium">{l.nama_layanan}</span><span className="text-[13px] text-ink-faint">{l.kategori}</span></> },
                  { key: 'jenis', label: 'Jenis layanan', render: (l) => (l.jenis_layanan === 'Tes' ? 'Tes asesmen' : 'Konsultasi') },
                  { key: 'harga', label: 'Harga', className: 'tabular', render: (l) => rupiah(l.harga) },
                  { key: 'durasi', label: 'Durasi', render: (l) => (l.jenis_layanan === 'Tes' ? <span className="text-ink-faint">-</span> : durasi(l.durasi_menit)) },
                  { key: 'template', label: 'Template laporan', render: (l) => (l.jenis_layanan === 'Tes' ? <span className="text-ink-faint">-</span> : l.template?.nama_template || <span className="text-ink-faint">Tanpa laporan</span>) },
                  { key: 'status', label: 'Status', render: (l) => <Badge tone={l.is_active ? 'success' : 'neutral'}>{l.is_active ? 'Aktif' : 'Nonaktif'}</Badge> },
                  { 
                    key: 'aksi', 
                    label: 'Aksi', 
                    render: (l) => (
                      <Link
                        href={`/admin/layanan/${l.id_layanan}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-mist"
                      >
                        Lihat detail
                        <span aria-hidden="true">›</span>
                      </Link>
                    ) 
                  },
                ]} />
              <Pagination satuan="layanan" meta={meta} onPage={setPage} />
            </Panel>
          )}
        </>
      )}
    </>
  );
}