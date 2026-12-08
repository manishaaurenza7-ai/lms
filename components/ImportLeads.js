'use client';

import { useState } from 'react';
import { parseCsv } from '@/lib/csv';
import { api } from '@/lib/client-api';

const CHUNK = 1000;

const ALIASES = {
  full_name: ['full_name', 'name', 'full name', 'student name', 'lead name'],
  email: ['email', 'e-mail', 'email address'],
  phone: ['phone', 'mobile', 'phone number', 'contact'],
  city: ['city', 'location'],
  source: ['source', 'lead source'],
  interested_category: ['interested_category', 'interest', 'interested in', 'category', 'program type'],
};

function mapRows(matrix) {
  if (matrix.length < 2) return [];
  const header = matrix[0].map((h) => h.trim().toLowerCase());
  const idx = {};
  for (const [field, names] of Object.entries(ALIASES)) {
    idx[field] = header.findIndex((h) => names.includes(h));
  }
  return matrix.slice(1).map((cells) => {
    const o = {};
    for (const field of Object.keys(ALIASES)) o[field] = idx[field] >= 0 ? (cells[idx[field]] || '').trim() : '';
    return o;
  });
}

export default function ImportLeads({ onClose, onDone }) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function onFile(e) {
    const file = e.target.files && e.target.files[0];
    setResult(null);
    setError('');
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setError('File is larger than 25 MB. Split it into smaller files.');
      return;
    }
    setFileName(file.name);
    const text = await file.text();
    const mapped = mapRows(parseCsv(text));
    setRows(mapped);
    if (!mapped.length) setError('No data rows found. The first row must be a header.');
  }

  async function run() {
    setBusy(true);
    setError('');
    const total = { inserted: 0, skipped: 0, invalid: 0 };
    try {
      for (let i = 0; i < rows.length; i += CHUNK) {
        const res = await api('/api/actions/import-leads', { method: 'POST', body: { rows: rows.slice(i, i + CHUNK) } });
        total.inserted += res.inserted;
        total.skipped += res.skipped;
        total.invalid += res.invalid;
        setProgress(Math.min(rows.length, i + CHUNK));
      }
      setResult(total);
      onDone();
    } catch (err) {
      setError(err.message + ` (imported so far: ${total.inserted})`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="backdrop">
      <div className="modal narrow">
        <div className="modal-head">
          <h2 style={{ margin: 0 }}>Import leads from CSV</h2>
          <button className="btn small" onClick={onClose}>Close</button>
        </div>
        <p className="muted small">
          First row must be a header. Recognised columns: name, email, phone, city, source, interested_category.
          Rows with an email that already exists are skipped. Up to thousands of rows are fine.
        </p>
        <input type="file" accept=".csv,text/csv" onChange={onFile} disabled={busy} />
        {fileName && rows.length > 0 && (
          <p>
            <b>{rows.length.toLocaleString()}</b> rows found in {fileName}.
          </p>
        )}
        {error && <div className="error">{error}</div>}
        {busy && (
          <div>
            <div className="progress"><div style={{ width: `${(progress / rows.length) * 100}%` }} /></div>
            <p className="small muted">{progress.toLocaleString()} / {rows.length.toLocaleString()}</p>
          </div>
        )}
        {result && (
          <div className="success">
            Imported {result.inserted.toLocaleString()} new leads. Skipped {result.skipped.toLocaleString()} duplicates
            and {result.invalid.toLocaleString()} rows without a name.
          </div>
        )}
        <div className="modal-foot">
          <span />
          <button className="btn primary" onClick={run} disabled={busy || rows.length === 0 || !!result}>
            {busy ? 'Importing…' : 'Start import'}
          </button>
        </div>
      </div>
    </div>
  );
}
