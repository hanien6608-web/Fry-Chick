/* جلسة الأدمن: باسورد بيتقارن على السيرفر، وجلسة بتخزن بصمة التوكن بس. */
import crypto from 'node:crypto';
import { query } from './db.js';
import { json, fail, parseCookies, isHttps, clientIp, sameOriginOk } from './http.js';

const COOKIE = 'fc_admin';
const SESSION_DAYS = 30;
const MAX_FAILS = 8;          // محاولات غلط مسموحة في ١٠ دقايق
const FAIL_WINDOW = "10 minutes";

const sha256 = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');

export function newToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function cookieHeader(value, { secure, maxAge }) {
  const parts = [
    COOKIE + '=' + value,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Max-Age=' + maxAge
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function passwordOk(candidate) {
  const plain = process.env.ADMIN_PASSWORD || '';
  const hashed = (process.env.ADMIN_PASSWORD_SHA256 || '').toLowerCase();
  if (!plain && !hashed) return { ok: false, configured: false };
  const given = sha256(candidate);
  const want = hashed || sha256(plain);
  let ok = false;
  try {
    ok = crypto.timingSafeEqual(Buffer.from(given, 'hex'), Buffer.from(want, 'hex'));
  } catch (e) { ok = false; }
  return { ok, configured: true };
}

export async function login(req, res) {
  const ip = clientIp(req);
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const candidate = typeof body.password === 'string' ? body.password : '';

  const cfg = passwordOk(candidate);
  if (!cfg.configured) {
    return fail(res, 500, 'NOT_CONFIGURED', 'كلمة السر مش متظبطة على السيرفر (ADMIN_PASSWORD)');
  }

  const fails = await query(
    `select count(*)::int as n from auth_attempts
     where ip = $1 and ok = false and created_at > now() - interval '${FAIL_WINDOW}'`,
    [ip]
  );
  if (fails[0].n >= MAX_FAILS) {
    return fail(res, 429, 'TOO_MANY', 'محاولات كتير غلط. استنى ١٠ دقايق وجرب تاني.');
  }

  if (!candidate || !cfg.ok) {
    await query('insert into auth_attempts (ip, ok) values ($1, false)', [ip]);
    return fail(res, 401, 'BAD_PASSWORD', 'كلمة السر غلط، جرب تاني');
  }

  await query('insert into auth_attempts (ip, ok) values ($1, true)', [ip]);
  await query("delete from auth_attempts where created_at < now() - interval '1 day'").catch(() => {});
  await query('delete from admin_sessions where expires_at < now()').catch(() => {});

  const token = newToken();
  await query(
    `insert into admin_sessions (token_hash, expires_at, user_agent)
     values ($1, now() + interval '${SESSION_DAYS} days', $2)`,
    [sha256(token), String(req.headers['user-agent'] || '').slice(0, 200)]
  );

  res.setHeader('Set-Cookie', cookieHeader(token, { secure: isHttps(req), maxAge: SESSION_DAYS * 86400 }));
  return json(res, 200, { ok: true, expires_in_days: SESSION_DAYS });
}

export async function logout(req, res) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) {
    await query('delete from admin_sessions where token_hash = $1', [sha256(token)]).catch(() => {});
  }
  res.setHeader('Set-Cookie', cookieHeader('', { secure: isHttps(req), maxAge: 0 }));
  return json(res, 200, { ok: true });
}

/* بترجّع صف الجلسة أو null. لو رجّعت null، الرد اتكتب خلاص. */
export async function requireAdmin(req, res, { mutating = false } = {}) {
  if (mutating && !sameOriginOk(req)) {
    fail(res, 403, 'BAD_ORIGIN', 'الطلب لازم ييجي من الموقع نفسه');
    return null;
  }
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (!token) {
    fail(res, 401, 'NOT_AUTHED', 'لازم تسجل دخول');
    return null;
  }
  const rows = await query(
    `select token_hash, expires_at, last_seen from admin_sessions
     where token_hash = $1 and expires_at > now()`,
    [sha256(token)]
  );
  if (!rows.length) {
    fail(res, 401, 'NOT_AUTHED', 'الجلسة انتهت، سجل دخول تاني');
    return null;
  }
  if (Date.now() - new Date(rows[0].last_seen).getTime() > 3600 * 1000) {
    await query(
      `update admin_sessions set last_seen = now(), expires_at = now() + interval '${SESSION_DAYS} days'
       where token_hash = $1`,
      [rows[0].token_hash]
    ).catch(() => {});
  }
  return rows[0];
}

export async function sessionState(req, res) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (!token) return json(res, 200, { authed: false });
  const rows = await query(
    'select 1 from admin_sessions where token_hash = $1 and expires_at > now()',
    [sha256(token)]
  );
  return json(res, 200, { authed: rows.length > 0 });
}
