import { PANDUAN_UMUM, PANDUAN_TES, panduanKonsultasi } from '@/lib/panduan';

function Daftar({ judul, items }) {
  return (
    <div>
      <h3 className="text-[15px] font-semibold">{judul}</h3>
      <ol className="mt-3 space-y-2.5">
        {items.map((t, i) => (
          <li key={i} className="flex gap-3 text-sm leading-relaxed text-ink-soft">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-violet-line text-[12px] font-semibold text-violet-deep tabular">{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Isi panduan pemesanan: hal umum, alur Tes asesmen, dan alur Konsultasi. */
export default function PanduanPemesanan({ batasJam }) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-[15px] font-semibold">Sebelum memesan</h3>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
          {PANDUAN_UMUM.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>
      <div className="grid gap-6 [&>*]:min-w-0 md:grid-cols-2">
        <Daftar judul="Memesan tes asesmen" items={PANDUAN_TES} />
        <Daftar judul="Memesan konsultasi" items={panduanKonsultasi(Number(batasJam) || 3)} />
      </div>
    </div>
  );
}
