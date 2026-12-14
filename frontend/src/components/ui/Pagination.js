'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Nomor halaman yang ditampilkan: 1 … (sekitar halaman aktif) … terakhir. */
function daftarHalaman(page, pages) {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const urut = [...set].sort((a, b) => a - b);
  const out = [];
  urut.forEach((n, i) => {
    if (i && n - urut[i - 1] > 1) out.push(`jeda-${n}`);
    out.push(n);
  });
  return out;
}

/**
 * Jumlah data + navigasi halaman di bawah tabel. Jumlah selalu tampil walau hanya satu halaman.
 * satuan: kata benda data, mis. "layanan", "klien".
 */
export default function Pagination({ meta, onPage, satuan = 'data' }) {
  if (!meta || !meta.total) return null;
  const { page, limit, total, total_pages: pages } = meta;
  const awal = (page - 1) * limit + 1;
  const akhir = Math.min(page * limit, total);
  const tombol = 'min-w-8 rounded-control border px-2 py-1 text-sm tabular disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
      <span className="text-ink-soft">
        {pages > 1 ? <>Menampilkan <span className="tabular">{awal}–{akhir}</span> dari </> : 'Total '}
        <span className="font-semibold text-ink tabular">{total}</span> {satuan}
      </span>
      {pages > 1 && (
        <nav aria-label="Navigasi halaman" className="flex items-center gap-1">
          <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Halaman sebelumnya"
            className={`${tombol} border-line hover:bg-mist`}><ChevronLeft className="h-4 w-4" /></button>
          {daftarHalaman(page, pages).map((n) => (typeof n === 'string'
            ? <span key={n} className="px-1 text-ink-faint">…</span>
            : (
              <button key={n} type="button" onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}
                className={`${tombol} ${n === page ? 'border-violet bg-violet text-white' : 'border-line hover:bg-mist'}`}>{n}</button>
            )))}
          <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Halaman berikutnya"
            className={`${tombol} border-line hover:bg-mist`}><ChevronRight className="h-4 w-4" /></button>
        </nav>
      )}
    </div>
  );
}

/** Pagination di sisi browser untuk daftar pendek yang diambil sekaligus dari API (mis. template, rekap fee). */
export function usePaginasiLokal(rows, perHalaman) {
  const [page, setPage] = useState(1);
  const total = rows?.length || 0;
  const pages = Math.ceil(total / perHalaman) || 0;
  useEffect(() => { if (page > 1 && page > pages) setPage(Math.max(pages, 1)); }, [page, pages]);
  const isi = useMemo(() => (rows ? rows.slice((page - 1) * perHalaman, page * perHalaman) : rows), [rows, page, perHalaman]);
  return { rows: isi, meta: { page, limit: perHalaman, total, total_pages: pages }, setPage };
}
