'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client-api';
import { fmtDate, fmtMoney, tone } from '@/lib/format';

export default function Portal() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('learn');
  const [applying, setApplying] = useState(null); // internship being applied to
  const [note, setNote] = useState('');
  const [applyError, setApplyError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api('/api/portal/me')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(lessonId, done) {
    // optimistic update
    setData((d) => ({
      ...d,
      courses: d.courses.map((c) => ({
        ...c,
        lessons: c.lessons.map((l) => (l.id === lessonId ? { ...l, done } : l)),
      })),
    }));
    try {
      await api('/api/portal/progress', { method: 'POST', body: { lesson_id: lessonId, done } });
    } catch (e) {
      setError(e.message);
      load();
    }
  }

  async function apply(e) {
    e.preventDefault();
    setBusy(true);
    setApplyError('');
    try {
      await api('/api/portal/apply', { method: 'POST', body: { internship_id: applying.id, cover_note: note } });
      setApplying(null);
      setNote('');
      load();
    } catch (err) {
      setApplyError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) return <div className="error">{error}</div>;
  if (!data) return <div className="muted">Loading…</div>;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Welcome, {data.student ? data.student.full_name : 'student'}</h1>
          {data.student && <div className="muted small">Enrollment no. {data.student.enrollment_no || '—'}</div>}
        </div>
      </div>
      {error && <div className="error">{error}</div>}

      <div className="tabs">
        {[
          ['learn', 'My learning'],
          ['intern', 'Internships'],
          ['pay', 'Payments'],
        ].map(([k, label]) => (
          <button key={k} className={'tab' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'learn' && (
        <div>
          <div className="card">
            <h2>My programs</h2>
            {data.programs.length === 0 && <div className="muted">You are not enrolled in a program yet.</div>}
            {data.programs.map((p) => (
              <div key={p.id} className="row spread" style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
                <div>
                  <b>{p.program}</b>
                  <div className="muted small">{p.category}{p.university ? ` · ${p.university}` : ''}{p.batch ? ` · Batch ${p.batch}` : ''}</div>
                </div>
                <span className={'badge ' + tone(p.status)}>{p.status}</span>
              </div>
            ))}
          </div>

          {data.courses.map((c) => {
            const done = c.lessons.filter((l) => l.done).length;
            const pct = c.lessons.length ? Math.round((done / c.lessons.length) * 100) : 0;
            return (
              <div className="card" key={c.id}>
                <div className="row spread">
                  <h2 style={{ margin: 0 }}>{c.title}</h2>
                  <span className="muted small">{done}/{c.lessons.length} lessons · {pct}%</span>
                </div>
                <div className="progress" style={{ margin: '10px 0 6px' }}><div style={{ width: pct + '%' }} /></div>
                {c.lessons.map((l) => (
                  <div className="lesson" key={l.id}>
                    <input type="checkbox" checked={l.done} onChange={(e) => toggle(l.id, e.target.checked)} aria-label={`Mark ${l.title} complete`} />
                    <div className="grow">
                      <div>
                        <b>{l.title}</b>{' '}
                        <span className="badge info">{l.content_type}</span>
                        {l.duration_min ? <span className="muted small"> · {l.duration_min} min</span> : null}
                      </div>
                      {l.content_url && (
                        <div><a href={l.content_url} target="_blank" rel="noopener noreferrer">Open content ↗</a></div>
                      )}
                      {l.body && <div className="body">{l.body}</div>}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
          {data.programs.length > 0 && data.courses.length === 0 && (
            <div className="card muted">Course content for your programs has not been published yet.</div>
          )}
        </div>
      )}

      {tab === 'intern' && (
        <div className="grid cols-2">
          {data.internships.length === 0 && <div className="card muted">No open internships right now.</div>}
          {data.internships.map((i) => (
            <div className="card" key={i.id} style={{ marginTop: 0 }}>
              <div className="row spread">
                <h2 style={{ margin: 0 }}>{i.title}</h2>
                {i.application_status && <span className={'badge ' + tone(i.application_status)}>{i.application_status}</span>}
              </div>
              <div className="muted">{i.company}{i.location ? ` · ${i.location}` : ''} · {i.mode}</div>
              <div className="small" style={{ margin: '8px 0' }}>
                {i.stipend ? `${fmtMoney(i.stipend)}/month · ` : ''}
                {i.duration_weeks ? `${i.duration_weeks} weeks · ` : ''}
                {i.deadline ? `Apply by ${fmtDate(i.deadline)}` : 'Open'}
              </div>
              {i.skills && <div className="small muted">Skills: {i.skills}</div>}
              {i.description && <p style={{ whiteSpace: 'pre-wrap' }}>{i.description}</p>}
              {!i.application_status && (
                <button className="btn primary" onClick={() => setApplying(i)}>Apply</button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'pay' && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Date</th><th>Amount</th><th>Method</th><th>Status</th><th>Reference</th></tr>
            </thead>
            <tbody>
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td>{fmtDate(p.paid_on)}</td>
                  <td>{fmtMoney(p.amount)}</td>
                  <td>{p.method || ''}</td>
                  <td><span className={'badge ' + tone(p.status)}>{p.status}</span></td>
                  <td>{p.reference || ''}</td>
                </tr>
              ))}
              {data.payments.length === 0 && (
                <tr><td className="empty" colSpan={5}>No payments recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {applying && (
        <div className="backdrop">
          <form className="modal narrow" onSubmit={apply}>
            <div className="modal-head">
              <h2 style={{ margin: 0 }}>Apply: {applying.title}</h2>
              <button type="button" className="btn small" onClick={() => setApplying(null)}>Close</button>
            </div>
            {applyError && <div className="error">{applyError}</div>}
            <div className="field">
              <label>Cover note (optional)</label>
              <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
            </div>
            <div className="modal-foot">
              <span />
              <button className="btn primary" disabled={busy}>{busy ? 'Sending…' : 'Submit application'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
