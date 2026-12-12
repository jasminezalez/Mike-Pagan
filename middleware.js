// Password-protects the whole site, data files included. Blocks everyone if APP_PASSWORD is unset.
// Any username works; only the password is checked. Surrounding spaces in the env value are ignored.
import { next } from '@vercel/functions';

function decode(header) {
  try {
    const bytes = Uint8Array.from(atob(header.slice(6)), c => c.charCodeAt(0));
    const text = new TextDecoder().decode(bytes);
    return text.slice(text.indexOf(':') + 1);
  } catch { return null; }
}

export default function middleware(request) {
  const password = (process.env.APP_PASSWORD || '').trim();
  const auth = request.headers.get('authorization') || '';
  if (password && auth.startsWith('Basic ') && decode(auth)?.trim() === password) return next();
  return new Response(password ? 'Login required' : 'Site is locked: APP_PASSWORD is not set in Vercel.', {
    status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Leads", charset="UTF-8"' },
  });
}
