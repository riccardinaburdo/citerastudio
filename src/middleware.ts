import { defineMiddleware } from 'astro:middleware';
import { verifyToken } from './lib/auth';

// Pagine del portale: senza login si torna alla pagina di accesso.
const PROTECTED_PAGES = ['/area-riservata/portal', '/area-riservata/admin'];
// API dei dati: senza login rispondono 401. Login e logout restano liberi.
const PROTECTED_API = ['/api/area-riservata/project', '/api/area-riservata/projects'];
const ADMIN_ONLY = ['/area-riservata/admin', ...PROTECTED_API];

const json = (status: number, error: string) =>
  new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const isApi = PROTECTED_API.some(p => pathname === p || pathname.startsWith(p + '/'));
  const isPage = PROTECTED_PAGES.some(p => pathname.startsWith(p));
  if (!isApi && !isPage) return next();

  const token = context.cookies.get('ar_token')?.value;
  const role = token ? await verifyToken(token) : null;

  if (!role) {
    if (token) context.cookies.delete('ar_token', { path: '/' });
    return isApi ? json(401, 'Unauthorized') : context.redirect('/area-riservata/');
  }

  const isAdminOnly = isApi || ADMIN_ONLY.some(p => pathname.startsWith(p));
  if (isAdminOnly && role !== 'admin') {
    return isApi ? json(403, 'Forbidden') : new Response('Forbidden', { status: 403 });
  }

  context.locals.role = role;
  return next();
});
