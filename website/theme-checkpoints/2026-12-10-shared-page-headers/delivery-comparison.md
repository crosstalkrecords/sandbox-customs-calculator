# Ordinary URL delivery verification

**Current result: PASS for all ten canonical image-header routes.** Each latest observed ordinary response carries public theme **32/version 977**, every required shared-header fingerprint, and identical compiled theme CSS.

The compiled CSS is **61,019 characters**, SHA-256 `840eb880effbe7086dcd35aa3e141287b5365bafa50f5960ddcc731c6bf43e3a`.

This combined result uses the nine article-route passes from the full matrix and the later Shipping pass after native Article 17 publication. Original response dates are retained. It is not a simultaneous ten-route recapture, a physical-phone test, or a claim about the internal cache mechanism.

## Passing ordinary responses

| Route | Response time, Sydney, 10 Dec 2026 | Theme | Shared CSS |
| --- | --- | --- | --- |
| `/about` | 16:34:13 | 32 / 977 | Exact shared hash |
| `/shipping` | 16:41:46 | 32 / 977 | Exact shared hash |
| `/audio-technica-turntables` | 16:34:23 | 32 / 977 | Exact shared hash |
| `/newsealed-vinyl` | 16:34:28 | 32 / 977 | Exact shared hash |
| `/used-vinyl` | 16:34:33 | 32 / 977 | Exact shared hash |
| `/essential-vinyl` | 16:34:38 | 32 / 977 | Exact shared hash |
| `/shop-all` | 16:34:43 | 32 / 977 | Exact shared hash |
| `/merch` | 16:34:50 | 32 / 977 | Exact shared hash |
| `/japanese-pressings` | 16:34:54 | 32 / 977 | Exact shared hash |
| `/crosstalk-customs` | 16:34:59 | 32 / 977 | Exact shared hash |

Every request was an ordinary canonical URL with no cookies, login, preview or query parameters. Each authorised batch used one request per route, without retries; all responses were HTTP 200, with no rate/access blocks. The combined result itself makes no requests.

Combined evidence: `anonymous-route-matrix-closed.json`. Shipping detail: `public-shipping-after-article-save.json`. The preceding nine passing rows are retained verbatim in `anonymous-route-matrix-final.json`, with source references added only to the combined copy.

## Contradictions and publication actions retained

| Observed stage | Result | Evidence |
| --- | --- | --- |
| Initial bare About and Customs reads | Historical theme 6; shared rules absent | `published-source-readback.json`, `public-customs-bare-readback.json` |
| Tagged About request with no-cache headers | Current theme on that variant only; did not close bare-URL delivery | `published-source-revalidate.json` |
| Bare Customs with no-cache headers and after native theme activation | Unchanged historical body | `public-customs-bare-revalidate.json`, `public-customs-after-activation.json` |
| Bare Customs after native Article 37 save | Current theme 32/version 977 observed | `public-customs-after-article-save.json` |
| Other nine routes after the Customs action | 0/9 current, all HTTP 200 | `anonymous-route-matrix.json` |
| Full matrix after native article publication and unchanged Shipping policy save | 9/10 current; Shipping historical | `anonymous-route-matrix-final.json` |
| Shipping after grammar-only policy revision | Historical body still returned; gate stayed open | `public-shipping-after-policy-edit.json` |
| Shipping after native Article 17 comment-only save | Current theme and exact common CSS hash; revised policy phrase also present | `public-shipping-after-article-save.json` |

The native article changes appended only an invisible HTML revision comment, with backups and exact saved-editor readback. The Shipping policy grammar changed only “No code needed.” to “No code is needed.”, without changing the policy meaning or any shipping-rate controls. The active theme had been duplicated and activated through the native interface with byte-identical CSS/JS to the verified candidate; the prior theme was retained.

The passing observations followed those publication actions. Their sequence does not identify a particular cache layer, invalidation mechanism or universal propagation guarantee. The earlier source contradictions are preserved rather than discarded.

## Relationship to layout evidence

The source-delivery gate is now satisfied. It complements the previously passing 56 staged and 28 published-surface DOM captures; those retain their precise viewport and preview/public-surface labels. Neither this source check nor those layout captures certify the complete checkout flow, whole-site performance, or every physical device.

No further requests were made after the passing Shipping response. Detailed metadata and historical request comparisons remain in `delivery-comparison.json`.
