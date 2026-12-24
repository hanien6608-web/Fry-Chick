/* الدليفري: لينك بتوكن لكل واحد، وموقعه بيتسجل كل ما الصفحة تبعت. */
import crypto from 'node:crypto';
import { query } from './db.js';
import { str, phone, bool, token, ValidationError } from './validate.js';

const ACTIVE_STATUSES = "('جديد', 'في المطبخ', 'مع الدليفري')";

export const newDriverToken = () => crypto.randomBytes(18).toString('base64url');

export async function listDrivers() {
  const rows = await query(
    `select d.id, d.name, d.phone, d.token, d.active,
            (select count(*)::int from orders o where o.driver_id = d.id and o.status = 'مع الدليفري') as live_orders
       from drivers d order by d.active desc, d.name`
  );
  return rows.map((d) => ({
    id: d.id,
    name: d.name,
    phone: d.phone,
    token: d.token,
    active: d.active,
    liveOrders: d.live_orders
  }));
}

export async function createDriver(body) {
  const name = str(body.name, { min: 2, max: 60, field: 'اسم الدليفري' });
  const ph = body.phone ? phone(body.phone, 'الموبايل') : null;
  const rows = await query(
    'insert into drivers (id, name, phone, token) values ($1, $2, $3, $4) returning id, name, phone, token, active',
    [crypto.randomUUID(), name, ph, newDriverToken()]
  );
  const d = rows[0];
  return { id: d.id, name: d.name, phone: d.phone, token: d.token, active: d.active, liveOrders: 0 };
}

export async function updateDriver(id, body) {
  const sets = [];
  const params = [id];
  if (body.name !== undefined) {
    params.push(str(body.name, { min: 2, max: 60, field: 'اسم الدليفري' }));
    sets.push('name = $' + params.length);
  }
  if (body.phone !== undefined) {
    params.push(body.phone ? phone(body.phone, 'الموبايل') : null);
    sets.push('phone = $' + params.length);
  }
  if (body.active !== undefined) {
    params.push(bool(body.active, 'active'));
    sets.push('active = $' + params.length);
  }
  if (body.rotate_token) {
    params.push(newDriverToken());
    sets.push('token = $' + params.length);
  }
  if (!sets.length) throw new ValidationError('مفيش حاجة تتعدل', 'patch');
  const rows = await query(
    'update drivers set ' + sets.join(', ') + ' where id = $1 returning id, name, phone, token, active',
    params
  );
  if (!rows.length) throw new ValidationError('الدليفري مش موجود', 'id');
  const d = rows[0];
  return { id: d.id, name: d.name, phone: d.phone, token: d.token, active: d.active };
}

async function driverByToken(tok) {
  const rows = await query(
    'select id, name, phone, token, active from drivers where token = $1',
    [token(tok, 'token')]
  );
  return rows[0] || null;
}

/* أحدث طلب متعيّن للدليفري ولسه مخلصش */
async function activeOrderOf(driverId, withItems) {
  const rows = await query(
    `select o.id, o.number, o.status, o.mode, o.customer_name, o.customer_phone,
            o.customer_address, o.notes, o.total, o.created_at
       from orders o
      where o.driver_id = $1 and o.status in ${ACTIVE_STATUSES}
      order by o.id desc limit 1`,
    [driverId]
  );
  if (!rows.length) return null;
  const o = rows[0];
  const out = {
    id: o.id,
    number: o.number,
    status: o.status,
    mode: o.mode,
    total: o.total,
    createdAt: o.created_at instanceof Date ? o.created_at.toISOString() : o.created_at,
    customer: {
      name: o.customer_name,
      phone: o.customer_phone,
      address: o.customer_address || '',
      notes: o.notes || ''
    }
  };
  if (withItems) {
    const items = await query(
      'select name, qty from order_items where order_id = $1 order by position, id',
      [o.id]
    );
    out.items = items.map((i) => ({ name: i.name, qty: i.qty }));
  }
  return out;
}

export async function driverState(tok) {
  const d = await driverByToken(tok);
  if (!d) return null;
  if (!d.active) return { driver: { name: d.name }, inactive: true, order: null };
  const order = await activeOrderOf(d.id, true);
  return { driver: { id: d.id, name: d.name }, order, inactive: false };
}

const MAX_ACCURACY = 5000;

export async function pushLocation(tok, body) {
  const d = await driverByToken(tok);
  if (!d) {
    const e = new Error('اللينك مش صحيح');
    e.code = 'BAD_TOKEN';
    throw e;
  }
  if (!d.active) {
    const e = new Error('الحساب موقوف');
    e.code = 'INACTIVE';
    throw e;
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new ValidationError('إحداثيات غير صحيحة', 'lat');
  }
  const num = (v, cap) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return cap ? Math.min(n, cap) : n;
  };
  const accuracy = num(body.accuracy, MAX_ACCURACY);
  const heading = num(body.heading, 360);
  const speed = num(body.speed, 120);

  /* وقت الجهاز نفسه هو اللي بيتخزن (مش وقت وصول الطلب للسيرفر)،
     عشان لو الـ GPS وقف، العميل يشوف إن الموقع قديم بدل ما يفتكره لايف. */
  let at = null;
  if (body.at !== undefined && body.at !== null) {
    const ms = Number(body.at);
    if (Number.isFinite(ms)) {
      const now = Date.now();
      if (ms > now + 60000) at = new Date(now);
      else if (now - ms > 10 * 60000) at = new Date(now - 10 * 60000);
      else at = new Date(ms);
    }
  }

  const order = await activeOrderOf(d.id, false);

  await query(
    `insert into driver_locations (driver_id, order_id, lat, lng, accuracy, heading, speed, recorded_at)
     values ($1, $2, $3, $4, $5, $6, $7, coalesce($8::timestamptz, now()))`,
    [d.id, order ? order.id : null, lat, lng, accuracy, heading, speed, at]
  );

  /* بنحتفظ بآخر ٥٠٠ نقطة لكل طلب بس */
  if (order) {
    await query(
      `delete from driver_locations
        where order_id = $1
          and id < coalesce((select min(id) from (
                select id from driver_locations
                 where order_id = $1 order by id desc limit 500) t), 0)`,
      [order.id]
    ).catch(() => {});
  }

  return {
    ok: true,
    order: order ? { number: order.number, status: order.status } : null,
    at: (at || new Date()).toISOString()
  };
}
