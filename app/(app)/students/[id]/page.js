import { notFound } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { RESOURCES, can } from '@/lib/resources';
import EntityDetail from '@/components/EntityDetail';

export const dynamic = 'force-dynamic';

export default async function StudentPage({ params }) {
  const user = await getUser();
  const r = RESOURCES.students;
  if (!user || !can(r, 'read', user) || !/^\d+$/.test(params.id)) notFound();
  return (
    <EntityDetail
      resource="students"
      id={params.id}
      caps={{
        canWrite: can(r, 'write', user),
        canDelete: can(r, 'delete', user),
        isAdmin: user.role === 'admin',
        canEnroll: can(RESOURCES.enrollments, 'write', user),
        canPay: can(RESOURCES.payments, 'write', user),
      }}
    />
  );
}
