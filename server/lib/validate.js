/* تحقق من المدخلات. كل الدوال بترجّع نص نظيف أو بترمي ValidationError. */

export const STATUSES = ['جديد', 'في المطبخ', 'مع الدليفري', 'تم التوصيل', 'ملغي'];
export const FINAL_STATUSES = ['تم التوصيل', 'ملغي'];
export const MODES = ['delivery', 'pickup'];

export class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.code = 'INVALID';
    this.field = field;
  }
}

export function str(value, { min = 0, max = 200, field = 'field', required = true } = {}) {
  if (value === null || value === undefined) {
    if (required) throw new ValidationError('مطلوب: ' + field, field);
    return null;
  }
  if (typeof value !== 'string') throw new ValidationError('لازم يكون نص: ' + field, field);
  const out = value.replace(/\s+/g, ' ').trim();
  if (out.length < min) throw new ValidationError('قصير أوي: ' + field, field);
  if (out.length > max) throw new ValidationError('طويل أوي: ' + field, field);
  return out;
}

export function multi(value, { max = 300, field = 'notes' } = {}) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw new ValidationError('نص غير صحيح: ' + field, field);
  const out = value.trim();
  if (out.length > max) throw new ValidationError('طويل أوي: ' + field, field);
  return out || null;
}

export function phone(value, field = 'phone') {
  const digits = String(value || '').replace(/[\s\-()+]/g, '');
  const norm = digits.replace(/^0020/, '0').replace(/^20/, '0');
  if (!/^01[0-9]{9}$/.test(norm)) {
    throw new ValidationError('رقم الموبايل لازم ١١ رقم ويبدأ بـ 01', field);
  }
  return norm;
}

export function int(value, { min = 0, max = 100000, field = 'value' } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new ValidationError('رقم غير صحيح: ' + field, field);
  const r = Math.round(n);
  if (r < min || r > max) throw new ValidationError('خارج النطاق: ' + field, field);
  return r;
}

export function bool(value, field = 'value') {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  throw new ValidationError('صح أو غلط بس: ' + field, field);
}

export function oneOf(value, allowed, field = 'value') {
  if (allowed.indexOf(value) < 0) throw new ValidationError('قيمة مش مسموحة: ' + field, field);
  return value;
}

export function token(value, field = 'token') {
  const t = String(value || '');
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(t)) throw new ValidationError('توكن غير صحيح', field);
  return t;
}
