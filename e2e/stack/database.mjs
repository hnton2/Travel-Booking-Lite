// Stand-in for local Supabase that needs no Docker: a real Postgres (PGlite)
// loaded with the repo's own migrations and seed, behind the small part of the
// PostgREST protocol that the backend uses. Data lives in memory, so every run
// starts from the seed.
//
// Anything outside that part answers 501. Extend it, or run with
// E2E_DB=supabase; never make it guess.
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';

const SUPABASE_DIR = resolve(import.meta.dirname, '../../backend/supabase');
const PORT = Number(process.env.PORT);

const db = await PGlite.create({ extensions: { unaccent } });
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema extensions;
  grant usage on schema extensions to anon, authenticated, service_role;
`);
const migrations = resolve(SUPABASE_DIR, 'migrations');
for (const file of readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(resolve(migrations, file), 'utf8'));
}
await db.exec(readFileSync(resolve(SUPABASE_DIR, 'seed.sql'), 'utf8'));
// From here on, a grant missing from a migration fails as it does on Supabase.
await db.exec('set role service_role');

const TABLES = ['hotels', 'bookings'];
/** Foreign keys the backend embeds: table -> embedded table -> column. */
const FOREIGN_KEYS = { bookings: { hotels: 'hotel_id' } };
const OPERATORS = { eq: '=', gte: '>=', lte: '<=', ilike: 'ilike' };
const CONTROL_PARAMS = ['select', 'order', 'limit', 'columns'];

class RestError extends Error {
  constructor(status, body) {
    super(body.message);
    this.status = status;
    this.body = { details: null, hint: null, ...body };
  }
}
const unsupported = (what) =>
  new RestError(501, {
    code: 'E2E_UNSUPPORTED',
    message: `e2e/stack/database.mjs does not support ${what}`,
  });

function identifier(name) {
  if (!/^[a-z_]+$/i.test(name)) throw unsupported(`identifier "${name}"`);
  return `"${name}"`;
}

/** "a, b:c, d:t(x, y)" -> SQL select list. */
function selectList(select, table) {
  const columns = select.match(/[^,(]+(\([^)]*\))?/g) ?? [];
  return columns
    .map((column) => {
      const [, alias, name, , nested] = /^(?:(\w+):)?(\w+|\*)(\((.*)\))?$/.exec(column) ?? [];
      if (!name) throw unsupported(`select "${column}"`);
      if (name === '*') return '*';
      if (nested === undefined) return `${identifier(name)} as ${identifier(alias ?? name)}`;
      const key = FOREIGN_KEYS[table]?.[name];
      if (!key) throw unsupported(`embedding ${name} in ${table}`);
      return `(select row_to_json(e) from (select ${selectList(nested, name)} from public.${identifier(name)} where id = src.${identifier(key)}) e) as ${identifier(alias ?? name)}`;
    })
    .join(', ');
}

function whereClause(params, values) {
  const conditions = [];
  for (const [column, filter] of params) {
    if (CONTROL_PARAMS.includes(column)) continue;
    const dot = filter.indexOf('.');
    const operator = OPERATORS[filter.slice(0, dot)];
    if (!operator) throw unsupported(`filter ${column}=${filter}`);
    // Supabase cuts a filter value off at a NUL character.
    values.push(filter.slice(dot + 1).split('\0')[0]);
    conditions.push(`${identifier(column)} ${operator} $${values.length}`);
  }
  return conditions.length ? `where ${conditions.join(' and ')}` : '';
}

function orderAndLimit(params) {
  let sql = '';
  const order = params.get('order');
  if (order) {
    const terms = order.split(',').map((term) => {
      const [column, direction = 'asc', ...rest] = term.split('.');
      if (!['asc', 'desc'].includes(direction) || rest.length) throw unsupported(`order ${term}`);
      return `${identifier(column)} ${direction}`;
    });
    sql += ` order by ${terms.join(', ')}`;
  }
  if (params.has('limit')) sql += ` limit ${Number(params.get('limit'))}`;
  return sql;
}

async function handle(method, table, params, prefer, body) {
  if (!TABLES.includes(table)) throw unsupported(`table "${table}"`);
  const target = `public.${identifier(table)}`;
  const values = [];
  // Rows become JSON inside Postgres, as in PostgREST, so types match.
  const asJson = (source) =>
    `select coalesce(json_agg(t), '[]')::text as rows from (select ${selectList(params.get('select') ?? '*', table)} from ${source}) t`;

  if (method === 'GET' || method === 'HEAD') {
    const where = whereClause(params, values);
    const { rows } = await db.query(
      asJson(`${target} src ${where}${orderAndLimit(params)}`),
      values,
    );
    let total = '*';
    if (prefer.includes('count=exact')) {
      const counted = await db.query(`select count(*)::int as total from ${target} ${where}`, values);
      total = counted.rows[0].total;
    }
    return { status: 200, rows: JSON.parse(rows[0].rows), total };
  }

  const returning = prefer.includes('return=representation');
  let change;
  if (method === 'DELETE') {
    const where = whereClause(params, values);
    if (!where) throw unsupported('DELETE without a filter');
    change = `delete from ${target} ${where} returning *`;
  } else {
    const input = Array.isArray(body) && body.length === 1 ? body[0] : body;
    if (Array.isArray(input)) throw unsupported('bulk writes');
    values.push(JSON.stringify(input));
    const columns = Object.keys(input).map(identifier).join(', ');
    const record = `json_populate_record(null::${target}, $1::text::json)`;
    if (method === 'POST') {
      change = `insert into ${target} (${columns}) select ${columns} from ${record} returning *`;
    } else if (method === 'PATCH') {
      const where = whereClause(params, values);
      if (!where) throw unsupported('PATCH without a filter');
      change = `update ${target} set (${columns}) = row(${columns
        .split(', ')
        .map((column) => `(select ${column} from ${record})`)
        .join(', ')}) ${where} returning *`;
    } else {
      throw unsupported(method);
    }
  }
  const { rows } = await db.query(`with src as (${change}) ${asJson('src')}`, values);
  if (!returning) return { status: method === 'POST' ? 201 : 204 };
  return { status: method === 'POST' ? 201 : 200, rows: JSON.parse(rows[0].rows), total: '*' };
}

function toRestError(error) {
  if (error instanceof RestError) return error;
  const { code = 'XX000', message, detail = null, hint = null } = error;
  const status = code === '23505' || code === '23503' ? 409 : code === '42501' ? 403 : /^(22|23)/.test(code) ? 400 : 500;
  return new RestError(status, { code, message, details: detail, hint });
}

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/ready') return response.end('ok');

  const reply = (status, body, headers = {}) => {
    response.writeHead(status, { 'content-type': 'application/json', ...headers });
    response.end(body === undefined || request.method === 'HEAD' ? undefined : JSON.stringify(body));
  };
  try {
    const table = /^\/rest\/v1\/(\w+)$/.exec(url.pathname)?.[1];
    if (!table) throw unsupported(url.pathname);
    let raw = '';
    for await (const chunk of request.setEncoding('utf8')) raw += chunk;

    const { status, rows, total } = await handle(
      request.method,
      table,
      url.searchParams,
      String(request.headers.prefer ?? ''),
      raw ? JSON.parse(raw) : undefined,
    );
    if (!rows) return reply(status);
    if (request.headers.accept?.includes('vnd.pgrst.object+json')) {
      if (rows.length !== 1) {
        throw new RestError(406, {
          code: 'PGRST116',
          message: 'Cannot coerce the result to a single JSON object',
          details: `The result contains ${rows.length} rows`,
        });
      }
      return reply(status, rows[0]);
    }
    const range = rows.length ? `0-${rows.length - 1}` : '*';
    reply(status, rows, { 'content-range': `${range}/${total}` });
  } catch (error) {
    const { status, body } = toRestError(error);
    if (status >= 500) console.error(request.method, request.url, body);
    reply(status, body);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Database ready on ${PORT}`));
