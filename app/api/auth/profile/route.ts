import { NextRequest, NextResponse } from 'next/server';
import { requireUser, setSessionCookies } from '@/lib/auth/session';
import { backendFetch, backendError } from '@/lib/server/backendProxy';

/** Update the caller's name and/or profile image. */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : undefined;
  const image = typeof body.profile_image_url === 'string' ? body.profile_image_url : undefined;
  if (name === '') {
    return NextResponse.json({ error: 'Nama tidak boleh kosong.' }, { status: 400 });
  }

  // The backend form replaces every field, so resend current bio/gender/birth date to keep them.
  const current = await backendFetch('/api/v1/auths/', { token: auth.token });
  if (!current.ok) return backendError(current, 'Gagal membaca profil.');

  const r = await backendFetch('/api/v1/auths/update/profile', {
    method: 'POST',
    token: auth.token,
    body: {
      name: name ?? current.data.name,
      profile_image_url: image ?? current.data.profile_image_url ?? '',
      bio: current.data.bio ?? null,
      gender: current.data.gender ?? null,
      date_of_birth: current.data.date_of_birth ?? null,
    },
  });
  if (!r.ok && image !== undefined && (r.status === 400 || r.status === 422)) {
    // Backend rejects SVG and oversized data URIs with a generic message.
    return NextResponse.json(
      { error: 'Foto tidak didukung. Gunakan PNG, JPG, GIF, atau WEBP berukuran kecil.' },
      { status: 400 }
    );
  }
  if (!r.ok) return backendError(r, 'Gagal menyimpan profil.');

  const user = {
    ...auth.user,
    name: r.data.name ?? auth.user.name,
    profile_image_url: r.data.profile_image_url ?? auth.user.profile_image_url,
  };
  const res = NextResponse.json({ success: true, user });
  setSessionCookies(res, auth.token, user); // keep the flowles_user cookie in sync
  return res;
}
