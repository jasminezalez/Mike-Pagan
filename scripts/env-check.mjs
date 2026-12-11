// Prints which settings this build can see (never their values) to debug Vercel environment variables.
const names = ['APP_PASSWORD', 'TRACERFY_API_KEY', 'PHONE_LIMIT'];
const env = process.env.VERCEL_ENV || 'local';
console.log(`Env check (${env}, project ${process.env.VERCEL_PROJECT_ID || '?'}): ` +
  names.map(n => `${n}=${process.env[n] ? `set (${String(process.env[n]).trim().length} chars)` : 'MISSING'}`).join(', '));
const close = Object.keys(process.env).filter(k => /pass|tracer|phone/i.test(k) && !names.includes(k));
if (close.length) console.log(`Env check: similar names found: ${close.join(', ')} (check spelling)`);
