import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default function RootPage() {
  const cookieStore = cookies();
  const token = cookieStore.get('flowles_token')?.value;
  const role = cookieStore.get('flowles_role')?.value;

  if (!token) {
    redirect('/login');
  }

  if (role === 'admin') {
    redirect('/admin');
  }

  redirect('/dashboard');
}
