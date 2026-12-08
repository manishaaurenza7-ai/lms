export function fmtMoney(v) {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function fmtDate(v) {
  if (!v) return '';
  const s = String(v);
  let d;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, day] = s.split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date(s);
  }
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtNumber(v) {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString('en-IN') : String(v);
}

const GOOD = ['admitted', 'active', 'paid', 'completed', 'published', 'open', 'done', 'joined', 'offered', 'enrolled', 'alumni'];
const WARN = ['pending', 'contacted', 'qualified', 'application', 'draft', 'shortlisted', 'interview', 'deferred', 'hybrid'];
const BAD = ['lost', 'failed', 'dropped', 'rejected', 'closed', 'suspended', 'inactive', 'refunded', 'archived'];

export function tone(v) {
  const s = String(v).toLowerCase();
  if (GOOD.includes(s)) return 'good';
  if (WARN.includes(s)) return 'warn';
  if (BAD.includes(s)) return 'bad';
  return 'info';
}
