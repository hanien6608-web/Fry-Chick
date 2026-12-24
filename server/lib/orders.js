/* الطلبات: الإنشاء، القراءة العامة بتوكن، قائمة الأدمن، تغيير الحالة،
   وأحدث موقع للدليفري. كل الحسابات بتحصل هنا — المتصفح بيبعت الأصناف بس. */
import crypto from 'node:crypto';
import { query } from './db.js';
import { loadMenu } from './menu.js';
import {
  str, multi, phone, int, oneOf, token,
  STATUSES, MODES, ValidationError
} from './validate.js';

export const newPublicToken = () => crypto.randomBytes(16).toString('hex');

const MAX_LINES = 40;
const MAX_QTY = 50;
const ORDER_RATE_WINDOW = '10 minutes';
const ORDER_RATE_MAX = 6;

const iso = (d) => (d instanceof Date ? d.toISOString() : d);

function itemMap(items) {
  const m = new Map();
  items.forEach((i) => m.set(i.id, i));
  return m;
}

function priceLine(line, items, extras) {
  const item = items.get(String(line.id || ''));
  if (!item) throw new ValidationError('صنف مش موجود في المنيو', 'lines.id');

  let unit;
  let size = null;
  if (item.sizes && Object.keys(item.sizes).length) {
    size = String(line.size || '');
    if (!size || typeof item.sizes[size] !== 'number') {
      throw new ValidationError('اختار حجم للصنف: ' + item.name, 'lines.size');
    }
    unit = item.sizes[size];
  } else {
    unit = typeof item.price === 'number' ? item.price : 0;
  }

  const chosen = [];
  const ids = Array.isArray(line.extras) ? line.extras.slice(0, 8) : [];
  ids.forEach((id) => {
    const ex = extras.get(String(id));
    if (!ex || ex.available === false) return;
    chosen.push({ id: ex.id, name: ex.name, price: ex.price });
    unit += ex.price;
  });

  const qty = int(line.qty === undefined ? 1 : line.qty, { min: 1, max: MAX_QTY, field: 'lines.qty' });
  return {
    pos: 0,
    item_id: item.id,
    name: item.name,
    size,
    spice: line.spice ? String(line.spice).slice(0, 20) : null,
    choice: line.choice ? String(line.choice).slice(0, 40) : null,
    extras: chosen,
    note: multi(line.note, { max: 120, field: 'lines.note' }),
    qty,
    unit_price: unit,
    line_total: unit * qty
  };
}

/* ---------- create ---------- */
const ipHits = new Map();
function ipAllowed(ip) {
  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter((t) => now - t < 60000);
  if (list.length >= 12) { ipHits.set(ip, list); return false; }
  list.push(now);
  ipHits.set(ip, list);
  if (ipHits.size > 5000) ipHits.clear();
  return true;
}

export async function createOrder(body, ip) {
  if (!ipAllowed(ip)) {
    const e = new Error('محاولات كتير، استنى دقيقة');
    e.code = 'RATE_LIMIT';
    throw e;
  }

  const customer = body.customer || {};
  const name = str(customer.name, { min: 3, max: 80, field: 'الاسم' });
  const custPhone = phone(customer.phone, 'الموبايل');
  const mode = oneOf(body.mode || 'delivery', MODES, 'mode');
  const address = mode === 'delivery'
    ? str(customer.address, { min: 8, max: 300, field: 'العنوان' })
    : null;
  const notes = multi(customer.notes, { max: 300, field: 'الملاحظات' });

  const rawLines = Array.isArray(body.lines) ? body.lines : [];
  if (!rawLines.length) throw new ValidationError('السلة فاضية', 'lines');
  if (rawLines.length > MAX_LINES) throw new ValidationError('أصناف كتير أوي', 'lines');

  const recent = await query(
    "select count(*)::int as n from orders where customer_phone = $1 and created_at > now() - interval '" + ORDER_RATE_WINDOW + "'",
    [custPhone]
  );
  if (recent[0].n >= ORDER_RATE_MAX) {
    const e = new Error('عندك طلبات كتير دلوقتي، استنى شوية أو كلمنا');
    e.code = 'RATE_LIMIT';
    throw e;
  }

  const { items, extras } = await loadMenu();
  const im = itemMap(items);
  const xm = new Map();
  extras.forEach((x) => xm.set(x.id, x));

  rawLines.forEach((l) => {
    const item = im.get(String(l.id || ''));
    if (item && item.available === false) {
      throw new ValidationError('خلص دلوقتي: ' + item.name, 'lines');
    }
  });

  const lines = rawLines.map((l, i) => Object.assign(priceLine(l, im, xm), { pos: i }));
  const subtotal = lines.reduce((n, l) => n + l.line_total, 0);
  if (subtotal <= 0) throw new ValidationError('إجمالي غير صحيح', 'total');

  const publicToken = newPublicToken();

  const rows = await query(
    `with o as (
       insert into orders (public_token, customer_name, customer_phone, customer_address, notes, mode, subtotal, delivery_fee, total)
       values ($1, $2, $3, $4, $5, $6, $7, 0, $8)
       returning id, number, status, total, created_at, public_token
     ),
     it as (
       insert into order_items (order_id, position, item_id, name, size, spice, choice, extras, note, qty, unit_price, line_total)
       select o.id, x.pos, x.item_id, x.name, x.size, x.spice, x.choice, x.extras, x.note, x.qty, x.unit_price, x.line_total
         from o, jsonb_to_recordset($9::jsonb) as x(pos int, item_id text, name text, size text, spice text, choice text, extras jsonb, note text, qty int, unit_price int, line_total int)
       returning order_id
     ),
     ev as (
       insert into order_events (order_id, status, actor)
       select o.id, o.status, 'customer' from o
       returning order_id
     )
     select o.id, o.number, o.status, o.total, o.created_at, o.public_token from o`,
    [publicToken, name, custPhone, address, notes, mode, subtotal, subtotal, JSON.stringify(lines)]
  );

  const o = rows[0];
  return {
    id: Number(o.id),
    number: o.number,
    code: o.number,
    token: o.public_token,
    status: o.status,
    total: o.total,
    subtotal,
    createdAt: iso(o.created_at)
  };
}

/* ---------- read ---------- */
function normExtras(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch (e) { return []; }
  }
  return [];
}

function shapeOrder(o, items, events, driver) {
  return {
    id: Number(o.id),
    number: o.number,
    code: o.number,
    status: o.status,
    mode: o.mode,
    createdAt: iso(o.created_at),
    statusChangedAt: iso(o.status_changed_at),
    customer: {
      name: o.customer_name,
      phone: o.customer_phone,
      address: o.customer_address || '',
      notes: o.notes || ''
    },
    lines: (items || []).map((i) => ({
      id: i.item_id,
      name: i.name,
      size: i.size,
      spice: i.spice,
      choice: i.choice,
      extras: normExtras(i.extras),
      note: i.note,
      qty: i.qty,
      unit: i.unit_price,
      total: i.line_total
    })),
    subtotal: o.subtotal,
    deliveryFee: o.delivery_fee,
    total: o.total,
    history: (events || []).map((e) => ({ status: e.status, at: iso(e.created_at), note: e.note })),
    demo: o.demo === true,
    driver: driver || null
  };
}

async function itemsOf(orderId) {
  return query(
    `select item_id, name, size, spice, choice, extras, note, qty, unit_price, line_total
       from order_items where order_id = $1 order by position, id`,
    [orderId]
  );
}
async function eventsOf(orderId) {
  return query(
    'select status, note, created_at from order_events where order_id = $1 order by created_at, id',
    [orderId]
  );
}

export async function getPublicOrder(number, tokArg) {
  let tok;
  try { tok = token(tokArg, 't'); } catch (e) { return null; }
  const rows = await query(
    `select o.*, d.name as driver_name, d.phone as driver_phone
       from orders o left join drivers d on d.id = o.driver_id
      where o.number = $1 and o.public_token = $2`,
    [String(number), tok]
  );
  if (!rows.length) return null;
  const o = rows[0];
  const [items, events] = await Promise.all([itemsOf(o.id), eventsOf(o.id)]);
  return shapeOrder(o, items, events, o.driver_name
    ? { name: o.driver_name, phone: o.driver_phone }
    : null);
}

export async function getLive(number, tokArg, staleSeconds = 60) {
  let tok;
  try { tok = token(tokArg, 't'); } catch (e) { return null; }
  const rows = await query(
    `select o.id, o.status, o.status_changed_at, o.total,
            d.name as driver_name,
            l.lat, l.lng, l.accuracy, l.heading, l.speed, l.recorded_at,
            extract(epoch from (now() - l.recorded_at))::int as age_seconds
       from orders o
       left join drivers d on d.id = o.driver_id
       left join lateral (
         select lat, lng, accuracy, heading, speed, recorded_at
           from driver_locations where order_id = o.id
          order by recorded_at desc limit 1
       ) l on true
      where o.number = $1 and o.public_token = $2`,
    [String(number), tok]
  );
  if (!rows.length) return null;
  const o = rows[0];
  const events = await eventsOf(o.id);
  const age = o.age_seconds === null || o.age_seconds === undefined ? null : Number(o.age_seconds);
  return {
    status: o.status,
    statusChangedAt: iso(o.status_changed_at),
    history: events.map((e) => ({ status: e.status, at: iso(e.created_at) })),
    driver: (o.lat === null || o.lat === undefined) ? null : {
      name: o.driver_name || null,
      lat: Number(o.lat),
      lng: Number(o.lng),
      accuracy: o.accuracy === null ? null : Number(o.accuracy),
      heading: o.heading === null ? null : Number(o.heading),
      speed: o.speed === null ? null : Number(o.speed),
      at: iso(o.recorded_at),
      ageSeconds: age,
      stale: age === null ? true : age > staleSeconds
    },
    serverTime: new Date().toISOString()
  };
}

/* ---------- admin ---------- */
export async function listOrders(opts) {
  const o = opts || {};
  const where = [];
  const params = [];

  if (o.status && STATUSES.indexOf(o.status) > -1) {
    params.push(o.status);
    where.push('o.status = $' + params.length);
  }
  const q = o.q ? String(o.q).trim() : '';
  if (q) {
    params.push('%' + q + '%');
    const pName = params.length;
    const ors = ['o.number ilike $' + pName, 'o.customer_name ilike $' + pName];
    const digits = q.replace(/[^0-9]/g, '');
    if (digits) {
      params.push('%' + digits + '%');
      ors.push("regexp_replace(o.customer_phone, '[^0-9]', '', 'g') like $" + params.length);
    }
    where.push('(' + ors.join(' or ') + ')');
  }

  const lim = Math.min(Math.max(Number(o.limit) || 300, 1), 500);
  const sql = `
    select o.id, o.number, o.status, o.mode, o.customer_name, o.customer_phone, o.customer_address,
           o.notes, o.subtotal, o.delivery_fee, o.total, o.created_at, o.status_changed_at,
           o.driver_id, o.demo, d.name as driver_name,
           coalesce(json_agg(json_build_object(
             'id', i.item_id, 'name', i.name, 'qty', i.qty, 'size', i.size,
             'spice', i.spice, 'choice', i.choice, 'extras', i.extras,
             'unit', i.unit_price, 'note', i.note
           ) order by i.position, i.id) filter (where i.id is not null), '[]'::json) as items
      from orders o
      left join order_items i on i.order_id = o.id
      left join drivers d on d.id = o.driver_id
      ${where.length ? 'where ' + where.join(' and ') : ''}
     group by o.id, d.id, d.name
     order by o.id desc
     limit ${lim}`;
  const rows = await query(sql, params);
  return rows.map((r) => shapeOrder(r, r.items, [], r.driver_name ? { name: r.driver_name } : null));
}

export async function getAdminOrder(number) {
  const rows = await query(
    `select o.*, d.name as driver_name, d.phone as driver_phone, d.token as driver_token
       from orders o left join drivers d on d.id = o.driver_id
      where o.number = $1`,
    [String(number)]
  );
  if (!rows.length) return null;
  const row = rows[0];
  const [items, events] = await Promise.all([itemsOf(row.id), eventsOf(row.id)]);
  const out = shapeOrder(row, items, events, row.driver_name
    ? { id: row.driver_id, name: row.driver_name, phone: row.driver_phone, token: row.driver_token }
    : null);
  out.demo = row.demo;
  return out;
}

export async function updateOrder(number, patch, actor) {
  const status = patch.status === undefined || patch.status === null
    ? null : oneOf(patch.status, STATUSES, 'status');
  const hasDriver = patch.driver_id !== undefined;
  const driverId = hasDriver && patch.driver_id ? String(patch.driver_id) : null;
  if (hasDriver && driverId && !/^[0-9a-fA-F-]{36}$/.test(driverId)) {
    throw new ValidationError('معرّف الدليفري غير صحيح', 'driver_id');
  }
  const note = multi(patch.note, { max: 200, field: 'note' });

  const rows = await query(
    `with old as (select id, status from orders where number = $1),
     u as (
       update orders o set
         status = coalesce($2::text, o.status),
         status_changed_at = case
           when $2::text is not null and $2::text is distinct from o.status then now()
           else o.status_changed_at end,
         driver_id = case when $3::boolean then $4::uuid else o.driver_id end,
         updated_at = now()
        from old
       where o.id = old.id
       returning o.id, o.number, o.status, o.driver_id, old.status as old_status
     ),
     ev as (
       insert into order_events (order_id, status, note, actor)
       select u.id, u.status, $5, $6 from u where u.status is distinct from u.old_status
       returning id
     )
     select u.id, u.number, u.status, u.driver_id from u`,
    [String(number), status, hasDriver, driverId, note, actor || 'admin']
  );
  if (!rows.length) return null;
  return getAdminOrder(rows[0].number);
}

/* ---------- demo ---------- */
const DEMO = [
  { n: 'مصطفى الشريف', p: '01012345678', a: 'المقطم – أول شارع ٩، برج ٣، الدور ٤', st: 'جديد', min: 6, items: [['meal-family', 1], ['x-cheddar', 1]] },
  { n: 'نورهان عبد الله', p: '01112874431', a: 'المقطم – شارع ٩، عمارة ٤، شقة ٢', st: 'جديد', min: 19, items: [['rocket', 1], ['mozzarella-fry', 1]] },
  { n: 'أحمد فتحي', p: '01283109921', a: 'جولدن جيتس – بلوك B، فيلا ٩', st: 'في المطبخ', min: 31, items: [['bomb', 1], ['x-ranch', 1]] },
  { n: 'كريم مصطفى', p: '01557712003', a: 'الأباجية – شارع ٧، برج النور', st: 'مع الدليفري', min: 48, items: [['rocket', 1], ['x-cheddar', 1]] },
  { n: 'سارة إبراهيم', p: '01096641880', a: 'المقطم – برج أ، أمام كمبوند جولدن جيتس', st: 'في المطبخ', min: 61, items: [['mozzarella-fry', 1], ['meal-2pc', 1]] },
  { n: 'محمود عبد الرحمن', p: '01112207768', a: 'شارع ٩ – أمام بنزينة شل', st: 'مع الدليفري', min: 74, items: [['meal-2pc', 1]] },
  { n: 'هبة سمير', p: '01274456612', a: 'جولدن جيتس – فيلا ٣، الدور الأول', st: 'تم التوصيل', min: 96, items: [['meal-family', 1], ['fries', 1]] },
  { n: 'يوسف عادل', p: '01069983341', a: 'المقطم – شارع ٩ عمارة ١٢', st: 'ملغي', min: 118, items: [['magnum', 1], ['x-mozz', 1]] }
];

export async function seedDemoOrders() {
  const existing = await query('select count(*)::int as n from orders where demo = true');
  if (existing[0].n > 0) return { created: 0, skipped: true };

  const { items, extras } = await loadMenu();
  const im = itemMap(items);
  const xm = new Map();
  extras.forEach((x) => xm.set(x.id, x));

  let created = 0;
  for (const d of DEMO) {
    const lines = [];
    d.items.forEach(([id, qty]) => {
      const it = im.get(id);
      const ex = xm.get(id);
      if (it) {
        const keys = it.sizes ? Object.keys(it.sizes) : [];
        const size = keys.length ? (keys[1] || keys[0]) : null;
        const unit = keys.length ? it.sizes[size] : it.price;
        lines.push({ pos: lines.length, item_id: it.id, name: it.name, size, spice: null, choice: null, extras: [], note: null, qty, unit_price: unit, line_total: unit * qty });
      } else if (ex && lines.length) {
        const prev = lines[lines.length - 1];
        const arr = prev.extras;
        arr.push({ id: ex.id, name: ex.name, price: ex.price });
        prev.extras = arr;
        prev.unit_price += ex.price;
        prev.line_total = prev.unit_price * prev.qty;
      }
    });
    if (!lines.length) continue;
    const subtotal = lines.reduce((n, l) => n + l.line_total, 0);
    const when = new Date(Date.now() - d.min * 60000);
    const rows = await query(
      `insert into orders (public_token, customer_name, customer_phone, customer_address, mode, subtotal, total, status, demo, created_at, status_changed_at)
       values ($1, $2, $3, $4, $5, $6, $6, $7, true, $8, $8) returning id`,
      [newPublicToken(), d.n, d.p, d.a, d.items.length % 3 === 0 ? 'pickup' : 'delivery', subtotal, d.st, when]
    );
    const id = rows[0].id;
    await query(
      `insert into order_items (order_id, position, item_id, name, size, spice, choice, extras, note, qty, unit_price, line_total)
       select $1, x.pos, x.item_id, x.name, x.size, x.spice, x.choice, x.extras, x.note, x.qty, x.unit_price, x.line_total
         from jsonb_to_recordset($2::jsonb) as x(pos int, item_id text, name text, size text, spice text, choice text, extras jsonb, note text, qty int, unit_price int, line_total int)`,
      [id, JSON.stringify(lines)]
    );
    await query("insert into order_events (order_id, status, actor, created_at) values ($1, 'جديد', 'system', $2)", [id, when]);
    if (d.st !== 'جديد') {
      await query('insert into order_events (order_id, status, actor, created_at) values ($1, $2, $3, now())', [id, d.st, 'admin']);
    }
    created += 1;
  }
  return { created };
}

export async function clearDemoOrders() {
  const rows = await query('delete from orders where demo = true returning id');
  return { deleted: rows.length };
}
