// Password-protects the whole site, data files included. Blocks everyone if APP_PASSWORD is unset.
import { next } from '@vercel/functions';

export default function middleware(request) {
  const password = process.env.APP_PASSWORD;
  if (password && request.headers.get('authorization') === `Basic ${btoa(`team:${password}`)}`) return next();
  return new Response('Login required', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Leads"' } });
}
