import Link from 'next/link';
import { colDef } from '@/lib/resources';
import { fmtDate, fmtMoney, fmtNumber, tone } from '@/lib/format';

// Renders one table cell according to the column type in lib/resources.js
export default function Cell({ resource, name, row, link }) {
  const c = colDef(resource, name);
  const v = row[name];
  let content;

  if (c.type === 'ref') {
    content = row[name + '__label'] || '';
  } else if (v === null || v === undefined || v === '') {
    content = '';
  } else if (c.type === 'select') {
    content = <span className={'badge ' + tone(v)}>{String(v)}</span>;
  } else if (c.type === 'boolean') {
    content = v ? 'Yes' : 'No';
  } else if (c.type === 'date' || c.type === 'datetime') {
    content = fmtDate(v);
  } else if (c.type === 'number') {
    content = c.money ? fmtMoney(v) : fmtNumber(v);
  } else if (c.type === 'url') {
    content = (
      <a href={String(v)} target="_blank" rel="noopener noreferrer">
        link
      </a>
    );
  } else {
    content = String(v);
  }

  const wrap = c.type === 'textarea' ? ' wrap' : '';
  if (link && content !== '') {
    return (
      <td className={wrap.trim()}>
        <Link href={link}>{content}</Link>
      </td>
    );
  }
  return <td className={wrap.trim()}>{content}</td>;
}
