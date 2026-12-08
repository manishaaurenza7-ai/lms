import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { navFor } from '@/lib/nav';
import Shell from '@/components/Shell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  const user = await getUser();
  if (!user) redirect('/login');
  if (user.must_change) redirect('/account');
  return (
    <Shell user={{ name: user.name, email: user.email, role: user.role }} nav={navFor(user.role)}>
      {children}
    </Shell>
  );
}
