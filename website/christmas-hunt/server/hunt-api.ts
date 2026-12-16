/**
 * Isolated Christmas hunt service. Bun entrypoint; also importable by Node 24.
 * Coupon identifiers, denominations, clues and gates are private configuration.
 * This service has no Common Ground mutation, claim ledger or reservation path.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export type Mode = 'demo' | 'preview' | 'live';
export type PrizeState = 'available' | 'redeemed' | 'unknown' | 'disabled';
type Clue = Readonly<{ index: number; word: string }>;
type Challenge = Readonly<{ side: 'B'; runout: true }>;
type Prize = Readonly<{
  id: string;
  code: string;
  expectedAmount: number;
  displayAmount?: number;
  interaction: string;
  clue?: Clue;
  challenge?: Challenge;
  terms?: string;
  demoState?: PrizeState;
}>;
export type HuntConfig = Readonly<{
  mode: Mode;
  campaign: string;
  prizes: readonly Prize[];
  origins: readonly string[];
  liveEnabled: boolean;
  previewToken: string;
  cgApiKey: string;
}>;
type PublicStatus = {
  id: string;
  state: PrizeState;
  redemptionVerified: boolean;
  redemptionSource?: 'common-ground' | 'demo';
  reason?: 'inactive' | 'outside-date-range';
};
type InternalStatus = PublicStatus & { expiresAt?: number };
type Snapshot = { checkedAt: string; cachedAt: number; prizes: InternalStatus[] };
type Dependencies = {
  fetch?: typeof fetch;
  now?: () => number;
  monotonicNow?: () => number;
  upstreamTimeoutMs?: number;
  diagnosticLog?: (event: Record<string, unknown>) => void;
};

export const LIMITS = Object.freeze({
  prizes: 16,
  configBytes: 32_768,
  requestBytes: 2_048,
  upstreamBytes: 131_072,
  upstreamTimeoutMs: 4_500,
  requestBodyTimeoutMs: 1_500,
  cacheMs: 60_000,
  cgRequestsPerMinute: 2,
  publicRequestsPerMinute: 240,
});

const CG_ENDPOINT = 'https://api-admin.common-ground.io/graphql';
const DEFAULT_ORIGINS = Object.freeze([
  'https://www.crosstalkrecords.com',
  'https://admin.common-ground.io',
]);
const ID = /^[a-z][a-z0-9-]{1,63}$/;
const CODE = /^[A-Z0-9][A-Z0-9_-]{2,63}$/;
const TEST_PREFIX = /^XTTEST[A-Z0-9]{6}$/;
const STATES = new Set<PrizeState>(['available', 'redeemed', 'unknown', 'disabled']);
const BASE_TERMS = 'One use only, in AUD. The first successful redemption wins. Revealing a code does not reserve it. Availability is confirmed at checkout.';
const encoder = new TextEncoder();

function plain(value: unknown): value is Record<string, any> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function exactKeys(value: Record<string, any>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}

function text(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}

function cents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 10_000) return null;
  const result = Math.round(value * 100);
  return Math.abs(result - value * 100) < 0.00001 ? result : null;
}

function amount(value: unknown): value is number {
  const result = cents(value);
  return result !== null && result > 0;
}

function configurationError(field: string): never {
  // Field names only: never interpolate supplied values, coupon codes or keys.
  throw new Error(`Invalid hunt configuration: ${field}`);
}

function jsonEnvironment(value: string | undefined, field: string): unknown {
  if (!value || encoder.encode(value).byteLength > LIMITS.configBytes) configurationError(field);
  try { return JSON.parse(value); } catch { return configurationError(field); }
}

/** All environment configuration is validated once, before accepting requests. */
export function loadConfiguration(env: Record<string, string | undefined>): HuntConfig {
  const mode = env.HUNT_MODE ?? 'demo';
  if (!['demo', 'preview', 'live'].includes(mode)) configurationError('HUNT_MODE');
  const raw = jsonEnvironment(env.PRIZE_CONFIG_JSON, 'PRIZE_CONFIG_JSON');
  if (!plain(raw) || !exactKeys(raw, ['schema', 'mode', 'campaign', 'prizes']) || raw.schema !== 1 || raw.mode !== mode || typeof raw.campaign !== 'string' || !ID.test(raw.campaign)) {
    configurationError('PRIZE_CONFIG_JSON envelope');
  }
  if (!Array.isArray(raw.prizes) || raw.prizes.length < 1 || raw.prizes.length > LIMITS.prizes) configurationError('prizes');
  const ids = new Set<string>();
  const codes = new Set<string>();
  const clueIndices = new Set<number>();
  const prizes = raw.prizes.map((entry: unknown): Prize => {
    if (!plain(entry) || !exactKeys(entry, ['id', 'code', 'expectedAmount', 'displayAmount', 'interaction', 'clue', 'challenge', 'terms', 'demoState'])) configurationError('prize fields');
    if (typeof entry.id !== 'string' || !ID.test(entry.id) || ids.has(entry.id)) configurationError('prize id');
    if (typeof entry.code !== 'string' || !CODE.test(entry.code) || codes.has(entry.code)) configurationError('prize code');
    if (!amount(entry.expectedAmount) || entry.expectedAmount > 100) configurationError('expectedAmount');
    if (typeof entry.interaction !== 'string' || !ID.test(entry.interaction)) configurationError('interaction');
    if (mode === 'preview') {
      if (!TEST_PREFIX.test(entry.code) || entry.expectedAmount > 1 || !amount(entry.displayAmount) || entry.displayAmount > 100 || entry.displayAmount < entry.expectedAmount) {
        configurationError('preview disposable denomination, prefix or displayAmount');
      }
    } else if ('displayAmount' in entry) {
      configurationError('displayAmount is preview-only');
    }
    if (mode === 'demo' && !TEST_PREFIX.test(entry.code) && !/^DEMO-/.test(entry.code)) configurationError('demo synthetic code');
    if (mode === 'live' && /^(?:XTTEST|DEMO-)/.test(entry.code)) configurationError('live code purpose');
    if ('terms' in entry && !text(entry.terms, 800)) configurationError('terms');
    if ('clue' in entry) {
      if (!plain(entry.clue) || !exactKeys(entry.clue, ['index', 'word']) || !Number.isInteger(entry.clue.index) || entry.clue.index < 1 || entry.clue.index > 4 || clueIndices.has(entry.clue.index) || typeof entry.clue.word !== 'string' || !/^[A-Z][A-Z -]{0,29}$/.test(entry.clue.word)) configurationError('clue');
      clueIndices.add(entry.clue.index);
    }
    if ('challenge' in entry && (!plain(entry.challenge) || !exactKeys(entry.challenge, ['side', 'runout']) || entry.challenge.side !== 'B' || entry.challenge.runout !== true)) configurationError('challenge');
    if ('demoState' in entry && (mode !== 'demo' || !STATES.has(entry.demoState))) configurationError('demoState');
    ids.add(entry.id);
    codes.add(entry.code);
    return Object.freeze({
      id: entry.id,
      code: entry.code,
      expectedAmount: entry.expectedAmount,
      interaction: entry.interaction,
      ...(mode === 'preview' ? { displayAmount: entry.displayAmount } : {}),
      ...(entry.clue ? { clue: Object.freeze({ index: entry.clue.index, word: entry.clue.word }) } : {}),
      ...(entry.challenge ? { challenge: Object.freeze({ side: 'B' as const, runout: true as const }) } : {}),
      ...(entry.terms ? { terms: entry.terms } : {}),
      ...(entry.demoState ? { demoState: entry.demoState } : {}),
    });
  });

  const rawOrigins = env.HUNT_ALLOWED_ORIGINS_JSON === undefined
    ? DEFAULT_ORIGINS
    : jsonEnvironment(env.HUNT_ALLOWED_ORIGINS_JSON, 'HUNT_ALLOWED_ORIGINS_JSON');
  if (!Array.isArray(rawOrigins) || rawOrigins.length < 1 || rawOrigins.length > 8) configurationError('origins');
  const origins = rawOrigins.map((origin: unknown) => {
    if (typeof origin !== 'string') configurationError('origin');
    try {
      const url = new URL(origin);
      if (url.protocol !== 'https:' || url.origin !== origin || url.username || url.password || url.port || url.hostname.includes('*')) configurationError('origin');
      return url.origin;
    } catch { return configurationError('origin'); }
  });
  const previewToken = env.HUNT_PREVIEW_TOKEN ?? '';
  if (mode === 'preview' && !/^[A-Za-z0-9_-]{32,256}$/.test(previewToken)) configurationError('HUNT_PREVIEW_TOKEN');
  const liveEnabled = env.HUNT_LIVE_ENABLED === '1';
  const cgApiKey = env.CG_API_KEY ?? '';
  if ((mode === 'preview' || (mode === 'live' && liveEnabled)) && (!cgApiKey || cgApiKey.length > 4_096 || /[\r\n]/.test(cgApiKey))) configurationError('CG_API_KEY');
  return Object.freeze({ mode: mode as Mode, campaign: raw.campaign, prizes: Object.freeze(prizes), origins: Object.freeze([...new Set(origins)]), liveEnabled, previewToken, cgApiKey });
}

/** One rolling window for the whole process, never a per-visitor CG budget. */
export class RollingBudget {
  private stamps: number[] = [];
  private maximum: number;
  private windowMs: number;
  private clock: () => number;
  constructor(maximum: number, windowMs: number, clock: () => number) {
    this.maximum = maximum;
    this.windowMs = windowMs;
    this.clock = clock;
  }
  take(): boolean {
    const at = this.clock();
    this.stamps = this.stamps.filter(stamp => stamp > at - this.windowMs);
    if (this.stamps.length >= this.maximum) return false;
    this.stamps.push(at);
    return true;
  }
  retryAfter(): number {
    return Math.max(1, Math.ceil(((this.stamps[0] ?? this.clock()) + this.windowMs - this.clock()) / 1_000));
  }
}

function unknown(prize: Prize): InternalStatus {
  return { id: prize.id, state: 'unknown', redemptionVerified: false };
}

function dateValue(value: unknown): number | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  if (typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return undefined;
  const parsed = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed < 8_640_000_000_000_000 ? parsed : undefined;
}

function spendingHistory(value: unknown): value is Record<string, any>[] {
  return Array.isArray(value) && value.length <= 64 && value.every(row => {
    if (!plain(row) || !('orderRef' in row) || !('amount' in row) || !('date' in row)) return false;
    return (row.orderRef === null || text(row.orderRef, 200))
      && (row.amount === null || cents(row.amount) !== null)
      && dateValue(row.date) !== undefined;
  });
}

/** Spending records, never the ambiguous redeemed flag alone, prove use. */
export function classifyVoucher(prize: Prize, connection: unknown, now: number, onFailure?: (field: string) => void): InternalStatus {
  const fail = (field: string) => { onFailure?.(field); return unknown(prize); };
  if (!plain(connection) || !plain(connection.pagination)) return fail('connection_shape');
  if (connection.pagination.count !== 1) return fail('match_count');
  if (!Array.isArray(connection.vouchers) || connection.vouchers.length !== 1) return fail('match_rows');
  const row = connection.vouchers[0];
  if (!plain(row)) return fail('voucher_shape');
  if (row.id !== prize.code) return fail('voucher_id');
  if (row.type !== 'coupon') return fail('voucher_type');
  if (row.redeemType !== 'value') return fail('redemption_type');
  if (row.spendingLimit !== 1) return fail('spending_limit');
  if (!Array.isArray(row.spendings)) return fail('spending_history_missing');
  if (!spendingHistory(row.spendings)) return fail('spending_history_invalid');
  if (cents(row.value) === null) return fail('remaining_value');
  const original = cents(row.originalValue);
  const expected = cents(prize.expectedAmount);
  // Legacy unused rows can establish denomination from their unchanged balance.
  // A spent row with no original denomination cannot establish the prize value.
  if (row.originalValue === null) {
    if (row.spendings.length !== 0) return fail('original_value_missing');
    if (cents(row.value) !== expected) return fail('denomination');
  } else if (original === null || original !== expected) return fail('denomination');
  const verified = { id: prize.id, redemptionVerified: true, redemptionSource: 'common-ground' as const };
  if (row.spendings.length >= row.spendingLimit) return { ...verified, state: 'redeemed' };
  if (row.redeemed === true) return { ...verified, state: 'disabled', reason: 'inactive' };
  if (typeof row.redeemed !== 'boolean') return fail('redeemed_flag');
  // CG's published Boolean field is nullable. When it is null, validate the
  // explicit date bounds below; an explicit false still disables the voucher.
  if (row.isInRange !== null && typeof row.isInRange !== 'boolean') return fail('range_flag');
  const startsAt = dateValue(row.startDate);
  const expiresAt = dateValue(row.expires);
  if (startsAt === undefined) return fail('start_date_format');
  if (expiresAt === undefined) return fail('expiry_format');
  if (startsAt !== null && expiresAt !== null && expiresAt <= startsAt) return fail('date_order');
  if (row.isInRange === false || (startsAt !== null && startsAt > now) || (expiresAt !== null && expiresAt <= now)) return { ...verified, state: 'disabled', reason: 'outside-date-range' };
  if (cents(row.value) !== expected) return fail('remaining_balance');
  return { ...verified, state: 'available', ...(expiresAt === null ? {} : { expiresAt }) };
}

function publicStatus(status: InternalStatus, now: number): PublicStatus {
  const expired = status.state === 'available' && status.expiresAt !== undefined && status.expiresAt <= now;
  return {
    id: status.id,
    state: expired ? 'disabled' : status.state,
    redemptionVerified: status.redemptionVerified,
    ...(status.redemptionSource ? { redemptionSource: status.redemptionSource } : {}),
    ...(expired ? { reason: 'outside-date-range' as const } : status.reason ? { reason: status.reason } : {}),
  };
}

function fixedQuery(prizes: readonly Prize[]): { query: string; variables: Record<string, string> } {
  const definitions = prizes.map((_, index) => `$code${index}: String!`).join(', ');
  const fields = prizes.map((_, index) => `p${index}: vouchers(voucherId: $code${index}, type: "coupon", limit: 2, page: 1) { pagination { count } vouchers { id type redeemType value originalValue spendingLimit redeemed isInRange startDate expires spendings { orderRef amount date } } }`).join('\n');
  return {
    query: `query HuntVoucherState(${definitions}) {\n${fields}\n}`,
    variables: Object.fromEntries(prizes.map((prize, index) => [`code${index}`, prize.code])),
  };
}

class ProtocolError extends Error {
  readonly status: number;
  readonly publicCode: string;
  constructor(status: number, publicCode: string) { super(publicCode); this.status = status; this.publicCode = publicCode; }
}

async function boundedJSON(body: ReadableStream<Uint8Array> | null, declared: string | null, max: number, signal: AbortSignal): Promise<unknown> {
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > max)) throw new ProtocolError(413, 'body_too_large');
  if (!body) throw new ProtocolError(400, 'invalid_json');
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    while (true) {
      if (signal.aborted) throw new ProtocolError(408, 'request_timeout');
      const part = await reader.read();
      if (signal.aborted) throw new ProtocolError(408, 'request_timeout');
      if (part.done) break;
      size += part.value.byteLength;
      if (size > max) throw new ProtocolError(413, 'body_too_large');
      chunks.push(part.value);
    }
    const data = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
    try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data)); }
    catch { throw new ProtocolError(400, 'invalid_json'); }
  } finally {
    signal.removeEventListener('abort', cancel);
    void reader.cancel().catch(() => {});
  }
}

function retryDelay(response: Response, wallNow: number): number {
  const raw = response.headers.get('retry-after');
  if (raw === null) return LIMITS.cacheMs;
  const milliseconds = /^\d+$/.test(raw) ? Number(raw) * 1_000 : Date.parse(raw) - wallNow;
  return Number.isFinite(milliseconds) ? Math.max(LIMITS.cacheMs, Math.min(milliseconds, 3_600_000)) : LIMITS.cacheMs;
}

function graphqlFailureCategories(errors: unknown[]): string[] {
  const categories = errors.slice(0, 16).map(error => {
    if (!plain(error)) return 'error_shape';
    // Inspect in memory, but never return/log messages or extension values.
    const message = typeof error.message === 'string' ? error.message.slice(0, 2_000) : '';
    const code = plain(error.extensions) ? error.extensions.code : null;
    if (['UNAUTHENTICATED', 'FORBIDDEN'].includes(code) || /unauthori[sz]ed|unauthenticated|authentication|forbidden|permission|access denied|invalid.{0,30}(?:token|secret|key)/i.test(message)) return 'authentication_or_permission';
    if (code === 'RATE_LIMITED' || /too many requests|rate.{0,20}limit/i.test(message)) return 'rate_limit';
    if (/complexity|too (?:deep|many aliases)|maximum.{0,20}(?:depth|alias)|depth.{0,20}(?:exceed|limit)/i.test(message)) return 'query_limit';
    if (code === 'GRAPHQL_VALIDATION_FAILED' || /cannot query field|unknown (?:argument|type)|is not defined by type|variable.{0,80}(?:invalid|required|expect)/i.test(message)) return 'schema_validation';
    return 'other_graphql_error';
  });
  return [...new Set(categories)];
}

/** Create one instance for the whole Bun process; do not create per request. */
export function createHuntService(config: HuntConfig, dependencies: Dependencies = {}) {
  const fetcher = dependencies.fetch ?? globalThis.fetch;
  const wallNow = dependencies.now ?? Date.now;
  const clock = dependencies.monotonicNow ?? (() => performance.now());
  const timeoutMs = Math.min(LIMITS.upstreamTimeoutMs, Math.max(1, dependencies.upstreamTimeoutMs ?? LIMITS.upstreamTimeoutMs));
  const origins = new Set(config.origins);
  const byId = new Map(config.prizes.map(prize => [prize.id, prize]));
  const cgBudget = new RollingBudget(LIMITS.cgRequestsPerMinute, 60_000, clock);
  const requestBudget = new RollingBudget(LIMITS.publicRequestsPerMinute, 60_000, clock);
  const queryBody = JSON.stringify(fixedQuery(config.prizes));
  const tokenHash = createHash('sha256').update(config.previewToken).digest();
  const diagnosticLog = dependencies.diagnosticLog ?? (event => console.info(JSON.stringify(event)));
  const log = (details: Record<string, unknown>) => {
    try { diagnosticLog({ event: 'hunt_cg_check', ...details }); } catch { /* Observability never changes availability. */ }
  };
  let snapshot: Snapshot | null = null;
  let pending: Promise<Snapshot> | null = null;
  let upstreamBlockedUntil = 0;

  const allUnknown = (): Snapshot => ({ checkedAt: new Date(wallNow()).toISOString(), cachedAt: clock(), prizes: config.prizes.map(unknown) });

  async function refresh(): Promise<Snapshot> {
    if (clock() < upstreamBlockedUntil || !cgBudget.take()) return allUnknown();
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let diagnostic: Record<string, unknown> = { category: 'network' };
    // The outer race also bounds a broken transport that ignores AbortSignal.
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => { diagnostic = { category: 'timeout' }; controller.abort(); reject(new Error('upstream_timeout')); }, timeoutMs);
    });
    const read = async (): Promise<Snapshot> => {
      const response = await fetcher(CG_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.cgApiKey}`, Accept: 'application/json', 'Content-Type': 'application/json' },
        body: queryBody,
        signal: controller.signal,
        redirect: 'error',
        cache: 'no-store',
        credentials: 'omit',
      });
      diagnostic = { category: 'http', httpStatus: response.status };
      if (!response.ok) {
        if (response.status === 429 || response.status === 503) upstreamBlockedUntil = clock() + retryDelay(response, wallNow());
        void response.body?.cancel().catch(() => {});
        throw new Error('upstream_unavailable');
      }
      if (!/^application\/(?:json|graphql-response\+json)(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
        diagnostic = { category: 'content_type', httpStatus: response.status };
        void response.body?.cancel().catch(() => {});
        throw new Error('upstream_protocol');
      }
      diagnostic = { category: 'response_body', httpStatus: response.status };
      const result = await boundedJSON(response.body, response.headers.get('content-length'), LIMITS.upstreamBytes, controller.signal);
      if (plain(result) && Array.isArray(result.errors) && result.errors.length > 0) {
        diagnostic = { category: 'graphql', httpStatus: response.status, errorCount: Math.min(result.errors.length, 100), errorCategories: graphqlFailureCategories(result.errors) };
        throw new Error('upstream_schema');
      }
      if (!plain(result) || !plain(result.data) || (result.errors !== undefined && !Array.isArray(result.errors))) {
        diagnostic = { category: 'response_schema', httpStatus: response.status };
        throw new Error('upstream_schema');
      }
      const at = wallNow();
      const failures: { id: string; field: string }[] = [];
      const prizes = config.prizes.map((prize, index) => classifyVoucher(prize, result.data[`p${index}`], at, field => failures.push({ id: prize.id, field })));
      const states = Object.fromEntries([...STATES].map(state => [state, prizes.filter(prize => prize.state === state).length]));
      log({ outcome: failures.length ? 'validation_error' : 'ok', httpStatus: response.status, states, ...(failures.length ? { failures } : {}) });
      return { checkedAt: new Date(at).toISOString(), cachedAt: clock(), prizes };
    };
    try { return await Promise.race([read(), deadline]); }
    catch { log({ outcome: 'upstream_error', ...diagnostic }); return allUnknown(); }
    finally { if (timeout !== undefined) clearTimeout(timeout); controller.abort(); }
  }

  async function getSnapshot(): Promise<Snapshot> {
    if (snapshot && clock() >= snapshot.cachedAt && clock() - snapshot.cachedAt < LIMITS.cacheMs) return snapshot;
    if (pending) return pending;
    pending = (async () => {
      const next = config.mode === 'demo'
        ? {
          checkedAt: new Date(wallNow()).toISOString(), cachedAt: clock(),
          prizes: config.prizes.map(prize => ({ id: prize.id, state: prize.demoState ?? 'available', redemptionVerified: prize.demoState !== 'unknown', ...(prize.demoState === 'unknown' ? {} : { redemptionSource: 'demo' as const }) })),
        }
        : await refresh();
      snapshot = next;
      return next;
    })();
    try { return await pending; } finally { pending = null; }
  }

  function reply(value: unknown, status: number, origin: string | null, extra: Record<string, string> = {}): Response {
    const headers = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'Pragma': 'no-cache',
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      ...extra,
    });
    if (origin && origins.has(origin)) headers.set('Access-Control-Allow-Origin', origin);
    return new Response(status === 204 ? null : JSON.stringify(value), { status, headers });
  }

  function error(code: string, status: number, origin: string | null, extra: Record<string, string> = {}): Response {
    return reply({ schema: 1, error: code }, status, origin, extra);
  }

  function authorized(request: Request): boolean {
    if (config.mode !== 'preview') return true;
    const token = request.headers.get('x-hunt-preview-token') ?? '';
    return token.length <= 256 && timingSafeEqual(createHash('sha256').update(token).digest(), tokenHash);
  }

  async function handler(request: Request): Promise<Response> {
    const origin = request.headers.get('origin');
    if (!requestBudget.take()) return error('rate_limited', 429, origin, { 'Retry-After': String(requestBudget.retryAfter()) });
    const url = new URL(request.url);
    if (url.search || url.hash) return error('unexpected_parameters', 400, origin);
    if (url.pathname === '/health') {
      if (!['GET', 'HEAD'].includes(request.method)) return error('method_not_allowed', 405, origin, { Allow: 'GET, HEAD' });
      const response = reply({ schema: 1, status: 'ok' }, 200, origin);
      return request.method === 'HEAD' ? new Response(null, { status: 200, headers: response.headers }) : response;
    }
    const requiredMethod = url.pathname === '/v1/state' ? 'GET' : url.pathname === '/v1/reveal' ? 'POST' : null;
    if (!requiredMethod) return error('not_found', 404, origin);
    if (!origin || !origins.has(origin)) return error('origin_not_allowed', 403, null);
    if (request.method === 'OPTIONS') {
      if (request.headers.get('access-control-request-method') !== requiredMethod) return error('method_not_allowed', 405, origin);
      const requested = (request.headers.get('access-control-request-headers') ?? '').toLowerCase().split(',').map(value => value.trim()).filter(Boolean);
      const permitted = config.mode === 'preview' ? ['accept', 'content-type', 'x-hunt-preview-token'] : ['accept', 'content-type'];
      if (requested.some(header => !permitted.includes(header))) return error('headers_not_allowed', 403, origin);
      return reply(null, 204, origin, {
        'Access-Control-Allow-Methods': requiredMethod,
        'Access-Control-Allow-Headers': permitted.join(', '),
        'Access-Control-Max-Age': '300',
      });
    }
    if (request.method !== requiredMethod) return error('method_not_allowed', 405, origin, { Allow: `${requiredMethod}, OPTIONS` });
    if (!authorized(request)) return error('preview_auth_required', 401, origin);
    if (config.mode === 'live' && !config.liveEnabled) return error('campaign_disabled', 503, origin);
    if (request.method === 'GET') {
      const state = await getSnapshot();
      return reply({ schema: 1, mode: config.mode, checkedAt: state.checkedAt, prizes: state.prizes.map(record => publicStatus(record, wallNow())) }, 200, origin);
    }
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '') || (request.headers.has('content-encoding') && request.headers.get('content-encoding') !== 'identity')) {
      return error('json_required', 415, origin);
    }
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    if (request.signal.aborted) controller.abort();
    request.signal.addEventListener('abort', onAbort, { once: true });
    const bodyTimer = setTimeout(onAbort, LIMITS.requestBodyTimeoutMs);
    let body: unknown;
    try { body = await boundedJSON(request.body, request.headers.get('content-length'), LIMITS.requestBytes, controller.signal); }
    catch (exception) {
      return exception instanceof ProtocolError ? error(exception.publicCode, exception.status, origin) : error('invalid_request', 400, origin);
    } finally { clearTimeout(bodyTimer); request.signal.removeEventListener('abort', onAbort); }
    if (!plain(body) || !exactKeys(body, ['campaign', 'prizeId', 'interaction', 'challenge']) || body.campaign !== config.campaign || typeof body.prizeId !== 'string' || !ID.test(body.prizeId)) return error('invalid_request', 400, origin);
    const prize = byId.get(body.prizeId);
    if (!prize) return error('unknown_prize', 404, origin);
    const challengeOK = prize.challenge
      ? plain(body.challenge) && exactKeys(body.challenge, ['side', 'runout']) && body.challenge.side === 'B' && body.challenge.runout === true
      : body.challenge === undefined || body.challenge === null;
    if (body.interaction !== prize.interaction || !challengeOK) return error('interaction_incomplete', 409, origin);
    const state = await getSnapshot();
    const status = publicStatus(state.prizes.find(record => record.id === prize.id) ?? unknown(prize), wallNow());
    const displayAmount = config.mode === 'preview' ? prize.displayAmount! : prize.expectedAmount;
    const terms = config.mode === 'preview'
      ? `TEST ONLY: this disposable test code deducts $${prize.expectedAmount.toFixed(2)} AUD; the launch prize is $${displayAmount.toFixed(2)} AUD. ${prize.terms ?? BASE_TERMS}`
      : config.mode === 'demo'
        ? `DEMO ONLY: this synthetic code does not provide a real discount. ${prize.terms ?? BASE_TERMS}`
        : prize.terms ?? BASE_TERMS;
    const { id: _id, ...record } = status;
    return reply({
      schema: 1, mode: config.mode, prizeId: prize.id, ...record,
      ...(status.state === 'available' && status.redemptionVerified ? { code: prize.code } : {}),
      ...(prize.clue ? { clue: { index: prize.clue.index, word: prize.clue.word } } : {}),
      amount: displayAmount,
      currency: 'AUD',
      ...(config.mode === 'preview' ? { testVoucherAmount: prize.expectedAmount } : {}),
      terms,
    }, 200, origin);
  }

  return Object.freeze({
    fetch: async (request: Request): Promise<Response> => {
      try { return await handler(request); }
      catch { return error('service_unavailable', 503, request.headers.get('origin')); }
    },
  });
}

// Railway Function entrypoint. Importing the file for tests does not start a server.
declare const Bun: { serve: (options: Record<string, unknown>) => unknown };
if (import.meta.main && typeof Bun !== 'undefined') {
  try {
    const config = loadConfiguration(process.env);
    const service = createHuntService(config);
    const port = Number(process.env.PORT ?? 3000);
    if (!Number.isInteger(port) || port < 1 || port > 65_535) configurationError('PORT');
    Bun.serve({ port, hostname: '0.0.0.0', maxRequestBodySize: LIMITS.requestBytes, idleTimeout: 10, fetch: service.fetch });
  } catch {
    console.error('Hunt service could not start: invalid server configuration.');
    process.exitCode = 1;
  }
}
