import { notFound } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { RESOURCES, can } from '@/lib/resources';
import ResourceTable from '@/components/ResourceTable';

export const dynamic = 'force-dynamic';

export default async function ResourcePage({ params }) {
  const key = params.resource;
  if (!Object.prototype.hasOwnProperty.call(RESOURCES, key) || key === 'activities') notFound();
  const r = RESOURCES[key];
  const user = await getUser();
  if (!user || !can(r, 'read', user)) notFound();

  return (
    <ResourceTable
      resource={key}
      canWrite={can(r, 'write', user)}
      canDelete={can(r, 'delete', user)}
      isAdmin={user.role === 'admin'}
    />
  );
}
