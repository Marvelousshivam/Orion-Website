import type { APIRoute } from 'astro';
import { SETUPS_CATALOG } from '../data/setupsCatalog';

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL('http://localhost:4321');
  const today = new Date().toISOString().slice(0, 10);
  const pages: { path: string; priority: string; lastmod: string }[] = [
    { path: '/', priority: '1.0', lastmod: today },
    { path: '/setups/', priority: '0.8', lastmod: today },
    { path: '/guide/', priority: '0.8', lastmod: today },
    { path: '/setups/submit/', priority: '0.4', lastmod: today },
    ...SETUPS_CATALOG.map((s) => ({ path: `/setups/${s.slug}/`, priority: '0.6', lastmod: s.createdAt || today })),
  ];
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    pages
      .map(
        (p) =>
          `  <url><loc>${new URL(p.path, origin).toString()}</loc><lastmod>${p.lastmod}</lastmod><priority>${p.priority}</priority></url>`
      )
      .join('\n') +
    '\n</urlset>\n';
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
