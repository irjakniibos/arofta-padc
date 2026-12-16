#!/usr/bin/env bash
# Menyalin GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET dari .env laptop (lewat stdin) ke .env server.
# Nilainya tidak ditampilkan. Baris lain dari stdin diabaikan.
set -euo pipefail
python3 -c "
import re, sys
p='/srv/arofta/backend.env'; s=open(p).read(); masuk=sys.stdin.read().replace('\r','')
for k in ('GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET'):
    m=re.search(rf'(?m)^\W*{k}=[\"\']?([\w.\-]+)[\"\']?\s*\$', masuk)
    if not m: sys.exit(f'GAGAL: {k} tidak ditemukan atau kosong. Tidak ada yang diubah.')
    s,n=re.subn(rf'(?m)^{k}=.*\$', lambda _: f'{k}={m[1]}', s); assert n==1, k
open(p,'w').write(s)
"
systemctl restart arofta-backend
for _ in $(seq 1 20); do curl -sf http://127.0.0.1:5000/api/v1/health >/dev/null && echo "BERHASIL: login Google diaktifkan" && exit 0; sleep 1; done
echo "GAGAL: backend tidak merespons"; exit 1
