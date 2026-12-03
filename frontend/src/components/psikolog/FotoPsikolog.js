import Image from 'next/image';
import { inisial } from '@/lib/format';

/**
 * Foto bulat psikolog, atau inisial nama bila belum ada foto. Satu komponen untuk semua halaman.
 * src: URL dari lib/foto.js (fotoPsikolog). ukuran: diameter dalam piksel.
 * unoptimized: foto dilayani langsung oleh endpoint backend (sudah dibatasi 2 MB dan diberi ?v= versi),
 * sehingga tidak perlu diproses ulang oleh image optimizer Next.js.
 */
export default function FotoPsikolog({ src, nama, ukuran = 48, className = '', classInisial = 'bg-violet-tint text-violet-deep' }) {
  const gaya = { width: ukuran, height: ukuran };
  if (src) {
    return (
      <Image src={src} alt={`Foto ${nama}`} width={ukuran} height={ukuran} unoptimized
        className={`shrink-0 rounded-full object-cover ${className}`} style={gaya} />
    );
  }
  return (
    <span aria-hidden="true" style={{ ...gaya, fontSize: Math.round(ukuran * 0.36) }}
      className={`flex shrink-0 items-center justify-center rounded-full font-serif ${classInisial} ${className}`}>
      {inisial(nama)}
    </span>
  );
}
