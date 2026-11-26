import { redirect } from 'next/navigation';

/** Settings (service token and main model) was merged into Admin > Koneksi AI. */
export default function AdminSettingsPage() {
  redirect('/admin/ai');
}
