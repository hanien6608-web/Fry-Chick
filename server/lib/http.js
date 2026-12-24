/* أدوات HTTP صغيرة: CORS، ردود JSON، قراءة البودي، الكوكيز. */

export const DEFAULT_ORIGINS = [
  'https://hanien6608-web.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:3000'
];

export function allowedOrigins() {
  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  return DEFAULT_ORIGINS.concat(extra);
}

export function originAllowed(origin) {
  if (!origin) return false;
  return allowedOrigins().indexOf(origin) > -1;
}

export function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && originAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Max-Age', '86400');
}

export function json(res, status, body, extraHeaders) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) {
    Object.keys(extraHeaders).forEach((k) => res.setHeader(k, extraHeaders[k]));
  }
  res.end(JSON.stringify(body));
}

export function fail(res, status, code, message) {
  json(res, status, { error: code, message: message || code });
}

export async function readJson(req, limitBytes = 96 * 1024) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') {
    if (req.body.length > limitBytes) {
      const e = new Error('too_large'); e.code = 'TOO_LARGE'; throw e;
    }
    try { return JSON.parse(req.body || '{}'); } catch (e) {
      const err = new Error('bad_json'); err.code = 'BAD_JSON'; throw err;
    }
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) {
      const e = new Error('too_large'); e.code = 'TOO_LARGE'; throw e;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (e) {
    const err = new Error('bad_json'); err.code = 'BAD_JSON'; throw err;
  }
}

export function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i < 0) return;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) {
      try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = v; }
    }
  });
  return out;
}

export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  if (Array.isArray(fwd) && fwd.length) return String(fwd[0]).split(',')[0].trim();
  return req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || 'unknown';
}

export function isHttps(req) {
  const proto = req.headers['x-forwarded-proto'];
  return String(proto || '').split(',')[0].trim() === 'https';
}

/* يقبل الطلبات اللي بتغيّر حاجة بس لو جاية من أصل مسموح (حماية CSRF
   لأن الكوكي SameSite=None). */
export function sameOriginOk(req) {
  const origin = req.headers.origin;
  if (origin) return originAllowed(origin);
  const ref = req.headers.referer;
  if (ref) {
    try { return originAllowed(new URL(ref).origin); } catch (e) { return false; }
  }
  return false;
}
