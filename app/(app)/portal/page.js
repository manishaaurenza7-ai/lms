import { notFound } from 'next/navigation';
import { getUser } from '@/lib/auth';
import Portal from '@/components/Portal';

export const dynamic = 'force-dynamic';

export default async function PortalPage() {
  const user = await getUser();
  if (!user || user.role !== 'student') notFound();
  return <Portal />;
}
