'use client';

import { useEffect, useState } from 'react';
import { RESOURCES, colDef } from '@/lib/resources';
import { api } from '@/lib/client-api';
import Cell from './Cell';
import FormModal from './FormModal';
import ImportLeads from './ImportLeads';

const SIZE = 25;
const SORTABLE = ['text', 'email', 'phone', 'number', 'date', 'select'];

export default function ResourceTable({ resource, canWrite, canDelete, isAdmin }) {
  const r = RESOURCES[resource];
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [importing, setImporting] = useState(false);
  const [reload, setReload] = useState(0);

  const selectFilters = (r.filters || []).filter((f) => r.columns[f] && r.columns[f].type === 'select');

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [qInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), size: String(SIZE) });
    if (q) p.set('q', q);
    for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
    if (sort) {
      p.set('sort', sort.col);
      p.set('dir', sort.dir);
    }
    api(`/api/${resource}?${p.toString()}`)
      .then((d) => {
        if (cancelled) return;
        setRows(d.rows);
        setTotal(d.total);
        setError('');
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [resource, page, q, filters, sort, reload]);

  function toggleSort(col) {
    setPage(1);
    setSort((s) => (s && s.col === col ? (s.dir === 'asc' ? { col, dir: 'desc' } : null) : { col, dir: 'asc' }));
  }

  function exportUrl() {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
    return `/api/export/${resource}?${p.toString()}`;
  }

  const pages = Math.max(1, Math.ceil(total / SIZE));
  const from = total === 0 ? 0 : (page - 1) * SIZE + 1;
  const to = Math.min(total, page * SIZE);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{r.label}</h1>
          <div className="muted small">{total.toLocaleString()} record{total === 1 ? '' : 's'}</div>
        </div>
        <div className="row wrap">
          {isAdmin && (
            <a className="btn" href={exportUrl()}>Export CSV</a>
          )}
          {canWrite && resource === 'leads' && (
            <button className="btn" onClick={() => setImporting(true)}>Import CSV</button>
          )}
          {canWrite && (
            <button className="btn primary" onClick={() => setEditing(null)}>+ New {r.singular.toLowerCase()}</button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <input
          className="input search"
          placeholder={`Search ${r.label.toLowerCase()}…`}
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
        />
        {selectFilters.map((f) => (
          <select
            key={f}
            className="input"
            value={filters[f] || ''}
            onChange={(e) => {
              setPage(1);
              setFilters((s) => ({ ...s, [f]: e.target.value }));
            }}
          >
            <option value="">{r.columns[f].label}: all</option>
            {r.columns[f].options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        ))}
      </div>

      {error && <div className="error">{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {r.list.map((name) => {
                const c = colDef(r, name);
                const sortable = name === 'created_at' || SORTABLE.includes(c.type);
                const active = sort && sort.col === name;
                return (
                  <th key={name} className={sortable ? 'sortable' : ''} onClick={sortable ? () => toggleSort(name) : undefined}>
                    {c.label}{active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                  </th>
                );
              })}
              {canWrite && <th />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {r.list.map((name, i) => (
                  <Cell key={name} resource={r} name={name} row={row} link={i === 0 && r.detail ? `${r.detail}/${row.id}` : null} />
                ))}
                {canWrite && (
                  <td className="right">
                    <button className="btn small" onClick={() => setEditing(row)}>Edit</button>
                  </td>
                )}
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td className="empty" colSpan={r.list.length + 1}>Nothing here yet.</td>
              </tr>
            )}
            {loading && rows.length === 0 && (
              <tr>
                <td className="empty" colSpan={r.list.length + 1}>Loading…</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="pager">
        <span className="muted small">
          {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()} {loading ? '· loading…' : ''}
        </span>
        <div className="row">
          <button className="btn small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="small muted">Page {page} / {pages}</span>
          <button className="btn small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>

      {editing !== undefined && (
        <FormModal
          resource={resource}
          row={editing}
          canDelete={canDelete}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            setReload((n) => n + 1);
          }}
        />
      )}
      {importing && (
        <ImportLeads
          onClose={() => setImporting(false)}
          onDone={() => {
            setPage(1);
            setReload((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
