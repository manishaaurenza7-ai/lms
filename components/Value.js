import { fmtDate, fmtMoney, fmtNumber, tone } from '@/lib/format';

// Inline (non-table) rendering of one field value, used on detail pages.
export default function Value({ column, row, name }) {
  const v = row[name];
  if (column.type === 'ref') return row[name + '__label'] || <span className="muted">—</span>;
  if (v === null || v === undefined || v === '') return <span className="muted">—</span>;
  switch (column.type) {
    case 'select':
      return <span className={'badge ' + tone(v)}>{String(v)}</span>;
    case 'boolean':
      return v ? 'Yes' : 'No';
    case 'date':
      return fmtDate(v);
    case 'number':
      return column.money ? fmtMoney(v) : fmtNumber(v);
    case 'url':
      return (
        <a href={String(v)} target="_blank" rel="noopener noreferrer">
          {String(v)}
        </a>
      );
    default:
      return String(v);
  }
}
