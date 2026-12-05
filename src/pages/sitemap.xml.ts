import type { APIRoute } from 'astro';
import { SETUPS_CATALOG } from '../data/setupsCatalog';

export const GET: APIRoute = ({ site }) => {
  const origin = site ? site.toString().replace(/\/$/, '') : 'https://marvelousshivam.github.io';
  const today = new Date().toISOString().slice(0, 10);

  const staticRoutes = [
    { path: '/', priority: '1.0', changefreq: 'weekly', lastmod: today },
    { path: '/docs', priority: '0.9', changefreq: 'weekly', lastmod: today },
    { path: '/setups', priority: '0.9', changefreq: 'daily', lastmod: today },
    { path: '/setups/community', priority: '0.85', changefreq: 'daily', lastmod: today },
    { path: '/setups/submit', priority: '0.7', changefreq: 'monthly', lastmod: today },
  ];

  const setupRoutes = SETUPS_CATALOG.map((s) => ({
    path: `/setups/${s.slug}`,
    priority: s.featured ? '0.85' : '0.75',
    changefreq: 'weekly',
    lastmod: s.createdAt || today,
  }));

  const urls = [...staticRoutes, ...setupRoutes]
    .map(
      (r) => `  <url>
    <loc>${origin}${r.path}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
