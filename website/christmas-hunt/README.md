# Crosstalk Christmas hunt — inactive duplicate candidate

This directory contains an isolated 16-prize hunt for testing in a full duplicate Common Ground theme. It totals **A$123** at the intended launch values. This source checkpoint is **not a production activation record**. Native duplicate rendering, real preview-coupon use and the storefront regression gates remain separate work.

The source baseline is website branch `review/webstore-arrivals-20261213` at `0231f306916793f21093cdb316fd732804bc6c9e`. Hunt work is scoped to `website/christmas-hunt/`; the catalogue, Japanese browser, shared headers, checkout and previously unpublished cover/Eliza candidates are unchanged by this implementation.

## Files and integration

`christmas-prize-hunt-v0.1.0-draft.js` is the single browser module. It has its own Shadow DOM styling and a singleton controller, `window.__xtChristmasHunt`. It is OFF by default. OFF creates no nodes, observers, timers or requests. Turning it OFF removes owned nodes and listeners, aborts requests, cancels animations, clears the preview key and restores no native styles because it never changes native styles.

`duplicate-theme-loader.template.js` is the append-only integration template. Complete its public endpoint, mount map, immutable module URL and SRI, then enable it **only in the reviewed inactive duplicate**. The template starts OFF. Do not edit global theme head settings. Do not replace or reformat the existing native JavaScript. Do not change the native CSS. Before/after native bytes and the exact appended loader belong in the private release checkpoint, not this public source tree.

`preview-mounts.json` contains the proposed unique selectors derived from the observed public DOM. Generic intro selectors are exact-route gated. The homepage uses `section.xt-essentials`; there is no `#xt-essentials` element. Gift Cards appends to `.preview` outside the printable `.art` and existing button. Customs additions are outside accordion labels and the calculator iframe. The Shipping selector uses `:last-of-type` so the hunt's own following span does not invalidate the target.

The map is a **candidate for duplicate-theme verification**, not proof that the current theme has rendered it correctly. Existing header boxes should retain their geometry because no widget is inserted into a hero/title wrapper. Content below an insertion can move by the size of that widget; test mobile wrapping, purchase-link spacing and scrolling in the duplicate.

### Mount contract

Each ID accepts either an explicit `<span data-xt-hunt-slot="ID"></span>` or a configuration entry:

```js
mounts: {
  'gift-home': {
    selector: '#article.homepage .xt-essentials-head',
    position: 'after'
  }
}
```

`position` is `append`, `before` or `after`; string selectors imply `append`. The selector must match exactly one element. Missing, ambiguous, invalid or interactive nesting targets fail quietly. The module never guesses a placement. It inserts/removes only its owned Shadow hosts. A `routes` map can override an ID's exact pathname when the actual site route is verified.

## Prize and interaction contract

No real coupon string or private coupon map belongs in this public repository. The first four main prizes receive numbered clue text only through a reveal response. The Customs stamp has no numbered clue.

| ID | Route | Launch amount | Interaction |
|---|---|---:|---|
| main-used | /used-vinyl | A$5 | peel-sticker |
| main-home | / | A$10 | pull-record |
| main-about | /about | A$10 | open-heart |
| main-turntables | /audio-technica-turntables | A$25 | turn-adapter |
| main-customs | /crosstalk-customs | A$3 | inspect-test-pressing |
| footer-runout | Approved hunt routes | A$50 | read-b-side-runout |
| gift-home | / | A$2 | open-gift |
| gift-new | /newsealed-vinyl | A$2 | open-gift |
| gift-used | /used-vinyl | A$2 | open-gift |
| gift-japanese | /collection/22/japanese-pressings | A$2 | open-gift |
| gift-christmas | /essential-vinyl | A$2 | open-gift |
| gift-customs | /crosstalk-customs | A$2 | open-gift |
| gift-vouchers | /gift-cards | A$2 | open-gift |
| gift-merch | /merch | A$2 | open-gift |
| gift-shipping | /shipping | A$2 | open-gift |
| gift-contact | /contact-us | A$2 | open-gift |

Opening a main object precedes its distinct second interaction. The footer begins on side A, must be flipped to B, then requires the runout interaction. Only that action sends `{side:'B', runout:true}`. All other challenges are null. These are play interactions, not a cryptographic barrier against someone who inspects client requests. Revealing and copying never reserve, spend or mark a prize as claimed.

## Adapter and preview authentication

The HTTP adapter calls `GET /v1/state` and `POST /v1/reveal` on a configured HTTPS origin. Reveal sends `{campaign:'crosstalk-christmas-2026', prizeId, interaction, challenge}`. It uses no cookies, redirects or referrer, requests no caching, bounds a response to 64 KiB and aborts after eight seconds. Requests are cancelled on route changes, modal close or OFF; late results cannot repaint a different visit. A state refresh runs on focus, visibility return and every thirty seconds while visible; a successful refresh has a fifteen-second minimum interval except explicit refreshes.

In **preview** mode the dialog asks for a preview key. It is held only in memory and sent as `X-Hunt-Preview-Token` on state and reveal requests. It never goes into a URL, source, native loader, cookie, localStorage or sessionStorage. OFF clears it. An incorrect key can be changed from the error screen. The server must require the key independently of the client UI and restrict its allowed origins.

All preview objects and dialogs visibly say TEST. Preview uses separate disposable Common Ground coupons. `amount` is the intended launch display amount; `testVoucherAmount` is the actual small deduction and must be displayed explicitly, for example “Test code deducts A$0.01; launch prize A$10.” Preview requires configured terms. Live mode rejects `testVoucherAmount` and must use real configured denomination and terms.

An injected adapter can be supplied for local tests:

```js
getState({signal}) // -> {schema:1, mode, checkedAt, prizes:[record, ...]}
reveal({prizeId, interaction, challenge, signal})
// -> {schema:1, mode, prizeId, state, redemptionVerified,
//     redemptionSource, amount, currency:'AUD', code?, clue?, terms?,
//     testVoucherAmount?}
```

States are `available`, `redeemed`, `unknown`, `disabled` and `expired`. For preview/live, an available or redeemed state requires `redemptionVerified:true` and `redemptionSource:'common-ground'`, meaning the reported state was checked against Common Ground spendings. Fixture demo mode uses `redemptionSource:'demo'`. Unverified availability/redemption becomes unknown. Only a verified redemption shows Claimed; preview/demo append “test”. Once a single-use voucher has a verified redemption, a slower response cannot revert it to available during the session. An open result loses its Copy/code controls when a later authoritative poll marks it redeemed, expired or disabled. Previously returned clue and terms remain.

Codes are accepted only for an available response, rendered with textContent and never saved to browser storage. Four clue indices are checked against their main prize; clue words and coupon terms come from the server. A redeemed main prize can still return its clue. The server directory owns the actual Common Ground lookup, private configuration, authentication and redemption checks.

## Validation and release gates

Run `npm ci --ignore-scripts --no-audit --no-fund` and `npm test` in `validation/`. The pinned jsdom dependency is local to that folder; node_modules is ignored. The tests cover routes, idempotency, safe placements, late responses, OFF teardown, state provenance, reveal/claim distinction, animation cancellation, focus, retry, preview denominations, memory-only authentication and HTTP bounds. `validation/local-demo.html` is an optional synthetic fixture with fake codes and simulated statuses. It is not a storefront or redemption pass.

Before treating the duplicate as ready, verify these concrete gates:

1. Read back the exact duplicate CSS/JS. CSS must equal the fresh baseline; JavaScript must equal baseline plus the reviewed loader. Keep production active and unchanged.
2. Exercise every placement at desktop and mobile viewport sizes. Confirm one widget per ID, no header geometry change, no overlap with purchase/filter/FAQ controls, print-hidden Gift Cards additions, readable dialogs and keyboard exit/focus return. Distinguish browser mobile emulation from a physical device.
3. Test direct entry and same-tab journeys, including Japanese → Gift Cards → Customs, Back/Forward, repeated returns, asynchronous grids, Grid/List, filters, Load more, product return, mobile drawer exits, cart and checkout. Follow the parent `AGENTS.md`; no stale Japanese grid or scroll lock may be attributed to a correct URL alone.
4. Check all sixteen reveal paths against disposable native preview coupons. Confirm actual configured terms and amount; perform an authorized disposable redemption and verify a later spending-backed state removes the code and shows Claimed. Opening/copying alone must not do so. Test unavailable backend, invalid key, close during request and OFF.
5. If publication is later authorized, record a separate live-mode configuration, production coupon audit, immutable asset/SRI verification, exact source and native rollback. Re-run ordinary canonical delivery checks required by the parent audit. This candidate does not authorize or prove that publication.

Rollback in the duplicate is removal of the appended loader and restoration of the exact saved native JavaScript, or setting the hunt OFF for runtime teardown. Do not rewrite unrelated theme content.

## Duplicate preview verification — 16 December 2026

The module is installed only in an inactive full duplicate of the existing theme. The original theme JavaScript prefix and the full CSS were preserved; Common Ground reformatted only the appended loader. The public module remains pinned to immutable commit `609ec1d5420ca2efb5e43830d54730ed8ca31de3` with its reviewed SRI.

- Frontend: 21 passing tests at the original reviewed module hash.
- Server: 26 passing tests, including the documented nullable `isInRange` field and sanitized operational logging.
- Deployed preview: all 16 actual disposable coupons passed authenticated state and reveal checks, with the intended display amounts and actual AUD 0.01 deductions.
- Browser: all 12 participating routes and all 16 placements checked at desktop size and the Common Ground 375 × 667 preview. Native filters, Grid/List, voucher artwork flipping and FAQ controls remain usable.
- Checkout: a disposable one-cent code changed a native AUD 65.00 collection total to AUD 64.99. It remained unspent before payment, was removed, and the total returned to AUD 65.00. No order or payment was submitted.

Authenticated browser reveal/copy/footer interactions await the tester’s secure preview-key entry. A completed paid-order redemption and subsequent Claimed transition have not been represented as tested. The hunt remains unpublished. Private access instructions, exact launch-code map and detailed native evidence are stored outside this public repository.
