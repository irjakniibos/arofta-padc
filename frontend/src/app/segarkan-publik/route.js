/**
 * Mengosongkan cache halaman publik setelah pengguna yang login mengubah data
 * (pengaturan, layanan, psikolog, ulasan). Dipanggil otomatis oleh lib/api.js.
 */
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { TAG_PUBLIK } from '@/lib/server-api';

const backend = (process.env.BACKEND_URL || 'http://localhost:5000').replace(/\/+$/, '');
const prefix = process.env.NEXT_PUBLIC_API_PREFIX || '/api/v1';

export async function POST(request) {
  const cookie = request.headers.get('cookie') || '';
  try {
    const res = await fetch(`${backend}${prefix}/auth/me`, { headers: { cookie }, cache: 'no-store' });
    if (!res.ok) return NextResponse.json({ success: false }, { status: 401 });
  } catch {
    return NextResponse.json({ success: false }, { status: 502 });
  }
  revalidateTag(TAG_PUBLIK);
  return NextResponse.json({ success: true });
}
