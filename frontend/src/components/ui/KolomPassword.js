'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Input password dengan tombol mata untuk menampilkan/menyembunyikan isinya. Dipakai lewat <Input type="password" />. */
export default function KolomPassword({ className = '', disabled, ...props }) {
  const [lihat, setLihat] = useState(false);
  const Ikon = lihat ? EyeOff : Eye;
  return (
    <div className="relative">
      <input {...props} disabled={disabled} type={lihat ? 'text' : 'password'} className={`${className} pr-11`} />
      <button type="button" onClick={() => setLihat((v) => !v)} disabled={disabled} aria-pressed={lihat}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-control p-2 text-ink-faint hover:text-ink"
        aria-label={lihat ? 'Sembunyikan password' : 'Tampilkan password'}>
        <Ikon className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
