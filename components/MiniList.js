'use client';

import { useEffect, useState } from 'react';
import { RESOURCES, colDef } from '@/lib/resources';
import { api } from '@/lib/client-api';
import Cell from './Cell';

// Compact related-records table for detail pages (e.g. a student's payments).
// Renders nothing if the signed-in role has no access to the resource.
export default function MiniList({ resource, params, hide = [], title, action, reloadKey = 0 }) {
  const r = RESOURCES[resource];
  const [rows, setRows] = useState(null);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState('');
  const cols = r.list.filter((c) => !hide.includes(c));
  const query = new URLSearchParams({ ...params, size: '100' }).toString();

  useEffect(() => {
    let cancelled = false;
    api(`/api/${resource}?${query}`)
      .then((d) => !cancelled && setRows(d.rows))
      .catch((e) => {
        if (cancelled) return;
        if (e.status === 403) setDenied(true);
        else setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [resource, query, reloadKey]);

  if (denied) return null;

  return (
    <div className="card">
      <div className="row spread" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        {action}
      </div>
      {error && <div className="error">{error}</div>}
      {rows === null && !error && <div className="muted">Loading…</div>}
      {rows && rows.length === 0 && <div className="muted">None yet.</div>}
      {rows && rows.length > 0 && (
        <div className="table-wrap" style={{ border: 0 }}>
          <table>
            <thead>
              <tr>{cols.map((c) => <th key={c}>{colDef(r, c).label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {cols.map((c) => (
                    <Cell key={c} resource={r} name={c} row={row} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
