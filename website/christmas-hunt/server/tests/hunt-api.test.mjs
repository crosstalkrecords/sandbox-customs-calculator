import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { LIMITS, RollingBudget, classifyVoucher, createHuntService, loadConfiguration } from '../hunt-api.ts';

// These are synthetic examples. No test connects to CG or uses a real voucher.
const example = JSON.parse(readFileSync(new URL('../fixtures/preview-config.example.json', import.meta.url), 'utf8'));
const ORIGIN = 'https://www.crosstalkrecords.com';
const ADMIN = 'https://admin.common-ground.io';
const TEST_TOKEN = 'UNIT_TEST_ONLY_PREVIEW_TOKEN_NOT_A_REAL_SECRET';
const NOW = Date.parse('2026-12-16T00:00:00.000Z');

function rawConfig(mode = 'preview') {
  const raw = structuredClone(example);
  raw.mode = mode;
  if (mode !== 'preview') raw.prizes.forEach((prize, index) => {
    prize.expectedAmount = prize.displayAmount;
    delete prize.displayAmount;
    prize.code = mode === 'demo' ? `DEMO-FIXTURE-${index}` : `SYNTHETIC-NONEXISTENT-${index}`;
  });
  return raw;
}

function environment(raw = rawConfig(), overrides = {}) {
  return {
    HUNT_MODE: raw.mode,
    PRIZE_CONFIG_JSON: JSON.stringify(raw),
    HUNT_PREVIEW_TOKEN: TEST_TOKEN,
    CG_API_KEY: 'unit-test-key-never-sent-to-a-network',
    ...overrides,
  };
}

function voucher(prize, overrides = {}) {
  return {
    id: prize.code,
    type: 'coupon',
    redeemType: 'value',
    value: prize.expectedAmount,
    originalValue: prize.expectedAmount,
    spendingLimit: 1,
    redeemed: false,
    isInRange: true,
    startDate: null,
    expires: null,
    spendings: [],
    ...overrides,
  };
}

function connection(row) { return { pagination: { count: 1 }, vouchers: [row] }; }
function spending(overrides = {}) { return { orderRef: 'synthetic-private-order-reference', amount: 0.01, date: new Date(NOW).toISOString(), ...overrides }; }
function json(body, status = 200, headers = {}) { return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } }); }

function harness(options = {}) {
  const raw = options.raw ?? rawConfig(options.mode);
  const config = loadConfiguration(environment(raw, options.env));
  const calls = [];
  const diagnostics = [];
  let elapsed = 0;
  let wall = NOW;
  let rows = config.prizes.map(prize => voucher(prize));
  let responder = options.responder;
  function payload() { return { data: Object.fromEntries(rows.map((row, index) => [`p${index}`, connection(row)])) }; }
  const service = createHuntService(config, {
    now: () => wall,
    monotonicNow: () => elapsed,
    upstreamTimeoutMs: options.upstreamTimeoutMs,
    diagnosticLog: event => { diagnostics.push(structuredClone(event)); if (options.throwOnLog) throw new Error('test logger failure'); },
    fetch: async (url, init) => {
      assert.equal(url, 'https://api-admin.common-ground.io/graphql');
      calls.push({ url, init });
      return responder ? await responder(url, init, payload) : json(payload());
    },
  });
  function headers(extra = {}) { return { Origin: ORIGIN, ...(config.mode === 'preview' ? { 'X-Hunt-Preview-Token': TEST_TOKEN } : {}), ...extra }; }
  function get(path = '/v1/state', extra = {}) { return service.fetch(new Request(`https://hunt.example.test${path}`, { headers: headers(extra) })); }
  function reveal(id = config.prizes[0].id, changes = {}, extraHeaders = {}) {
    const prize = config.prizes.find(entry => entry.id === id) ?? config.prizes[0];
    return service.fetch(new Request('https://hunt.example.test/v1/reveal', {
      method: 'POST', headers: headers({ 'Content-Type': 'application/json', ...extraHeaders }),
      body: JSON.stringify({ campaign: config.campaign, prizeId: id, interaction: prize.interaction, challenge: prize.challenge ?? null, ...changes }),
    }));
  }
  return {
    config, calls, diagnostics, service, get, reveal, headers, payload,
    advance(ms) { elapsed += ms; wall += ms; },
    setRows(next) { rows = next; },
    setResponder(next) { responder = next; },
  };
}

test('preview configuration is separate, small-value and explicit; live rejects preview overrides', () => {
  const config = loadConfiguration(environment());
  assert.equal(config.mode, 'preview');
  assert.deepEqual(config.origins, [ORIGIN, ADMIN]);
  assert.ok(Object.isFrozen(config.prizes[0]));
  const mismatchedMode = rawConfig();
  assert.throws(() => loadConfiguration(environment(mismatchedMode, { HUNT_MODE: 'live' })), /configuration/);
  const highPreview = rawConfig(); highPreview.prizes[0].expectedAmount = 2;
  assert.throws(() => loadConfiguration(environment(highPreview)), /configuration/);
  const productionCodeInPreview = rawConfig(); productionCodeInPreview.prizes[0].code = 'SYNTHETIC-NONEXISTENT';
  assert.throws(() => loadConfiguration(environment(productionCodeInPreview)), /configuration/);
  const displayOverride = rawConfig('live'); displayOverride.prizes[0].displayAmount = 50;
  assert.throws(() => loadConfiguration(environment(displayOverride)), /preview-only/);
  const previewCodeInLive = rawConfig('live'); previewCodeInLive.prizes[0].code = example.prizes[0].code;
  assert.throws(() => loadConfiguration(environment(previewCodeInLive)), /purpose/);
  assert.throws(() => loadConfiguration(environment(rawConfig(), { HUNT_PREVIEW_TOKEN: 'weak' })), /HUNT_PREVIEW_TOKEN/);
  assert.throws(() => loadConfiguration(environment(rawConfig(), { HUNT_ALLOWED_ORIGINS_JSON: '["https://*.example.com"]' })), /origin/);
  assert.throws(() => loadConfiguration(environment(rawConfig(), { HUNT_ALLOWED_ORIGINS_JSON: '["http://www.crosstalkrecords.com"]' })), /origin/);
  assert.throws(() => loadConfiguration(environment(rawConfig(), { HUNT_ALLOWED_ORIGINS_JSON: '["https://example.com/path"]' })), /origin/);
});

test('configuration rejects duplicate IDs/codes, unknown fields and malformed monetary values', () => {
  for (const mutate of [
    raw => { raw.prizes[1].id = raw.prizes[0].id; },
    raw => { raw.prizes[1].code = raw.prizes[0].code; },
    raw => { raw.prizes[0].unexpected = true; },
    raw => { raw.prizes[0].expectedAmount = 0.001; },
    raw => { raw.prizes[0].displayAmount = 0; },
    raw => { raw.prizes[0].demoState = 'redeemed'; },
    raw => { raw.prizes = Array.from({ length: 17 }, () => raw.prizes[0]); },
    raw => { raw.prizes[0].clue.word = '<script>'; },
    raw => { raw.prizes[0].code = 'XTTESTSECRET\n'; },
  ]) {
    const raw = rawConfig(); mutate(raw);
    assert.throws(() => loadConfiguration(environment(raw)), /Invalid hunt configuration/);
  }
});

test('verified spending history distinguishes available, redeemed and manual deactivation', () => {
  const prize = loadConfiguration(environment()).prizes[0];
  const classify = overrides => classifyVoucher(prize, connection(voucher(prize, overrides)), NOW);
  assert.deepEqual(classify({}), { id: prize.id, state: 'available', redemptionVerified: true, redemptionSource: 'common-ground' });
  assert.equal(classify({ redeemed: true, spendings: [] }).state, 'disabled');
  assert.equal(classify({ redeemed: true, value: 0, spendings: [spending()] }).state, 'redeemed');
  assert.equal(classify({ redeemed: false, value: 0, spendings: [spending()] }).state, 'redeemed');
  assert.equal(classify({ redeemed: true, isInRange: false, value: 0, spendings: [spending()] }).state, 'redeemed');
  // Nullable fields are allowed by CG's VoucherSpending schema. The recorded
  // entry itself is usage; its private order metadata is not a public signal.
  assert.equal(classify({ value: 0, spendings: [spending({ orderRef: null, amount: null, date: null })] }).state, 'redeemed');
});

test('missing, ambiguous or inconsistent CG records stay unknown without a redeemable code', () => {
  const prize = loadConfiguration(environment()).prizes[0];
  const invalid = [
    { spendings: null }, { spendings: [{}] }, { spendings: [null] },
    { spendings: [spending({ amount: -1 })] }, { spendings: [spending({ date: 'yesterday' })] },
    { spendingLimit: null }, { spendingLimit: 2 }, { type: 'giftCard' }, { redeemType: 'percentage' },
    { id: 'SOME-OTHER-SYNTHETIC-CODE' }, { originalValue: 0.02 }, { value: 0 },
    { originalValue: null, value: 0, spendings: [spending()] },
    { redeemed: null }, { isInRange: undefined }, { isInRange: 'true' }, { expires: 'not-a-date' },
  ];
  for (const changes of invalid) {
    const result = classifyVoucher(prize, connection(voucher(prize, changes)), NOW);
    assert.equal(result.state, 'unknown', JSON.stringify(changes));
    assert.equal(result.redemptionVerified, false);
  }
  for (const bad of [null, {}, { pagination: { count: 0 }, vouchers: [] }, { pagination: { count: 2 }, vouchers: [voucher(prize)] }, { pagination: { count: 1 }, vouchers: [voucher(prize), voucher(prize)] }]) {
    assert.equal(classifyVoucher(prize, bad, NOW).state, 'unknown');
  }
  assert.equal(classifyVoucher(prize, connection(voucher(prize, { originalValue: null })), NOW).state, 'available');
});

test('out-of-range and expired coupons are disabled, never falsely marked redeemed', () => {
  const prize = loadConfiguration(environment()).prizes[0];
  for (const changes of [
    { isInRange: false },
    { expires: new Date(NOW - 1).toISOString() },
    { startDate: new Date(NOW + 60_000).toISOString() },
  ]) {
    const result = classifyVoucher(prize, connection(voucher(prize, changes)), NOW);
    assert.equal(result.state, 'disabled');
    assert.equal(result.redemptionVerified, true);
  }
});

test('nullable CG range flag uses validated date bounds without weakening eligibility checks', () => {
  const prize = loadConfiguration(environment()).prizes[0];
  const classify = changes => classifyVoucher(prize, connection(voucher(prize, { isInRange: null, ...changes })), NOW);
  // CG documents nullable isInRange and Date as milliseconds; the native test
  // vouchers supply an expiry but no computed range flag.
  assert.equal(classify({ startDate: null, expires: NOW + 60_000 }).state, 'available');
  assert.equal(classify({ startDate: null, expires: null }).state, 'available');
  assert.equal(classify({ startDate: NOW + 1, expires: NOW + 60_000 }).state, 'disabled');
  assert.equal(classify({ expires: NOW - 1 }).state, 'disabled');
  assert.equal(classify({ isInRange: false, expires: NOW + 60_000 }).state, 'disabled');
  assert.equal(classify({ expires: undefined }).state, 'unknown');
  assert.equal(classify({ startDate: 'malformed-date' }).state, 'unknown');
  assert.equal(classify({ spendingLimit: null }).state, 'unknown');
  assert.equal(classify({ spendings: null }).state, 'unknown');
  assert.equal(classify({ originalValue: 1 }).state, 'unknown');
  assert.equal(classify({ redeemed: true }).state, 'disabled');
  assert.equal(classify({ value: 0, redeemed: true, spendings: [spending()] }).state, 'redeemed');
});

test('state is sanitized, fixed-query only and includes no codes, clues or order references', async () => {
  const h = harness();
  const response = await h.get();
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.schema, 1);
  assert.equal(result.mode, 'preview');
  assert.equal(Date.parse(result.checkedAt), NOW);
  assert.equal(result.prizes.length, h.config.prizes.length);
  assert.deepEqual(Object.keys(result.prizes[0]).sort(), ['id', 'state', 'redemptionVerified', 'redemptionSource'].sort());
  const serialized = JSON.stringify(result);
  for (const prize of h.config.prizes) assert.ok(!serialized.includes(prize.code));
  for (const field of ['SAMPLE', 'orderRef', 'expectedAmount', 'value', 'CG_API_KEY']) assert.ok(!serialized.includes(field));
  assert.equal(h.calls.length, 1);
  const sent = JSON.parse(h.calls[0].init.body);
  assert.match(sent.query, /^query HuntVoucherState/);
  assert.ok(!/mutation|addVoucher|validateVoucher|voucherDeactivate|voucherCreate/i.test(sent.query));
  assert.match(sent.query, /voucherId: \$code0/);
  assert.match(sent.query, /limit: 2, page: 1/);
  assert.ok(!sent.query.includes(h.config.prizes[0].code));
  assert.deepEqual(Object.values(sent.variables), h.config.prizes.map(prize => prize.code));
  assert.equal(h.calls[0].init.redirect, 'error');
  assert.equal(response.headers.get('cache-control'), 'no-store, private');
  assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal(response.headers.get('access-control-allow-credentials'), null);
});

test('concurrent and repeated reveals share one CG read and never consume or reserve a prize', async () => {
  let release;
  const block = new Promise(resolve => { release = resolve; });
  const h = harness({ responder: async (_url, _init, payload) => { await block; return json(payload()); } });
  const waiting = Promise.all(Array.from({ length: 20 }, () => h.reveal()));
  await nextTurn();
  assert.equal(h.calls.length, 1);
  release();
  const responses = await waiting;
  const results = await Promise.all(responses.map(response => response.json()));
  assert.ok(results.every(result => result.state === 'available' && result.code === h.config.prizes[0].code));
  assert.ok(results.every(result => result.redemptionVerified && result.redemptionSource === 'common-ground'));
  const again = await (await h.reveal()).json();
  assert.equal(again.code, h.config.prizes[0].code);
  assert.equal(h.calls.length, 1);
  assert.equal((await (await h.get()).json()).prizes[0].state, 'available');
});

test('after a real CG spending record appears, the next refresh hides code but keeps clue', async () => {
  const h = harness();
  assert.equal((await (await h.reveal()).json()).state, 'available');
  h.setRows(h.config.prizes.map((prize, index) => voucher(prize, index === 0 ? { value: 0, redeemed: true, spendings: [spending()] } : {})));
  h.advance(59_999);
  assert.equal((await (await h.reveal()).json()).state, 'available');
  assert.equal(h.calls.length, 1);
  h.advance(1);
  const redeemed = await (await h.reveal()).json();
  assert.equal(h.calls.length, 2);
  assert.equal(redeemed.state, 'redeemed');
  assert.equal(redeemed.redemptionVerified, true);
  assert.equal('code' in redeemed, false);
  assert.deepEqual(redeemed.clue, h.config.prizes[0].clue);
  assert.ok(!JSON.stringify(redeemed).includes('synthetic-private-order-reference'));
});

test('known expiry is applied during a cached minute before code can be revealed', async () => {
  const h = harness();
  h.setRows(h.config.prizes.map(prize => voucher(prize, { expires: new Date(NOW + 10_000).toISOString() })));
  assert.equal((await (await h.reveal()).json()).state, 'available');
  h.advance(10_001);
  const expired = await (await h.reveal()).json();
  assert.equal(expired.state, 'disabled');
  assert.equal('code' in expired, false);
  assert.equal(h.calls.length, 1);
  assert.equal((await (await h.get()).json()).prizes[0].state, 'disabled');
});

test('preview reply carries exactly one code with distinct test and launch amounts', async () => {
  const h = harness();
  const result = await (await h.reveal()).json();
  assert.equal(result.amount, 5);
  assert.equal(result.testVoucherAmount, 0.01);
  assert.equal(result.currency, 'AUD');
  assert.match(result.terms, /TEST ONLY.*\$0\.01 AUD.*\$5\.00 AUD/);
  assert.equal(result.code, h.config.prizes[0].code);
  assert.equal(Object.keys(result).filter(key => key === 'code').length, 1);
  for (const prize of h.config.prizes.slice(1)) assert.ok(!JSON.stringify(result).includes(prize.code));
});

test('live is disabled by default and requires explicit activation; its reply has no test override', async () => {
  const off = harness({ mode: 'live' });
  assert.equal((await off.get()).status, 503);
  assert.equal((await off.reveal()).status, 503);
  assert.equal(off.calls.length, 0);
  assert.deepEqual(await (await off.get('/health')).json(), { schema: 1, status: 'ok' });
  const on = harness({ mode: 'live', env: { HUNT_LIVE_ENABLED: '1' } });
  const result = await (await on.reveal()).json();
  assert.equal(result.mode, 'live');
  assert.equal(result.amount, on.config.prizes[0].expectedAmount);
  assert.equal('testVoucherAmount' in result, false);
  assert.equal(result.redemptionSource, 'common-ground');
  assert.ok(!result.terms.includes('TEST ONLY'));
});

test('demo uses synthetic fixture provenance and never sends any CG request', async () => {
  const raw = rawConfig('demo');
  raw.prizes[1].demoState = 'redeemed';
  const h = harness({ raw, env: { CG_API_KEY: undefined, HUNT_PREVIEW_TOKEN: undefined } });
  const result = await (await h.reveal()).json();
  assert.equal(result.redemptionSource, 'demo');
  assert.match(result.code, /^DEMO-/);
  assert.match(result.terms, /DEMO ONLY/);
  const spent = await (await h.reveal(h.config.prizes[1].id)).json();
  assert.equal(spent.state, 'redeemed');
  assert.equal('code' in spent, false);
  assert.equal(h.calls.length, 0);
});

test('strict browser origins and preview token protect both status and reveal before CG access', async () => {
  const h = harness();
  for (const origin of ['https://evil.example', 'null', 'https://www.crosstalkrecords.com.evil.example']) {
    const response = await h.get('/v1/state', { Origin: origin });
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  }
  const missingOrigin = await h.service.fetch(new Request('https://hunt.example.test/v1/state', { headers: { 'X-Hunt-Preview-Token': TEST_TOKEN } }));
  assert.equal(missingOrigin.status, 403);
  for (const token of ['', 'wrong-preview-token']) {
    assert.equal((await h.get('/v1/state', { 'X-Hunt-Preview-Token': token })).status, 401);
    assert.equal((await h.reveal(undefined, {}, { 'X-Hunt-Preview-Token': token })).status, 401);
  }
  assert.equal(h.calls.length, 0);
  assert.equal((await h.get('/v1/state?token=do-not-accept-query-tokens')).status, 400);
  assert.equal((await h.get('/v1/state', { Origin: ADMIN })).status, 200);
});

test('CORS preflight permits only the endpoint method and known request headers', async () => {
  const h = harness();
  const preflight = (origin, method, requested) => h.service.fetch(new Request('https://hunt.example.test/v1/reveal', {
    method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': method, 'Access-Control-Request-Headers': requested },
  }));
  const response = await preflight(ORIGIN, 'POST', 'content-type, x-hunt-preview-token');
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal(response.headers.get('access-control-allow-methods'), 'POST');
  assert.equal(response.headers.get('access-control-allow-credentials'), null);
  assert.equal((await preflight(ORIGIN, 'DELETE', 'content-type')).status, 405);
  assert.equal((await preflight(ORIGIN, 'POST', 'authorization')).status, 403);
  assert.equal((await preflight('https://evil.example', 'POST', 'content-type')).status, 403);
  assert.equal(h.calls.length, 0);
});

test('request validation enforces campaign, allowed IDs, interactions and footer challenge', async () => {
  const h = harness();
  const first = h.config.prizes[0];
  assert.equal((await h.reveal('not-a-configured-prize')).status, 404);
  assert.equal((await h.reveal(first.id, { campaign: 'another-campaign' })).status, 400);
  assert.equal((await h.reveal(first.id, { code: first.code })).status, 400);
  assert.equal((await h.reveal(first.id, { interaction: 'made-up-interaction' })).status, 409);
  assert.equal((await h.reveal(first.id, { challenge: { side: 'B', runout: true } })).status, 409);
  const record = h.config.prizes[1];
  for (const challenge of [null, {}, { side: 'A', runout: true }, { side: 'B', runout: false }, { side: 'B', runout: true, skip: true }]) {
    assert.equal((await h.reveal(record.id, { challenge })).status, 409);
  }
  assert.equal(h.calls.length, 0);
  assert.equal((await h.reveal(record.id)).status, 200);
});

test('malformed, oversized and non-JSON requests fail without an upstream request', async () => {
  const h = harness();
  const send = (body, headers = {}) => h.service.fetch(new Request('https://hunt.example.test/v1/reveal', { method: 'POST', headers: h.headers({ 'Content-Type': 'application/json', ...headers }), body }));
  assert.equal((await send('{')).status, 400);
  assert.equal((await send('null')).status, 400);
  assert.equal((await send('[]')).status, 400);
  assert.equal((await send('{}', { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await send('{}', { 'Content-Encoding': 'gzip' })).status, 415);
  assert.equal((await send('{}', { 'Content-Length': String(LIMITS.requestBytes + 1) })).status, 413);
  assert.equal((await send(' '.repeat(LIMITS.requestBytes + 1))).status, 413);
  assert.equal((await h.get('/v1/reveal')).status, 405);
  assert.equal((await h.get('/graphql')).status, 404);
  assert.equal(h.calls.length, 0);
});

test('upstream outages and GraphQL errors replace expired availability with unknown', async () => {
  for (const responder of [
    () => json({ secret: 'never-return-upstream-details' }, 500),
    () => json({ data: {}, errors: [{ message: 'private-upstream-message' }] }),
    () => new Response('<html>private error page</html>', { headers: { 'Content-Type': 'text/html' } }),
    () => json({ data: {} }, 200, { 'Content-Length': String(LIMITS.upstreamBytes + 1) }),
    () => new Response('not-json', { headers: { 'Content-Type': 'application/json' } }),
  ]) {
    const h = harness();
    assert.equal((await (await h.reveal()).json()).state, 'available');
    h.advance(60_000);
    h.setResponder(responder);
    const result = await (await h.reveal()).json();
    assert.equal(result.state, 'unknown');
    assert.equal(result.redemptionVerified, false);
    assert.equal('code' in result, false);
    assert.ok(!JSON.stringify(result).includes('private'));
    assert.ok(!JSON.stringify(result).includes('never-return'));
    assert.equal(h.calls.length, 2);
  }
});

test('short timeout bounds a transport that ignores abort and fails closed for the cache minute', async () => {
  const h = harness({ responder: () => new Promise(() => {}), upstreamTimeoutMs: 20 });
  const started = performance.now();
  const result = await (await h.reveal()).json();
  assert.equal(result.state, 'unknown');
  assert.equal('code' in result, false);
  assert.ok(performance.now() - started < 1_000);
  assert.equal(h.calls[0].init.signal.aborted, true);
  assert.equal((await (await h.reveal()).json()).state, 'unknown');
  assert.equal(h.calls.length, 1);
});

test('CG 429 Retry-After is honored across cache refreshes without eager retry', async () => {
  const h = harness({ responder: () => json({ errors: [{ message: 'rate limit' }] }, 429, { 'Retry-After': '120' }) });
  assert.equal((await (await h.get()).json()).prizes[0].state, 'unknown');
  h.advance(60_000);
  assert.equal((await (await h.get()).json()).prizes[0].state, 'unknown');
  assert.equal(h.calls.length, 1);
  h.advance(60_000);
  h.setResponder(undefined);
  assert.equal((await (await h.get()).json()).prizes[0].state, 'available');
  assert.equal(h.calls.length, 2);
});

test('global rolling CG budget never admits a third request inside any minute', () => {
  let elapsed = 0;
  const budget = new RollingBudget(2, 60_000, () => elapsed);
  assert.equal(budget.take(), true);
  elapsed = 10_000;
  assert.equal(budget.take(), true);
  assert.equal(budget.take(), false);
  elapsed = 59_999;
  assert.equal(budget.take(), false);
  elapsed = 60_000;
  assert.equal(budget.take(), true);
  assert.equal(budget.take(), false);
  elapsed = 70_000;
  assert.equal(budget.take(), true);
  assert.equal(budget.take(), false);
});

test('all public requests share a bounded rate window and recover after a minute', async () => {
  const h = harness();
  for (let index = 0; index < LIMITS.publicRequestsPerMinute; index++) assert.equal((await h.get('/health')).status, 200);
  const limited = await h.get();
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal(h.calls.length, 0);
  h.advance(60_000);
  assert.equal((await h.get()).status, 200);
  assert.equal(h.calls.length, 1);
});

test('health is anonymous, tiny and independent of keys, coupon data or preview auth', async () => {
  const h = harness();
  const response = await h.service.fetch(new Request('https://hunt.example.test/health'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { schema: 1, status: 'ok' });
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.equal(h.calls.length, 0);
});

test('refresh diagnostics reveal fixed categories and public IDs, never voucher data or credentials', async () => {
  const h = harness();
  h.setRows(h.config.prizes.map((prize, index) => voucher(prize, index === 0 ? { spendingLimit: null } : {})));
  const result = await (await h.get()).json();
  assert.equal(result.prizes[0].state, 'unknown');
  assert.deepEqual(h.diagnostics, [{ event: 'hunt_cg_check', outcome: 'validation_error', httpStatus: 200, states: { available: 2, redeemed: 0, unknown: 1, disabled: 0 }, failures: [{ id: h.config.prizes[0].id, field: 'spending_limit' }] }]);
  const serialized = JSON.stringify(h.diagnostics);
  for (const prize of h.config.prizes) assert.ok(!serialized.includes(prize.code));
  for (const secret of [TEST_TOKEN, 'unit-test-key-never-sent-to-a-network', 'synthetic-private-order-reference', 'SAMPLE']) assert.ok(!serialized.includes(secret));
  await h.get();
  assert.equal(h.diagnostics.length, 1, 'cached reads do not create repeated diagnostics');
});

test('upstream diagnostics distinguish HTTP, GraphQL and transport failures without raw error text', async () => {
  for (const sample of [
    { responder: () => json({ private: 'sensitive-fixture-marker' }, 401), expected: { category: 'http', httpStatus: 401 } },
    { responder: () => json({ errors: [{ message: 'Forbidden: sensitive-fixture-marker', extensions: { code: 'FORBIDDEN' } }] }), expected: { category: 'graphql', httpStatus: 200, errorCount: 1, errorCategories: ['authentication_or_permission'] } },
    { responder: () => json({ errors: [{ message: 'Cannot query field sensitive-fixture-marker' }] }), expected: { category: 'graphql', httpStatus: 200, errorCount: 1, errorCategories: ['schema_validation'] } },
    { responder: () => { throw new Error('sensitive-fixture-marker'); }, expected: { category: 'network' } },
    { responder: () => json({ unexpected: 'sensitive-fixture-marker' }), expected: { category: 'response_schema', httpStatus: 200 } },
  ]) {
    const h = harness({ responder: sample.responder });
    assert.equal((await (await h.get()).json()).prizes[0].state, 'unknown');
    assert.deepEqual(h.diagnostics, [{ event: 'hunt_cg_check', outcome: 'upstream_error', ...sample.expected }]);
    assert.ok(!JSON.stringify(h.diagnostics).includes('sensitive-fixture-marker'));
  }
});

test('a logging failure cannot change public availability or reveal behavior', async () => {
  const h = harness({ throwOnLog: true });
  const result = await (await h.reveal()).json();
  assert.equal(result.state, 'available');
  assert.equal(result.code, h.config.prizes[0].code);
  assert.equal(h.diagnostics.length, 1);
});
