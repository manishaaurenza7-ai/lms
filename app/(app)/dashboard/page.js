import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getStats } from '@/lib/stats';
import { homeFor } from '@/lib/nav';
import { fmtDate, fmtMoney, tone } from '@/lib/format';
import Bars from '@/components/Bars';

export const dynamic = 'force-dynamic';

const ORDER = ['new', 'contacted', 'qualified', 'application', 'admitted', 'lost'];

export default async function Dashboard() {
  const user = await getUser();
  if (!user) redirect('/login');
  if (!['admin', 'counselor'].includes(user.role)) redirect(homeFor(user.role));

  const s = await getStats(user);
  const t = s.totals;
  const pipeline = ORDER.map((status) => ({
    label: status,
    n: (s.byStatus.find((x) => x.status === status) || { n: 0 }).n,
  }));
  const admitted = pipeline.find((p) => p.label === 'admitted').n;
  const conversion = t.leads ? Math.round((admitted / t.leads) * 1000) / 10 : 0;

  return (
    <div>
      <div className="page-head">
        <h1>Dashboard</h1>
        <span className="muted small">
          {user.role === 'counselor' ? 'Showing your leads and unassigned leads' : 'Whole organisation'}
        </span>
      </div>

      <div className="stats">
        <div className="stat"><div className="n">{t.leads.toLocaleString('en-IN')}</div><div className="l">Leads</div></div>
        <div className="stat"><div className="n">{t.leads_30.toLocaleString('en-IN')}</div><div className="l">New in 30 days</div></div>
        <div className="stat"><div className="n">{conversion}%</div><div className="l">Lead → admitted</div></div>
        <div className="stat"><div className="n">{t.students.toLocaleString('en-IN')}</div><div className="l">Students</div></div>
        <div className="stat"><div className="n">{t.enrolled.toLocaleString('en-IN')}</div><div className="l">Active enrollments</div></div>
        <div className="stat"><div className="n">{t.open_internships}</div><div className="l">Open internships</div></div>
        <div className="stat"><div className="n">{fmtMoney(t.revenue)}</div><div className="l">Collected</div></div>
        <div className="stat"><div className="n">{fmtMoney(t.pending)}</div><div className="l">Pending payments</div></div>
      </div>

      <div className="grid cols-2">
        <Bars title="Lead pipeline" items={pipeline} />
        <Bars title="Lead sources" items={s.bySource} />
        <Bars title="Enrollments by program type" items={s.byCategory} />
        <Bars title="Internship applications" items={s.appsByStatus} />
        <Bars title="Collected revenue, last 6 months" items={s.revenue} format={fmtMoney} />
        <div className="card">
          <h2>Latest leads</h2>
          {s.recent.length === 0 && <div className="muted">No leads yet.</div>}
          {s.recent.map((l) => (
            <div key={l.id} className="row spread" style={{ padding: '6px 0', borderTop: '1px solid var(--line)' }}>
              <div>
                <Link href={`/leads/${l.id}`}>{l.full_name}</Link>
                <div className="muted small">{l.interested_category || '—'} · {fmtDate(l.created_at)}</div>
              </div>
              <span className={'badge ' + tone(l.status)}>{l.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
