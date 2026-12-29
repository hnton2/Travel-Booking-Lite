// Database dùng riêng cho test. KHÔNG phải Supabase của nhóm.
//
// PGlite là Postgres thật chạy trong Node, dữ liệu nằm trong RAM nên mỗi lần chạy
// test đều bắt đầu lại từ dữ liệu mẫu. Backend nói chuyện với Supabase qua HTTP
// (PostgREST), nên file này trả lời đúng những kiểu yêu cầu mà backend đang dùng.
// Gặp kiểu yêu cầu lạ thì trả 501, để không âm thầm trả kết quả sai.
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';

const PORT = Number(process.env.TEST_DB_PORT ?? 3202);
const SQL_DIR = new URL('../../backend/supabase/', import.meta.url);
const readSql = (path) => readFileSync(new URL(path, SQL_DIR), 'utf8');

const db = new PGlite({ extensions: { unaccent } });
// Những thứ Supabase có sẵn mà Postgres trống thì không.
await db.exec(`
  set timezone = 'UTC';
  create schema extensions;
  create role anon; create role authenticated; create role service_role bypassrls;
  grant usage on schema extensions to service_role;
`);
for (const file of readdirSync(new URL('migrations/', SQL_DIR)).sort()) {
  await db.exec(readSql(`migrations/${file}`));
}
await db.exec(readSql('seed.sql'));
await db.exec('set role service_role'); // cùng quyền với backend khi chạy thật

class Unsupported extends Error {}

const TABLES = ['hotels', 'bookings'];
const OPERATORS = { eq: '=', gte: '>=', lte: '<=', ilike: 'ilike' };

function name(value) {
  if (!/^[a-z_]+$/.test(value)) throw new Unsupported(`tên "${value}"`);
  return value;
}

/** "id,checkIn:check_in,hotel:hotels(id,name)" -> json_build_object(...) */
function selectToJson(select, table) {
  const fields = select.match(/[^,(]+(\([^)]*\))?/g) ?? [];
  const pairs = fields.map((field) => {
    const embed = /^(\w+):hotels\(([^)]*)\)$/.exec(field);
    if (embed && table === 'bookings') {
      const inner = selectToJson(embed[2], 'hotels');
      return `'${embed[1]}', (select ${inner} from public.hotels where hotels.id = bookings.hotel_id)`;
    }
    const [alias, column = alias] = field.split(':');
    if (!/^\w+$/.test(alias)) throw new Unsupported(`select "${field}"`);
    return `'${alias}', ${table}.${name(column)}`;
  });
  return `json_build_object(${pairs.join(', ')})`;
}

async function handle(request, url, body) {
  const table = url.pathname.replace('/rest/v1/', '');
  if (!TABLES.includes(table)) throw new Unsupported(`đường dẫn ${url.pathname}`);

  const params = [];
  const where = [];
  let order = '';
  let limit = '';
  let json;
  for (const [key, value] of url.searchParams) {
    if (key === 'select') json = selectToJson(value, table);
    else if (key === 'columns') continue; // chỉ lặp lại tên cột của phần body
    else if (key === 'order') {
      order = ` order by ${value.split(',').map((part) => name(part.replace(/\.asc$/, ''))).join(', ')}`;
    } else if (key === 'limit') limit = ` limit ${Number(value)}`;
    else {
      const [, operator, operand] = /^(\w+)\.(.*)$/s.exec(value) ?? [];
      if (!OPERATORS[operator]) throw new Unsupported(`bộ lọc ${key}=${value}`);
      params.push(operand);
      where.push(`${table}.${name(key)} ${OPERATORS[operator]} $${params.length}`);
    }
  }
  if (!json) throw new Unsupported('yêu cầu không có select');
  const filter = where.length ? ` where ${where.join(' and ')}` : '';

  if (request.method === 'GET') {
    const { rows } = await db.query(`select ${json} as row from public.${table}${filter}${order}${limit}`, params);
    const count = await db.query(`select count(*)::int as total from public.${table}${filter}`, params);
    return { status: 200, rows: rows.map(({ row }) => row), total: count.rows[0].total };
  }

  const columns = Object.keys(body ?? {}).map(name);
  params.push(JSON.stringify(body));
  const record = `json_populate_record(null::public.${table}, $${params.length}::json)`;
  let sql;
  if (request.method === 'POST' && !filter) {
    sql = `insert into public.${table} (${columns}) select ${columns} from ${record} returning ${json} as row`;
  } else if (request.method === 'PATCH' && filter) {
    const set = columns.map((column) => `${column} = (select ${column} from ${record})`);
    sql = `update public.${table} set ${set.join(', ')}${filter} returning ${json} as row`;
  } else throw new Unsupported(`${request.method} ${url.pathname}`);
  const { rows } = await db.query(sql, params);
  return { status: request.method === 'POST' ? 201 : 200, rows: rows.map(({ row }) => row), total: rows.length };
}

createServer(async (request, response) => {
  const send = (status, value, headers = {}) => {
    response.writeHead(status, { 'content-type': 'application/json', ...headers });
    response.end(JSON.stringify(value));
  };
  try {
    const url = new URL(request.url, `http://localhost:${PORT}`);
    if (url.pathname === '/health') return send(200, { ok: true });
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString('utf8');
    const { status, rows, total } = await handle(request, url, text ? JSON.parse(text) : undefined);

    if (request.headers.accept?.includes('vnd.pgrst.object')) {
      if (rows.length === 1) return send(status, rows[0]);
      return send(406, {
        code: 'PGRST116',
        message: 'Cannot coerce the result to a single JSON object',
        details: `The result contains ${rows.length} rows`,
        hint: null,
      });
    }
    const range = rows.length ? `0-${rows.length - 1}` : '*';
    send(status, rows, { 'content-range': `${range}/${total}` });
  } catch (error) {
    if (error instanceof Unsupported) {
      console.error(`[test-db] Chưa hỗ trợ: ${error.message}`);
      return send(501, { code: 'TESTDB', message: `test-db chưa hỗ trợ: ${error.message}`, details: null, hint: null });
    }
    send(error.code === '23505' ? 409 : 400, {
      code: error.code ?? 'TESTDB',
      message: error.message,
      details: error.detail ?? null,
      hint: null,
    });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`[test-db] sẵn sàng ở cổng ${PORT}`));
