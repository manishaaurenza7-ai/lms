'use client';

import { useState } from 'react';
import { api } from '@/lib/client-api';

export default function AccountPage() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (next !== again) {
      setError('The new passwords do not match');
      return;
    }
    setBusy(true);
    try {
      await api('/api/auth/password', { method: 'POST', body: { current, next } });
      window.location.href = '/';
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <form className="box" onSubmit={submit}>
        <h1>Change password</h1>
        <p className="muted">Choose a new password of at least 10 characters.</p>
        {error && <div className="error">{error}</div>}
        <div className="field">
          <label htmlFor="cur">Current (temporary) password</label>
          <input id="cur" className="input" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="new">New password</label>
          <input id="new" className="input" type="password" autoComplete="new-password" minLength={10} maxLength={72} required value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="again">Repeat new password</label>
          <input id="again" className="input" type="password" autoComplete="new-password" minLength={10} maxLength={72} required value={again} onChange={(e) => setAgain(e.target.value)} />
        </div>
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
      </form>
    </div>
  );
}
