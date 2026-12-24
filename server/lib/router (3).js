/* الراوتر: كل المسارات تحت /api.
   ملف واحد بس في api/ عشان النشر يبقى أبسط. */
import { query } from './db.js';
import { json, fail, applyCors, readJson, clientIp } from './http.js';
import { login, logout, requireAdmin, sessionState } from './auth.js';
import { publicMenu, updateItem, resetMenu } from './menu.js';
import {
  createOrder, getPublicOrder, getLive, listOrders, getAdminOrder,
  updateOrder, seedDemoOrders, clearDemoOrders
} from './orders.js';
import {
  listDrivers, createDriver, updateDriver, driverState, pushLocation
} from './drivers.js';
import { ValidationError, STATUSES } from './validate.js';

function errorResponse(res, err) {
  if (err instanceof ValidationError) return fail(res, 400, 'INVALID', err.message);
  if (err && err.code === 'RATE_LIMIT') return fail(res, 429, 'RATE_LIMIT', err.message);
  if (err && (err.code === 'BAD_TOKEN' || err.code === 'INACTIVE')) return fail(res, 401, err.code, err.message);
  if (err && (err.code === 'BAD_JSON' || err.code === 'TOO_LARGE')) {
    return fail(res, 400, err.code, 'البيانات اللي وصلت مش مفهومة');
  }
  if (err && err.code === 'NO_DATABASE_URL') {
    return fail(res, 503, 'NO_DATABASE', 'قاعدة البيانات مش متظبطة');
  }
  console.error('[frychick-api]', err && err.stack ? err.stack : err);
  return fail(res, 500, 'SERVER_ERROR', 'حصل خطأ في السيرفر');
}

export async function handle(req, res) {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const url = new URL(req.url || '/', 'http://localhost');
  const q = url.searchParams;
  let pathname = url.pathname;
  // Vercel: a plain function only matches one path segment, so vercel.json
  // rewrites every /api/* request here with the tail in __p.
  const injected = q.get('__p');
  if (injected && injected !== ':path*') {
    const bare = pathname.replace(/\/+$/, '');
    if (bare === '/api/index' || bare === '/api' || bare === '/index' || bare === '') {
      pathname = '/api/' + injected;
      q.delete('__p');
    }
  }
  const seg = pathname.split('/').filter(Boolean);
  if (seg[0] === 'api') seg.shift();
  if (seg[0] === 'index') seg.shift();
  const m = req.method;
  const head = seg[0] || '';

  try {
    if (!head) {
      return json(res, 200, {
        name: 'fry-chick-api',
        ok: true,
        endpoints: ['/api/menu', '/api/orders', '/api/admin/login', '/api/driver/:token']
      });
    }

    if (head === 'health') {
      let db = false;
      try { await query('select 1'); db = true; } catch (e) { db = false; }
      return json(res, db ? 200 : 503, { ok: db, db, time: new Date().toISOString() });
    }

    /* ---------- عام ---------- */
    if (head === 'menu' && m === 'GET') {
      const data = await publicMenu();
      // no public caching: a cached copy has no Access-Control-Allow-Origin,
      // so the browser blocks it for the GitHub Pages origin.
      return json(res, 200, data);
    }

    if (head === 'orders') {
      if (m === 'POST' && seg.length === 1) {
        const body = await readJson(req);
        const order = await createOrder(body, clientIp(req));
        return json(res, 201, { ok: true, order });
      }
      if (m === 'GET' && seg.length === 3 && seg[2] === 'live') {
        const live = await getLive(seg[1], q.get('t'));
        if (!live) return fail(res, 404, 'NOT_FOUND', 'الطلب مش موجود');
        return json(res, 200, live);
      }
      if (m === 'GET' && seg.length === 2) {
        const order = await getPublicOrder(seg[1], q.get('t'));
        if (!order) return fail(res, 404, 'NOT_FOUND', 'الطلب مش موجود أو اللينك قديم');
        return json(res, 200, order);
      }
    }

    /* ---------- الأدمن ---------- */
    if (head === 'admin') {
      const rest = seg.slice(1);

      if (rest[0] === 'login' && m === 'POST') {
        req.body = await readJson(req);
        return login(req, res);
      }
      if (rest[0] === 'logout' && m === 'POST') {
        return logout(req, res);
      }
      if (rest[0] === 'session' && m === 'GET') {
        return sessionState(req, res);
      }

      const mutating = m !== 'GET' && m !== 'HEAD';
      const session = await requireAdmin(req, res, { mutating });
      if (!session) return;

      if (rest[0] === 'orders') {
        if (m === 'GET' && rest.length === 1) {
          const list = await listOrders({ status: q.get('status'), q: q.get('q'), limit: q.get('limit') });
          return json(res, 200, { orders: list, statuses: STATUSES });
        }
        if (m === 'GET' && rest.length === 2) {
          const order = await getAdminOrder(rest[1]);
          if (!order) return fail(res, 404, 'NOT_FOUND', 'الطلب مش موجود');
          return json(res, 200, order);
        }
        if (m === 'PATCH' && rest.length === 2) {
          const body = await readJson(req);
          const order = await updateOrder(rest[1], body);
          if (!order) return fail(res, 404, 'NOT_FOUND', 'الطلب مش موجود');
          return json(res, 200, order);
        }
      }

      if (rest[0] === 'menu') {
        if (m === 'GET' && rest.length === 1) {
          return json(res, 200, await publicMenu());
        }
        if (m === 'POST' && rest.length === 2 && rest[1] === 'reset') {
          return json(res, 200, await resetMenu());
        }
        if (m === 'PATCH' && rest.length === 2) {
          const body = await readJson(req);
          const item = await updateItem(rest[1], body);
          return json(res, 200, item);
        }
      }

      if (rest[0] === 'drivers') {
        if (m === 'GET' && rest.length === 1) {
          return json(res, 200, { drivers: await listDrivers() });
        }
        if (m === 'POST' && rest.length === 1) {
          const body = await readJson(req);
          return json(res, 201, await createDriver(body));
        }
        if (m === 'PATCH' && rest.length === 2) {
          const body = await readJson(req);
          return json(res, 200, await updateDriver(rest[1], body));
        }
        if (m === 'DELETE' && rest.length === 2) {
          return json(res, 200, await updateDriver(rest[1], { active: false }));
        }
      }

      if (rest[0] === 'demo-orders') {
        if (m === 'POST') return json(res, 200, await seedDemoOrders());
        if (m === 'DELETE') return json(res, 200, await clearDemoOrders());
      }

      return fail(res, 404, 'NOT_FOUND', 'مسار مش موجود');
    }

    /* ---------- الدليفري ---------- */
    if (head === 'driver' && seg.length >= 2) {
      const tok = seg[1];
      if (m === 'GET' && seg.length === 2) {
        const state = await driverState(tok);
        if (!state) return fail(res, 404, 'NOT_FOUND', 'اللينك مش صحيح');
        return json(res, 200, state);
      }
      if (m === 'POST' && seg.length === 3 && seg[2] === 'location') {
        const body = await readJson(req);
        return json(res, 200, await pushLocation(tok, body));
      }
    }

    return fail(res, 404, 'NOT_FOUND', 'مسار مش موجود');
  } catch (err) {
    return errorResponse(res, err);
  }
}
