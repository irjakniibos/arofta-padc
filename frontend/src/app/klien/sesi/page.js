'use client';

import Link from 'next/link';
import { useState } from 'react';
import PageHeader from '@/components/layout/PageHeader';
import Panel from '@/components/dashboard/Panel';
import Tabs from '@/components/ui/Tabs';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Pagination from '@/components/ui/Pagination';
import Table from '@/components/ui/Table';
import { Loading, ErrorState } from '@/components/ui/DataState';
import { useApi } from '@/lib/use-api';
import { MessageCircle, Wallet } from 'lucide-react';
import { jam, tanggal, rupiah } from '@/lib/format';
import { tautanWa, pesanPesanan } from '@/lib/whatsapp';
import { PER_HALAMAN } from '@/lib/config';

const BELUM_BAYAR = ['Menunggu Pembayaran', 'Ditolak'];

export default function SesiKlienPage() {
  const [waktu, setWaktu] = useState('mendatang');
  const [page, setPage] = useState(1);
  const { data, meta, error, loading, reload } = useApi('/klien/sesi', { waktu, page, limit: PER_HALAMAN });

  return (
    <>
      <PageHeader title="Jadwal & pembayaran" description="Status pesanan tes dan sesi konsultasi beserta pembayarannya." action={<Button href="/klien/booking">Pesan layanan</Button>} />
      <Tabs className="mb-4" value={waktu} onChange={(v) => { setWaktu(v); setPage(1); }}
        tabs={[{ value: 'mendatang', label: 'Mendatang' }, { value: 'lampau', label: 'Riwayat' }]} />
      {loading && !data && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <Panel>
          <Table rowKey="id_sesi" rows={data} empty={waktu === 'mendatang' ? 'Belum ada pesanan atau sesi mendatang.' : 'Belum ada riwayat.'}
            columns={[
              { key: 'jadwal', label: 'Jadwal', render: (s) => (
                <Link href={`/klien/sesi/${s.id_sesi}`} className="font-medium hover:text-violet-deep">
                  <span className="block">{tanggal(s.tanggal)}</span>
                  <span className="text-[13px] text-ink-soft tabular">
                    {s.waktu ? `${jam(s.waktu)} WIB, ${s.tipe_sesi === 'Online' ? 'online' : 'offline'}` : 'Tes daring, tanggal pesan'}
                  </span>
                </Link>) },
              { key: 'layanan', label: 'Layanan', render: (s) => <><span className="block">{s.layanan?.nama_layanan}</span><span className="text-[13px] text-ink-soft">{s.klien?.nama_lengkap}</span></> },
              { key: 'psikolog', label: 'Psikolog', render: (s) => s.psikolog?.nama_lengkap || '-' },
              { key: 'bayar', label: 'Pembayaran', render: (s) => s.pembayaran ? <><Badge status={s.pembayaran.status_pembayaran} /><span className="mt-1 block text-[13px] tabular text-ink-soft">{rupiah(s.pembayaran.total_bayar)}</span></> : '-' },
              { key: 'status', label: 'Status', render: (s) => <Badge status={s.tahap_tes || s.status_asesmen} /> },
              { key: 'aksi', label: 'Aksi', render: (s) => (
                <div className="flex flex-col items-start gap-2">
                {s.status_asesmen === 'Terdaftar' && BELUM_BAYAR.includes(s.pembayaran?.status_pembayaran) && (
                  <Link href={`/klien/sesi/${s.id_sesi}`}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-violet px-3 py-1.5 text-sm font-semibold text-white hover:bg-violet-deep">
                    <Wallet className="h-4 w-4" />Bayar dan konfirmasi
                  </Link>
                )}
                {s.status_asesmen === 'Terdaftar' && s.pembayaran?.status_pembayaran === 'Menunggu Verifikasi' && tautanWa(s.info_pembayaran?.kontak_whatsapp) && (
                  <a href={tautanWa(s.info_pembayaran.kontak_whatsapp, pesanPesanan(s))} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-mist">
                    <MessageCircle className="h-4 w-4" />Kirim ulang ke WhatsApp admin
                  </a>
                )}
                <Link
                  href={`/klien/sesi/${s.id_sesi}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-mist"
                >
                  Lihat detail
                  <span aria-hidden="true">›</span>
                </Link>
                </div>
              ) },
            ]} />
          <Pagination satuan="pesanan" meta={meta} onPage={setPage} />
        </Panel>
      )}
    </>
  );
}