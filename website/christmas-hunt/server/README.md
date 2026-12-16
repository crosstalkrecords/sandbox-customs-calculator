# Christmas hunt API

`hunt-api.ts` is a dependency-free Bun entrypoint and an importable TypeScript module. It only reads Common Ground voucher records. Revealing a code never reserves, consumes, disables or marks a prize as used. The first successful redemption is decided by Common Ground checkout.

Keep the deployed service to **one replica**. The cache and upstream budget are global within that process. Run it in the approved isolated service, with the agreed 0.25 vCPU / 0.25 GB limits. This source does not create resources, configure Railway or change any existing service.

## Private configuration

No real coupon codes, full prize mapping, preview credentials or staff instructions belong in this repository. Supply them through Railway environment variables. Do not put the preview token or any API key into an asset, theme field, URL query string or browser storage. The tester enters the preview token in the frontend; it remains in memory and is cleared when the hunt is turned off.

| Variable | Meaning |
| --- | --- |
| `HUNT_MODE` | `demo`, `preview` or `live`. Defaults to `demo`; must match the config envelope. |
| `PRIZE_CONFIG_JSON` | Private JSON envelope described below. Required, maximum 32 KiB. |
| `CG_API_KEY` | Existing Common Ground Admin API key, supplied through a literal Railway secret reference. Required for preview and enabled live mode. Never sent to the browser. |
| `HUNT_PREVIEW_TOKEN` | Preview only: 32–256 characters matching letters, digits, `_` or `-`. Use a freshly generated random token. |
| `HUNT_LIVE_ENABLED` | Only the exact value `1` enables live state/reveal. Unset or any other value leaves live endpoints disabled with HTTP 503. |
| `HUNT_ALLOWED_ORIGINS_JSON` | Optional JSON array of exact HTTPS origins. Defaults to `https://www.crosstalkrecords.com` and `https://admin.common-ground.io`. No wildcards, credentials, paths or custom ports. |
| `PORT` | Runtime-provided port; defaults to 3000. |

The config envelope is `{ "schema": 1, "mode": "preview", "campaign": "<frontend campaign>", "prizes": [...] }`. It permits 1–16 prizes. Each prize has the following fields:

| Field | Requirement |
| --- | --- |
| `id` | Unique placement ID used by the frontend, 2–64 lowercase letters/digits/hyphens starting with a letter. |
| `code` | Unique private voucher identifier. Never returned by the state endpoint. |
| `expectedAmount` | Exact actual native voucher denomination in AUD, to whole cents. |
| `displayAmount` | Required only in preview: intended launch prize amount, at least the test denomination. Rejected in live and demo config. |
| `interaction` | Exact expected frontend action tag. A mismatch cannot reveal a code. |
| `clue` | Optional `{ "index": 1, "word": "SAMPLE" }`, index 1–4, uppercase word/phrase. Each index is unique. Returned after the interaction even when the prize is redeemed. |
| `challenge` | Optional `{ "side": "B", "runout": true }`. The reveal request must supply this exact object when configured; other prizes accept only null or omitted challenge. |
| `terms` | Optional plain text, up to 800 characters. Safe default redemption terms are otherwise provided. Preview and demo notices are always prepended by the server. |
| `demoState` | Optional fixture state, accepted only in demo. Defaults to `available`. |

Preview requires disposable codes matching `^XTTEST[A-Z0-9]{6}$` and native denominations at most **AUD $1**. This supports the one-cent disposable test coupons and an AUD $1 fallback when required. The server validates the native denomination against `expectedAmount`; the browser receives `amount: displayAmount` and `testVoucherAmount: expectedAmount`. It must show both values and the test notice. Live rejects the test prefix and the display override. Demo accepts only synthetic `DEMO-…` or test-prefix codes and never contacts CG.

`fixtures/preview-config.example.json` contains invented test identifiers and an invented placement map. It is a schema example and unit-test input, not a deployed campaign or a set of created coupons. The actual preview and live maps are supplied privately and separately. Keep the mode and campaign envelope aligned with the frontend, and fill all action tags and optional clues/gates from the reviewed private deployment configuration.

## HTTP contract

All responses use schema version 1 and `Cache-Control: no-store, private`. API requests require an exact permitted `Origin`. Preview additionally requires `X-Hunt-Preview-Token` on both state and reveal requests. The service uses no cookies and never enables credentialed CORS. CORS preflight accepts only the endpoint's own method and known request headers.

### `GET /health`

Anonymous response: `{ "schema": 1, "status": "ok" }`. It does not check CG or expose mode, secrets, coupon IDs or config. Health remains available while live mode is intentionally disabled. `HEAD` is also supported.

### `GET /v1/state`

```json
{
  "schema": 1,
  "mode": "preview",
  "checkedAt": "2026-12-16T00:00:00.000Z",
  "prizes": [
    {
      "id": "fixture-peel",
      "state": "available",
      "redemptionVerified": true,
      "redemptionSource": "common-ground"
    }
  ]
}
```

The response contains only placement IDs and status metadata. It has no coupon codes, clue words, amounts, order references, user data, staff notes or upstream error details. `redemptionVerified` means **the reported state was verified**, including a verified zero-spending available state. It does not mean that every true value represents a redemption. Preview and live use `redemptionSource: "common-ground"`; demo uses `"demo"`. Unknown states have `redemptionVerified: false` and no source.

### `POST /v1/reveal`

Request: `{ "campaign": "<frontend campaign>", "prizeId": "fixture-peel", "interaction": "peel-sticker", "challenge": null }`. The body is strict JSON, at most 2 KiB. Unknown fields, unknown IDs, a different campaign, the wrong interaction or an incomplete configured challenge are rejected before reading CG.

Response: `{ schema, mode, prizeId, state, redemptionVerified, redemptionSource?, reason?, code?, clue?, amount, currency: "AUD", testVoucherAmount?, terms }`.

Only a verified `available` prize includes its one code. `clue`, when configured, remains available after redemption or deactivation so the rest of the hunt stays solvable. Preview always includes `testVoucherAmount` and explicit test terms. Live never includes a test amount override. A repeat reveal or a concurrent reveal of an available code returns that same code; it creates no reservation or claim record.

The frontend actions and the footer challenge are completion checks for the interaction. They are not authentication, proof of a human, or a per-person redemption limit. The preview token is the preview access control. CG enforces actual redemption rules at checkout.

### Errors

Errors are `{ "schema": 1, "error": "fixed_error_identifier" }`. They never echo request content, codes, API responses or secrets. Relevant statuses are 400 malformed request, 401 preview token required, 403 origin/header denied, 404 unknown path or prize, 405 wrong method, 408 slow body, 409 incomplete interaction, 413 oversized body, 415 non-JSON, 429 request rate limit and 503 disabled/unavailable service. URL query parameters are rejected, including attempts to pass a preview token there.

## Authoritative status rules

Every CG lookup uses the documented Admin GraphQL query at `https://api-admin.common-ground.io/graphql`, with exact `voucherId` variables, coupon type and `limit: 2`. A single bounded query batches the configured IDs through internal indexed aliases. Visitors cannot supply a query, coupon code, filter or upstream endpoint. No CG mutation exists in this service.

The record must be uniquely identified, a fixed-value coupon (`type: coupon`, `redeemType: value`), have `spendingLimit: 1`, match the configured denomination and contain a structurally valid spending history. Missing, ambiguous or malformed data becomes `unknown`.

| Evidence | State |
| --- | --- |
| At least one recorded spending, correct original denomination and limit 1 | `redeemed`, irrespective of the ambiguous boolean flag or later expiry |
| Zero spendings and `redeemed: true` | `disabled`, not a claim |
| Zero spendings and outside the valid date range | `disabled` |
| Zero spendings, explicit active state, valid date bounds and unchanged expected balance | `available` |
| Missing history, wrong amount/type/limit, missing record, duplicates or read failure | `unknown` |

For a spent voucher, the original denomination must be present and correct even when remaining value is zero. A legacy unused voucher with `originalValue: null` can be verified from the unchanged current balance. Nullable per-spending order/amount/date fields are accepted when the CG spending record exists; private order references are never returned. CG's `isInRange` Boolean is also nullable: when it is null, validated `startDate` and `expires` bounds determine date eligibility. A null date means an unbounded end of that interval; missing or malformed dates remain unknown. An explicit `isInRange: false` still disables the voucher. A known expiry is rechecked during the cached minute, so an expired code is withheld even before the next read.

Status is a snapshot, normally refreshed on demand at most once per 60 seconds. It may remain available briefly after another customer redeems it; checkout remains the final authority. A failed refresh returns unknown and withholds the code instead of serving stale availability. Local tests verify this service's reveal behavior, not undocumented CG checkout concurrency internals or a completed paid order.

## Resource and failure bounds

- One shared 60-second cache and one in-flight refresh for every caller.
- A hard global rolling budget of two CG HTTP requests per minute, including failed attempts; no automatic retries.
- CG calls time out within 4.5 seconds, including response reading, and have a 128 KiB response limit. Redirects are rejected.
- CG 429/503 `Retry-After` is honored, with a minimum cooldown of one cache minute. Cached failures remain unknown.
- All public HTTP traffic shares a 240-request rolling minute bound. HTTP 429 includes `Retry-After`.
- Request bodies are at most 2 KiB and must finish within 1.5 seconds. Prize/config sizes are bounded.
- Public responses are constructed from an explicit allowlist; raw CG records, error messages, order references and config are not serialized or logged.

Each actual CG refresh also emits one bounded `hunt_cg_check` JSON log for operations. Successful reads report state counts. Failed reads report only a fixed HTTP/network/timeout/GraphQL/schema category and, when relevant, an HTTP status or fixed GraphQL error category. Invalid voucher records report the public placement ID and a fixed failed-field name. These logs never include codes, keys, tokens, query variables, raw responses or raw upstream errors; cache hits emit no additional diagnostic. There is no diagnostic HTTP endpoint.

## Verification and deployment handoff

Run from this directory with Node 24 or later:

```sh
npm test
```

The tests use an injected fake CG transport only. They cover native spending/deactivation semantics, denomination/type/limit mismatches, no reservation under concurrent reveals, refresh after redemption, preservation of clues, preview isolation, strict origin/token checks, protocol and body limits, upstream failure/timeout, cache behavior and global budgets. They never create coupons, call checkout or spend a discount.

Run the reviewed single source with `bun run hunt-api.ts` in the isolated Railway service. The entrypoint reads the environment once and starts one process. Replacing config requires a service restart/redeployment; do not mix the preview map with the live map. Startup failure is sanitized and never prints supplied values.

After the owner deploys, verify anonymous health, denied missing/wrong preview tokens, allowed-origin authenticated state, all configured one-cent test denominations and one-code reveals. Then test the duplicate theme against the preview backend. Applying and removing a disposable code from a test checkout is separate from completing a paid order. Real campaign coupons remain untouched during preview checks. Enable live only after the owner accepts the actual browser behavior and the separate live config.

### Primary API references

- [Admin API overview and schema](https://docs.common-ground.io/admin-api/overview)
- [Exact voucher query](https://docs.common-ground.io/admin-api/reference/Vouchers/Queries/vouchers)
- [Voucher fields](https://docs.common-ground.io/admin-api/reference/Vouchers/Objects/Voucher)
- [Spending records](https://docs.common-ground.io/admin-api/reference/Vouchers/Objects/VoucherSpending)
- [Voucher deactivation](https://docs.common-ground.io/admin-api/reference/Vouchers/Mutations/voucherDeactivate)

These describe the query, supported fields and the distinction between usage history and deactivation. This backend uses only the read query.
