/* Crosstalk public in-stock catalogue snapshot. Runs as a Railway cron job. */
import { S3Client } from 'bun';

// Common Ground documents the shop subdomain as its server-side Client API endpoint.
const API = 'https://crosstalk-records.common-ground.io/graphql';
const LIMIT = 100, MAX_PAGES = 30, CONCURRENCY = 6;
const QUERY = `query CrosstalkShopAll($filters: InventoryFiltersInput!, $pagination: PaginationInput!) {
  inventoryItems(filters:$filters,pagination:$pagination) {
    items { id uri type isForbiddenForSale
      data { title country genres releaseDate artists { name } images { uri } formats { name descriptions } }
      listings { id secondHand preOrder prices { sale } stock { quantity } }
    }
    pagination { page hasMore limit }
  }
}`;
const hosts = new Set(['www.crosstalkrecords.com', 'crosstalkrecords.com', 'crosstalk-records.common-ground.io']);
function assert(value, message) { if (!value) throw new Error(message); }
function productPath(uri, id, type) {
  try {
    const url = new URL(uri, API);
    const prefix = type === 'ReleaseItem' ? 'release' : type === 'ProductItem' ? 'product' : type === 'BookItem' ? 'book' : null;
    const match = url.pathname.match(/^\/(release|product|book)\/(\d+)(?:\/[^?#]*)?\/?$/i);
    return prefix && url.protocol === 'https:' && hosts.has(url.hostname) && !url.username && !url.password && !url.port &&
      match?.[1].toLowerCase() === prefix && match[2] === String(id) ? url.pathname : null;
  } catch { return null; }
}
function imageURL(uri) {
  try {
    const url = new URL(uri);
    return url.protocol === 'https:' && !url.username && !url.password &&
      !/\/MissingItem_[^/]*\.(?:jpe?g|png|webp)$/i.test(url.pathname) ? url.toString() : null;
  } catch { return null; }
}
function normalize(item, position) {
  if (!/^(ReleaseItem|ProductItem|BookItem)$/.test(item?.type || '') || item.isForbiddenForSale ||
      !/^\d+$/.test(String(item.id))) return null;
  const path = productPath(item.uri, item.id, item.type);
  if (!path) return null;
  const offers = (Array.isArray(item.listings) ? item.listings : []).filter((l) =>
    (l?.stock?.quantity === null || (Number.isInteger(l?.stock?.quantity) && l.stock.quantity > 0)) &&
    Number.isFinite(l?.prices?.sale) && l.prices.sale >= 0).map((l) => ({
      price: l.prices.sale, used: Boolean(l.secondHand), preOrder: Boolean(l.preOrder)
    }));
  if (!offers.length) return null;
  const data = item.data || {};
  const formats = (Array.isArray(data.formats) ? data.formats : [])
    .flatMap((f) => [f?.name, ...(Array.isArray(f?.descriptions) ? f.descriptions : [])]).filter(Boolean);
  const isVinyl = formats.some((v) => String(v).toLowerCase() === 'vinyl');
  const isCD = formats.some((v) => String(v).toLowerCase() === 'cd');
  const media = item.type !== 'ReleaseItem' ? 'Shop goods' : isVinyl ? 'Vinyl' : isCD ? 'CD' : 'Other music';
  const artist = (Array.isArray(data.artists) ? data.artists : []).map((a) => a?.name).filter(Boolean).join(', ');
  const title = String(data.title || 'Untitled');
  const date = data.releaseDate ? new Date(data.releaseDate) : null;
  const year = date && Number.isFinite(date.getTime()) ? date.getUTCFullYear() : null;
  return { id: String(item.id), path, position, title, artist: artist || (item.type === 'ReleaseItem' ? 'Various' : ''),
    sortName: artist || title, media, formats: [...new Set(formats)],
    genres: Array.isArray(data.genres) ? data.genres.filter((v) => typeof v === 'string') : [],
    country: String(data.country || ''), year: Number.isInteger(year) && year >= 1800 && year <= 2100 ? String(year) : '',
    image: (Array.isArray(data.images) ? data.images : []).map((im) => imageURL(im?.uri)).find(Boolean) || null, offers };
}
async function page(number) {
  const response = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { filters: { stock: 'inStock' },
      pagination: { page: number, limit: LIMIT, sort: 'created', order: -1 } } }),
    signal: AbortSignal.timeout(14000) });
  assert(response.ok, `Inventory page ${number}: HTTP ${response.status}`);
  const body = await response.json();
  assert(!body?.errors?.length, `Inventory page ${number}: GraphQL error`);
  const result = body?.data?.inventoryItems;
  assert(Array.isArray(result?.items) && result.pagination?.page === number &&
    typeof result.pagination.hasMore === 'boolean' &&
    (result.items.length || !result.pagination.hasMore), `Inventory page ${number}: incomplete`);
  return result;
}
export async function buildIndex(request = page) {
  const rows = [], ids = new Set();
  let count = 0, lastPage = 0;
  function accept(number, result) {
    assert(result.pagination?.page === number, `Inventory page ${number}: wrong number`);
    assert(Array.isArray(result.items) && typeof result.pagination.hasMore === 'boolean' &&
      (result.items.length || !result.pagination.hasMore), `Inventory page ${number}: incomplete`);
    for (const item of result.items) {
      assert(item?.id && !ids.has(String(item.id)), 'Inventory changed during scan');
      ids.add(String(item.id)); count++;
      const row = normalize(item, rows.length);
      if (row) rows.push(row);
    }
    lastPage = number;
    return result.pagination.hasMore;
  }
  let hasMore = accept(1, await request(1));
  for (let first = 2; hasMore && first <= MAX_PAGES; first += CONCURRENCY) {
    const pages = Array.from({ length: Math.min(CONCURRENCY, MAX_PAGES - first + 1) }, (_, i) => first + i);
    const results = await Promise.all(pages.map(request));
    for (let i = 0; i < results.length; i++) {
      hasMore = accept(pages[i], results[i]);
      if (!hasMore) break;
    }
  }
  assert(!hasMore && rows.length > 100 && rows.length <= 3000, 'Inventory scan did not complete');
  return { schema: 1, at: Date.now(), rawCount: count, pages: lastPage, rows };
}

if (import.meta.main) {
  const snapshot = await buildIndex();
  const s3 = new S3Client({ bucket: Bun.env.S3_BUCKET, accessKeyId: Bun.env.S3_ACCESS_KEY_ID,
    secretAccessKey: Bun.env.S3_SECRET_ACCESS_KEY, endpoint: Bun.env.S3_ENDPOINT,
    region: Bun.env.S3_REGION || 'auto', virtualHostedStyle: true });
  await s3.write('shop-all-v1.json', JSON.stringify(snapshot), { type: 'application/json' });
  console.log(JSON.stringify({ at: new Date(snapshot.at).toISOString(), rows: snapshot.rows.length,
    rawCount: snapshot.rawCount, pages: snapshot.pages }));
}
