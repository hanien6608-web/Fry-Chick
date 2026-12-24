/* اتصال قاعدة البيانات.
   Neon بيشتغل على HTTP فمفيش مشكلة pool في السيرفرلس.
   setQueryImpl موجودة للاختبارات بس (بتشغّل PGlite محليًا). */
let impl = null;
let client = null;

export function setQueryImpl(fn) {
  impl = fn;
}

export async function query(text, params = []) {
  if (impl) return impl(text, params);
  if (!process.env.DATABASE_URL) {
    const err = new Error('DATABASE_URL مش متظبط');
    err.code = 'NO_DATABASE_URL';
    throw err;
  }
  if (!client) {
    const { neon } = await import('@neondatabase/serverless');
    client = neon(process.env.DATABASE_URL);
  }
  return client.query(text, params);
}
