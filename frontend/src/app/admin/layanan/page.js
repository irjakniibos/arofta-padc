'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import Panel from '@/components/dashboard/Panel';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import Pagination from '@/components/ui/Pagination';
import { Loading, ErrorState } from '@/components/ui/DataState';
import { useApi } from '@/lib/use-api';
import { rupiah, durasi } from '@/lib/format';
import { PER_HALAMAN } from '@/lib/config';

export default function LayananAdminPage() {
  const [page, setPage] = useState(1);
  const [jenis, setJenis] = useState('');
  const { data, meta, error, loading, reload } = useApi('/admin/layanan', { page, limit: PER_HALAMAN, jenis_layanan: jenis || undefined });
  
  return (
    <>
      <PageHeader title="Layanan & harga" description="Atur layanan, harga, dan template laporan untuk setiap layanan. Persentase fee psikolog diatur di menu Pengaturan."
        action={<Button href="/admin/layanan/baru"><Plus className="h-4 w-4" />Tambah layanan</Button>} />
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
  );
}