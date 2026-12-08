'use client';

import { useState } from 'react';
import { RESOURCES } from '@/lib/resources';
import { api } from '@/lib/client-api';
import RefPicker from './RefPicker';

// Create / edit dialog generated from the column config of a resource.
// `row` = existing record (edit) or null (create). `initial` pre-fills a new record.
export default function FormModal({ resource, row, initial, canDelete, onClose, onSaved }) {
  const r = RESOURCES[resource];
  const editable = Object.entries(r.columns).filter(([, c]) => !c.readOnly);

  const [values, setValues] = useState(() => {
    const v = {};
    const labels = {};
    for (const [name, c] of editable) {
      if (row) {
        v[name] = c.type === 'password' ? '' : row[name] ?? (c.type === 'boolean' ? false : '');
      } else if (initial && initial[name] !== undefined) {
        v[name] = initial[name];
      } else {
        v[name] = c.default !== undefined ? c.default : c.type === 'boolean' ? false : '';
      }
      if (c.type === 'ref') {
        labels[name] = (row && row[name + '__label']) || (initial && initial[name + '__label']) || '';
      }
    }
    return { v, labels };
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (name, val) => setValues((s) => ({ ...s, v: { ...s.v, [name]: val } }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (row) await api(`/api/${resource}/${row.id}`, { method: 'PUT', body: values.v });
      else await api(`/api/${resource}`, { method: 'POST', body: values.v });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete this ${r.singular.toLowerCase()}? This cannot be undone.`)) return;
    setBusy(true);
    setError('');
    try {
      await api(`/api/${resource}/${row.id}`, { method: 'DELETE' });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function input(name, c) {
    const val = values.v[name];
    const id = 'f_' + name;
    switch (c.type) {
      case 'textarea':
        return <textarea id={id} className="input" value={val} onChange={(e) => set(name, e.target.value)} required={c.required} />;
      case 'select':
        return (
          <select id={id} className="input" value={val} onChange={(e) => set(name, e.target.value)} required={c.required}>
            {!c.required && <option value="">—</option>}
            {c.required && val === '' && <option value="">Select…</option>}
            {c.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        );
      case 'boolean':
        return (
          <label className="check">
            <input id={id} type="checkbox" checked={!!val} onChange={(e) => set(name, e.target.checked)} />
            <span>{c.label}</span>
          </label>
        );
      case 'ref':
        return (
          <RefPicker
            resource={c.resource}
            value={val}
            label={values.labels[name]}
            required={c.required}
            onChange={(id2) => set(name, id2)}
          />
        );
      case 'date':
        return <input id={id} className="input" type="date" value={val} onChange={(e) => set(name, e.target.value)} required={c.required} />;
      case 'number':
        return <input id={id} className="input" type="number" step={c.int ? 1 : 'any'} min={c.min} value={val} onChange={(e) => set(name, e.target.value)} required={c.required} />;
      case 'email':
        return <input id={id} className="input" type="email" value={val} onChange={(e) => set(name, e.target.value)} required={c.required} />;
      case 'phone':
        return <input id={id} className="input" type="tel" value={val} onChange={(e) => set(name, e.target.value)} required={c.required} />;
      case 'url':
        return <input id={id} className="input" type="url" value={val} onChange={(e) => set(name, e.target.value)} required={c.required} />;
      case 'password':
        return (
          <input
            id={id}
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={72}
            placeholder={row ? 'Leave blank to keep current' : ''}
            value={val}
            onChange={(e) => set(name, e.target.value)}
            required={c.required && !row}
          />
        );
      default:
        return <input id={id} className="input" value={val} onChange={(e) => set(name, e.target.value)} required={c.required} />;
    }
  }

  return (
    <div className="backdrop">
      <form className="modal" onSubmit={save}>
        <div className="modal-head">
          <h2 style={{ margin: 0 }}>{row ? 'Edit' : 'New'} {r.singular.toLowerCase()}</h2>
          <button type="button" className="btn small" onClick={onClose}>Close</button>
        </div>
        {error && <div className="error">{error}</div>}
        <div className="fields">
          {editable.map(([name, c]) => (
            <div key={name} className={'field' + (c.type === 'textarea' ? ' full' : '')}>
              {c.type !== 'boolean' && <label htmlFor={'f_' + name}>{c.label}{c.required ? ' *' : ''}</label>}
              {input(name, c)}
            </div>
          ))}
        </div>
        <div className="modal-foot">
          <div>
            {row && canDelete && (
              <button type="button" className="btn danger" onClick={remove} disabled={busy}>Delete</button>
            )}
          </div>
          <div className="row">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
