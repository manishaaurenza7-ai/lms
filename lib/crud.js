import bcrypt from 'bcryptjs';
import { sql } from './db';
import { RESOURCES, can, colDef } from './resources';
import { HttpError } from './errors';
import { csvEscape } from './csv';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s\-()]{5,19}$/;
const SORTABLE_TYPES = ['text', 'email', 'phone', 'number', 'date', 'select'];
const EXPORT_LIMIT = 20000;

export function getResource(key) {
  const r = Object.prototype.hasOwnProperty.call(RESOURCES, key) ? RESOURCES[key] : null;
  if (!r) throw new HttpError(404, 'Unknown resource');
  return r;
}

function need(r, user, action) {
  if (!can(r, action, user)) throw new HttpError(403, 'You do not have access to this');
}

// ---------- SQL builders (identifiers come only from lib/resources.js) ----------

function selectList(r) {
  const parts = ['t.id'];
  for (const [name, c] of Object.entries(r.columns)) {
    if (c.type === 'password') continue;
    if (c.type === 'date') {
      parts.push(`to_char(t.${name}, 'YYYY-MM-DD') as ${name}`);
    } else {
      parts.push(`t.${name}`);
    }
    if (c.type === 'ref') {
      const target = RESOURCES[c.resource];
      parts.push(`(select x.${target.labelCol} from ${target.table} x where x.id = t.${name}) as ${name}__label`);
    }
  }
  parts.push('t.created_at');
  return parts.join(', ');
}

function scopeClause(r, user, params) {
  const col = r.scope && r.scope[user.role];
  if (!col) return '';
  params.push(user.id);
  return ` and (t.${col} = $${params.length} or t.${col} is null)`;
}

function sortableColumns(r) {
  const set = new Set(['created_at']);
  for (const name of r.list) {
    const c = r.columns[name];
    if (c && SORTABLE_TYPES.includes(c.type)) set.add(name);
  }
  return set;
}

function buildList(r, user, query, page, size) {
  const params = [];
  const add = (v) => {
    params.push(v);
    return '$' + params.length;
  };
  let where = 'true';

  const q = String(query.q || '').trim().slice(0, 100);
  if (q && r.search && r.search.length) {
    const p = add('%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%');
    where += ' and (' + r.search.map((s) => `${s} ilike ${p}`).join(' or ') + ')';
  }

  for (const f of r.filters || []) {
    const v = query[f];
    if (v === undefined || v === '') continue;
    const c = r.columns[f];
    if (c && (c.type === 'ref' || c.type === 'number')) {
      const n = Number(v);
      if (!Number.isInteger(n)) throw new HttpError(400, `Invalid filter ${f}`);
      where += ` and t.${f} = ${add(n)}`;
    } else {
      where += ` and t.${f}::text = ${add(String(v).slice(0, 100))}`;
    }
  }

  where += scopeClause(r, user, params);

  let order = r.order;
  if (query.sort && sortableColumns(r).has(query.sort)) {
    order = `t.${query.sort} ${query.dir === 'desc' ? 'desc' : 'asc'}, t.id`;
  }

  const text =
    `select ${selectList(r)}, count(*) over() as _total from ${r.table} t ` +
    `where ${where} order by ${order} limit ${size} offset ${(page - 1) * size}`;
  return { text, params };
}

// ---------- validation / coercion ----------

async function clean(r, body, isCreate) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Invalid body');
  const out = {};

  for (const [name, c] of Object.entries(r.columns)) {
    if (c.readOnly) continue;
    const has = Object.prototype.hasOwnProperty.call(body, name);

    if (!has) {
      if (isCreate) {
        if (c.default !== undefined) out[name] = c.default;
        else if (c.required) throw new HttpError(400, `${c.label} is required`);
      }
      continue;
    }

    let v = body[name];
    if (typeof v === 'string') v = v.trim();

    if (v === '' || v === undefined || v === null) {
      if (c.type === 'password') {
        if (isCreate && c.required) throw new HttpError(400, `${c.label} is required`);
        continue; // blank password on edit = keep the current one
      }
      if (c.default !== undefined && isCreate) {
        out[name] = c.default;
        continue;
      }
      if (c.required) throw new HttpError(400, `${c.label} is required`);
      out[name] = c.type === 'boolean' ? false : null;
      continue;
    }

    const bad = (msg) => new HttpError(400, `${c.label}: ${msg}`);

    switch (c.type) {
      case 'text':
      case 'textarea':
        v = String(v);
        if (v.length > (c.type === 'textarea' ? 5000 : 300)) throw bad('too long');
        break;
      case 'email':
        v = String(v).toLowerCase();
        if (v.length > 254 || !EMAIL_RE.test(v)) throw bad('enter a valid email');
        break;
      case 'phone':
        v = String(v);
        if (!PHONE_RE.test(v)) throw bad('enter a valid phone number');
        break;
      case 'url':
        v = String(v);
        if (v.length > 1000 || !/^https?:\/\/\S+$/i.test(v)) throw bad('must start with http:// or https://');
        break;
      case 'number': {
        const n = Number(v);
        if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw bad('enter a valid number');
        if (c.int && !Number.isInteger(n)) throw bad('must be a whole number');
        if (c.min !== undefined && n < c.min) throw bad(`must be at least ${c.min}`);
        v = n;
        break;
      }
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v)) || Number.isNaN(Date.parse(String(v)))) throw bad('enter a valid date');
        v = String(v);
        break;
      case 'select':
        if (!c.options.includes(v)) throw bad('choose one of the listed values');
        break;
      case 'ref': {
        const n = Number(v);
        if (!Number.isInteger(n) || n <= 0) throw bad('invalid selection');
        v = n;
        break;
      }
      case 'boolean':
        v = v === true || v === 'true';
        break;
      case 'password':
        v = String(v);
        if (v.length < 10 || v.length > 72) throw bad('must be 10 to 72 characters');
        out.password_hash = await bcrypt.hash(v, 10);
        continue;
      default:
        throw bad('unsupported type');
    }
    out[name] = v;
  }
  return out;
}

async function audit(user, action, resource, resourceId) {
  try {
    await sql.query('insert into audit_log (user_id, action, resource, resource_id) values ($1, $2, $3, $4)', [
      user.id,
      action,
      resource,
      resourceId ?? null,
    ]);
  } catch (e) {
    console.error('audit failed', e.message);
  }
}

// ---------- public operations ----------

export async function listRows(key, user, query) {
  const r = getResource(key);
  need(r, user, 'read');
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const size = Math.min(100, Math.max(1, parseInt(query.size, 10) || 25));
  const { text, params } = buildList(r, user, query, page, size);
  const rows = await sql.query(text, params);
  const total = rows.length ? Number(rows[0]._total) : 0;
  for (const row of rows) delete row._total;
  return { rows, total, page, size };
}

export async function getRow(key, user, id) {
  const r = getResource(key);
  need(r, user, 'read');
  const params = [id];
  const sc = scopeClause(r, user, params);
  const rows = await sql.query(`select ${selectList(r)} from ${r.table} t where t.id = $1${sc}`, params);
  if (!rows.length) throw new HttpError(404, 'Not found');
  return rows[0];
}

export async function createRow(key, user, body) {
  const r = getResource(key);
  need(r, user, 'write');
  const data = await clean(r, body, true);
  if (r.autoUser) data[r.autoUser] = user.id;
  if (r.autoAssign && user.role === 'counselor' && data[r.autoAssign] == null) data[r.autoAssign] = user.id;

  const keys = Object.keys(data);
  const text = keys.length
    ? `insert into ${r.table} (${keys.join(', ')}) values (${keys.map((_, i) => '$' + (i + 1)).join(', ')}) returning id`
    : `insert into ${r.table} default values returning id`;
  const rows = await sql.query(text, keys.map((k) => data[k]));
  const id = rows[0].id;
  if (r.afterCreate) await sql.query(r.afterCreate, [id]);
  await audit(user, 'create', key, id);
  return { id };
}

export async function updateRow(key, user, id, body) {
  const r = getResource(key);
  need(r, user, 'write');
  const data = await clean(r, body, false);

  if (key === 'users' && id === user.id) {
    if (data.active === false || (data.role && data.role !== user.role)) {
      throw new HttpError(400, 'You cannot deactivate or change the role of your own account');
    }
  }

  const keys = Object.keys(data);
  if (!keys.length) return { ok: true };
  const params = keys.map((k) => data[k]);
  const sets = keys.map((k, i) => `${k} = $${i + 1}`);
  if (r.touch) sets.push('updated_at = now()');
  params.push(id);
  const idParam = '$' + params.length;
  const sc = scopeClause(r, user, params);
  const rows = await sql.query(
    `update ${r.table} t set ${sets.join(', ')} where t.id = ${idParam}${sc} returning t.id`,
    params
  );
  if (!rows.length) throw new HttpError(404, 'Not found');
  await audit(user, 'update', key, id);
  return { ok: true };
}

export async function deleteRow(key, user, id) {
  const r = getResource(key);
  need(r, user, 'delete');
  if (key === 'users' && id === user.id) throw new HttpError(400, 'You cannot delete your own account');
  const params = [id];
  const sc = scopeClause(r, user, params);
  const rows = await sql.query(`delete from ${r.table} t where t.id = $1${sc} returning t.id`, params);
  if (!rows.length) throw new HttpError(404, 'Not found');
  await audit(user, 'delete', key, id);
  return { ok: true };
}

// CSV export (admin only). Cells that could be read as spreadsheet formulas are neutralised.
export async function exportCsv(key, user, query) {
  const r = getResource(key);
  if (user.role !== 'admin') throw new HttpError(403, 'Only administrators can export data');
  need(r, user, 'read');
  const { text, params } = buildList(r, user, query, 1, EXPORT_LIMIT);
  const rows = await sql.query(text, params);

  const names = Object.keys(r.columns).filter((n) => r.columns[n].type !== 'password');
  const header = ['id', ...names.map((n) => colDef(r, n).label), 'created'];
  const lines = [header.map(csvEscape).join(',')];
  for (const row of rows) {
    const cells = [row.id];
    for (const n of names) {
      const c = r.columns[n];
      cells.push(c.type === 'ref' ? row[n + '__label'] : row[n]);
    }
    cells.push(row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at);
    lines.push(cells.map(csvEscape).join(','));
  }
  await audit(user, 'export', key, null);
  return lines.join('\r\n');
}
