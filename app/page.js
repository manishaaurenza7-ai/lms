import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { homeFor } from '@/lib/nav';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await getUser();
  if (!user) redirect('/login');
  redirect(homeFor(user.role));
}
