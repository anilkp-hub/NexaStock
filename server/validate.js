export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** Collects field errors, then throws them all at once. */
export function validator(body = {}) {
  const errors = {};
  const fail = (key, msg) => { errors[key] ??= msg; };
  return {
    text(key, label, { required = false, max = 200 } = {}) {
      const raw = body[key] ?? '';
      if (typeof raw !== 'string') { fail(key, `${label} must be text`); return ''; }
      const v = raw.trim();
      if (required && !v) fail(key, `${label} is required`);
      else if (v.length > max) fail(key, `${label} must be ${max} characters or fewer`);
      return v;
    },
    int(key, label, { min = 0, max = 1_000_000_000 } = {}) {
      const raw = body[key];
      const v = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
      if (!Number.isInteger(v) || v < min || v > max) fail(key, `${label} must be a whole number from ${min} to ${max}`);
      return v;
    },
    money(key, label) {
      const raw = body[key];
      const v = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
      if (!Number.isFinite(v) || v < 0 || v > 1e9) fail(key, `${label} must be a number of 0 or more`);
      return Math.round(v * 100);
    },
    fail,
    done() {
      if (Object.keys(errors).length) throw new HttpError(400, Object.values(errors)[0], errors);
    },
  };
}
