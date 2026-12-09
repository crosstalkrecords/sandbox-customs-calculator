/* Crosstalk public catalogue snapshot reader. Never exposes bucket credentials. */
import { S3Client } from 'bun';

const s3 = new S3Client({ bucket: Bun.env.S3_BUCKET, accessKeyId: Bun.env.S3_ACCESS_KEY_ID,
  secretAccessKey: Bun.env.S3_SECRET_ACCESS_KEY, endpoint: Bun.env.S3_ENDPOINT,
  region: Bun.env.S3_REGION || 'auto', virtualHostedStyle: true });
const origins = new Set(['https://www.crosstalkrecords.com', 'https://crosstalkrecords.com',
  'https://crosstalk-records.common-ground.io']);
let cached = null;
let loading = null;
async function snapshot() {
  if (cached && Date.now() - cached.loaded < 30000) return cached;
  if (!loading) loading = (async () => {
    const text = await s3.file('shop-all-v1.json').text();
    const data = JSON.parse(text);
    if (data.schema !== 1 || !Number.isFinite(data.at) || !Array.isArray(data.rows) ||
        data.rows.length < 100 || data.rows.length > 3000 || data.at > Date.now() + 60000)
      throw new Error('Invalid snapshot');
    cached = { at: data.at, rows: data.rows, text, loaded: Date.now() };
    return cached;
  })().finally(() => { loading = null; });
  try { return await loading; } catch { return cached; }
}
Bun.serve({ port: Number(Bun.env.PORT || 3000), async fetch(request) {
  const url = new URL(request.url);
  if (url.pathname === '/health') return new Response('ok', { status: 200 });
  if (url.pathname !== '/shop-all-v1.json' || request.method !== 'GET') return new Response('Not found', { status: 404 });
  const origin = request.headers.get('Origin') || '';
  const cors = origins.has(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
  const data = await snapshot();
  if (!data || Date.now() - data.at > 15 * 60 * 1000)
    return new Response('Catalogue refresh unavailable', { status: 503,
      headers: { ...cors, 'Cache-Control': 'no-store' } });
  return new Response(data.text, { headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=30',
    'X-Catalogue-Checked-At': new Date(data.at).toISOString() } });
} });
