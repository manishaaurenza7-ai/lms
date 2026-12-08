'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RESOURCES } from '@/lib/resources';
import { api } from '@/lib/client-api';
import { fmtDate } from '@/lib/format';
import Value from './Value';
import FormModal from './FormModal';
import MiniList from './MiniList';
import RefPicker from './RefPicker';

// Detail page for a lead or a student: profile, related records, activity timeline, actions.
export default function EntityDetail({ resource, id, caps }) {
  const r = RESOURCES[resource];
  const entity = resource === 'leads' ? 'lead' : 'student';
  const router = useRouter();

  const [row, setRow] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [activities, setActivities] = useState(null);
  const [kind, setKind] = useState('note');
  const [body, setBody] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteError, setNoteError] = useState('');
  const [converting, setConverting] = useState(false);
  const [program, setProgram] = useState({ id: '', label: '' });
  const [batch, setBatch] = useState('');
  const [convertError, setConvertError] = useState('');
  const [loginInfo, setLoginInfo] = useState(null);
  const [loginError, setLoginError] = useState('');
  const [sub, setSub] = useState(null); // 'enrollments' | 'payments' | null
  const [subKey, setSubKey] = useState(0);

  const loadRow = useCallback(() => {
    api(`/api/${resource}/${id}`)
      .then(setRow)
      .catch((e) => {
        // The record was deleted from the edit dialog: go back to the list.
        if (e.status === 404) router.push(`/${resource}`);
        else setError(e.message);
      });
  }, [resource, id, router]);

  const loadActivities = useCallback(() => {
    api(`/api/activities?entity=${entity}&entity_id=${id}&size=100`)
      .then((d) => setActivities(d.rows))
      .catch(() => setActivities(false)); // false = no access
  }, [entity, id]);

  useEffect(() => {
    loadRow();
    loadActivities();
  }, [loadRow, loadActivities]);

  async function addNote(e) {
    e.preventDefault();
    setNoteBusy(true);
    setNoteError('');
    try {
      await api('/api/activities', { method: 'POST', body: { entity, entity_id: Number(id), kind, body } });
      setBody('');
      loadActivities();
    } catch (err) {
      setNoteError(err.message);
    } finally {
      setNoteBusy(false);
    }
  }

  async function convert(e) {
    e.preventDefault();
    setConvertError('');
    try {
      const res = await api('/api/actions/convert-lead', {
        method: 'POST',
        body: { lead_id: Number(id), program_id: program.id || null, batch },
      });
      router.push(`/students/${res.student_id}`);
    } catch (err) {
      setConvertError(err.message);
    }
  }

  async function makeLogin(reset) {
    setLoginError('');
    try {
      const res = await api('/api/actions/student-login', { method: 'POST', body: { student_id: Number(id), reset } });
      setLoginInfo(res);
    } catch (err) {
      if (err.status === 409 && window.confirm('A login already exists. Reset its password?')) {
        makeLogin(true);
      } else {
        setLoginError(err.message);
      }
    }
  }

  if (error) return <div className="error">{error}</div>;
  if (!row) return <div className="muted">Loading…</div>;

  const fields = Object.entries(r.columns).filter(([, c]) => c.type !== 'password');
  const title = row.full_name;

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="small"><Link href={`/${resource}`}>← {r.label}</Link></div>
          <h1>{title}</h1>
        </div>
        <div className="row wrap">
          {resource === 'leads' && caps.canWrite && row.status !== 'admitted' && (
            <button className="btn primary" onClick={() => setConverting(true)}>Convert to student</button>
          )}
          {resource === 'students' && caps.isAdmin && (
            <button className="btn" onClick={() => makeLogin(false)}>Create portal login</button>
          )}
          {caps.canWrite && <button className="btn" onClick={() => setEditing(true)}>Edit</button>}
        </div>
      </div>

      {loginError && <div className="error">{loginError}</div>}
      {loginInfo && (
        <div className="notice">
          Portal login ready for <b>{loginInfo.email}</b>. Temporary password (shown once):{' '}
          <code style={{ fontSize: 15 }}>{loginInfo.temp_password}</code>. The student must change it at first sign-in.
        </div>
      )}

      <div className="grid cols-2">
        <div className="card">
          <h2>Profile</h2>
          <dl className="kv">
            {fields.map(([name, c]) => (
              <div key={name} style={{ display: 'contents' }}>
                <dt>{c.label}</dt>
                <dd><Value column={c} row={row} name={name} /></dd>
              </div>
            ))}
            <dt>Created</dt>
            <dd>{fmtDate(row.created_at)}</dd>
          </dl>
        </div>

        {activities !== false && (
          <div className="card">
            <h2>Activity</h2>
            {caps.canWrite && (
              <form onSubmit={addNote} style={{ marginBottom: 14 }}>
                <div className="row" style={{ marginBottom: 8 }}>
                  <select className="input" style={{ width: 130 }} value={kind} onChange={(e) => setKind(e.target.value)}>
                    {RESOURCES.activities.columns.kind.options.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                  <button className="btn primary" disabled={noteBusy || !body.trim()}>Add</button>
                </div>
                <textarea className="input" placeholder="What happened? Next steps?" value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} />
                {noteError && <div className="error">{noteError}</div>}
              </form>
            )}
            <div className="timeline">
              {activities === null && <div className="muted">Loading…</div>}
              {activities && activities.length === 0 && <div className="muted">No activity yet.</div>}
              {activities &&
                activities.map((a) => (
                  <div className="item" key={a.id}>
                    <div className="small muted">
                      <span className="badge info">{a.kind}</span> {a.user_id__label || 'System'} · {fmtDate(a.created_at)}
                    </div>
                    <div className="body">{a.body}</div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {resource === 'students' && (
        <div className="mt">
          <MiniList
            resource="enrollments"
            params={{ student_id: id }}
            hide={['student_id']}
            title="Enrollments"
            reloadKey={subKey}
            action={caps.canEnroll && <button className="btn small" onClick={() => setSub('enrollments')}>+ Enroll in program</button>}
          />
          <MiniList
            resource="payments"
            params={{ student_id: id }}
            hide={['student_id']}
            title="Payments"
            reloadKey={subKey}
            action={caps.canPay && <button className="btn small" onClick={() => setSub('payments')}>+ Record payment</button>}
          />
          <MiniList resource="applications" params={{ student_id: id }} hide={['student_id']} title="Internship applications" reloadKey={subKey} />
        </div>
      )}

      {editing && (
        <FormModal
          resource={resource}
          row={row}
          canDelete={caps.canDelete}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            loadRow();
          }}
        />
      )}

      {sub && (
        <FormModal
          resource={sub}
          row={null}
          initial={{ student_id: Number(id), student_id__label: row.full_name }}
          onClose={() => setSub(null)}
          onSaved={() => {
            setSub(null);
            setSubKey((n) => n + 1);
          }}
        />
      )}

      {converting && (
        <div className="backdrop">
          <form className="modal narrow" onSubmit={convert}>
            <div className="modal-head">
              <h2 style={{ margin: 0 }}>Convert to student</h2>
              <button type="button" className="btn small" onClick={() => setConverting(false)}>Close</button>
            </div>
            <p className="muted small">
              Creates a student record from this lead, marks the lead as admitted, and optionally enrols them in a program.
            </p>
            {convertError && <div className="error">{convertError}</div>}
            <div className="field" style={{ marginBottom: 12 }}>
              <label>Program (optional)</label>
              <RefPicker resource="programs" value={program.id} label={program.label} onChange={(pid, label) => setProgram({ id: pid, label })} />
            </div>
            <div className="field">
              <label>Batch (optional)</label>
              <input className="input" value={batch} onChange={(e) => setBatch(e.target.value)} maxLength={100} />
            </div>
            <div className="modal-foot">
              <span />
              <button className="btn primary">Convert</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
