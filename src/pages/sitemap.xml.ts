import { SITE_URL } from '../lib/site';
import shop from '../../data/shop.json';

export function GET() {
  const pages = ['/', '/meni/', '/shop/', ...shop.proizvodi.filter((p) => p.objavljeno).map((p) => `/shop/${p.id}/`)];
  const today = new Date().toISOString().slice(0, 10);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE_URL}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
