> Historical investigation retained from the unresolved stage. The final ordinary-delivery result is recorded in `delivery-comparison.md` and `anonymous-route-matrix-closed.json` (10/10 pass).

# Ordinary-URL delivery remains unresolved

## Why this investigation was reopened

The user supplied a new Customs screenshot still showing the older large, narrow header. A current theme in the editor, correct preview geometry and a successful query-tagged request do not establish that an ordinary customer URL receives that theme.

The observations below preserve the distinction between request variants. They do not assume a particular caching layer and do not claim that a reload or query parameter is a customer-facing fix.

## Observed HTTP responses

| Request | Theme in rendered HTML / hydration | Custom CSS length | Shared header tokens | Relationship to initial audit |
| --- | --- | ---: | --- | --- |
| Bare `/about`, no cookies | id6 / version767 | 17,812 characters | Absent | Byte-identical initial About response |
| `/about?xt_header_audit=20261210-final`, no cookies; request no-cache headers | id29 / version977 | 61,019 characters | Present:1068px width,420px desktop height,300px mobile height, Shipping inset variable | Different response |
| Bare `/crosstalk-customs`, no cookies, ordinary headers | id6 / version783 | 17,812 characters | Absent | Byte-identical initial Customs response |
| Same bare `/crosstalk-customs`, no cookies; request no-cache headers | id6 / version783 | 17,812 characters | Absent | Identical to ordinary bare response, including ETag |
| Bare `/crosstalk-customs`, ordinary headers, after native duplicate-and-activate publication | id6 / version783 | 17,812 characters | Absent | Still identical to the earlier ordinary response |
| Bare `/crosstalk-customs`, ordinary headers, after native Article37 save | id32 / version977 | 61,019 characters | Present | New response with current shared CSS |

Every row returned HTTP200. The two Customs requests were individually authorised single reads, without query parameters or retries. No application mutation was performed by this investigator.

### Customs response metadata

The ordinary request returned `Date: Thu, 10 Dec 2026 05:13:16 GMT` (16:13:16 Sydney). Standard revalidation returned `Date: Thu, 10 Dec 2026 05:17:08 GMT` (16:17:08 Sydney). Both carried:

```text
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
ETag: W/"3896c-zCBs+SCSD5HwD/NH/2jPnd70Zbw"
Via: 2 fly.io, 2 fly.io
Vary: Accept-Encoding
Server: envoy
```

Neither response exposed Age, Last-Modified, CF-Cache-Status or X-Cache. Both bodies have231,788 bytes and SHA-256 `b8907dc3707a4e300e2713ca517ee7fd9ce5423c6f43245b18eacf7e3bd1d8bf`.

After the parent duplicated the byte-verified active theme and used the native Activate action on new theme `6b1a35e980b37cfc8dcec945`, a single further ordinary Customs GET returned the same bytes, themeid6/version783 and ETag. Its Date was05:19:11GMT (16:19:11 Sydney). The parent retained the previous theme and made no functional CSS/JS change in that publication action. This verification therefore records **no observed ordinary-URL delivery recovery** from the native activation.

After the parent backed up and saved native Article37 with only an added HTML revision comment, a single normal-header, cookie-free, query-free Customs GET changed to theme32/version977 and61,019 characters of compiled theme CSS. All shared1068px/420px/300px tokens were present. The body had395,725 bytes and SHA-256 `625834dab48fcc464d9b802234b5c9bc667622c17ec76522af3788e29d97635c`; Date05:22:25GMT (16:22:25 Sydney). Vary now included Next/RSC fields and ETag was absent. **Current theme delivery is therefore observed on this ordinary Customs request.** The literal comment was not in public HTML/Flight, so its public visibility remains unproved. This sequence does not establish the internal invalidation mechanism or other routes' current state.

The query-tagged About response exposed Next/RSC-specific Vary fields and a current theme, while these bare Customs responses did not. This is a useful diagnostic difference, not proof of which component owns the stale representation.

## What the evidence establishes

- The cookie-free ordinary Customs response does not contain the currently deployed shared header CSS.
- Standard `Cache-Control: no-cache` and `Pragma: no-cache` request headers, without changing the URL, did not recover the current theme on that request path.
- The query-tagged About success therefore cannot close the ordinary-URL delivery issue.
- The older17,812-character response also predates the116px/520px study rules. It is not enough to identify the exact theme revision visible in the user's screenshot; multiple outdated representations may exist.
- The corrected CSS and the earlier56 staged/28 browser-captured numerical results remain valid evidence of those measured surfaces. They do not override contradictory ordinary-delivery evidence.

## Primary documentation reviewed

Common Ground's current theme guide says that only one theme is active at a time; activating a theme publishes it, and My Eshop on the active tile opens the live shop. Its theme-edit guide distinguishes explicit preview URLs from the active shop. These guides do not document a separate cache-purge or route-revalidation action.

Sources:

- [Introduction to Themes](https://guide.common-ground.io/en/article/5431319328/introduction-to-themes), updated7December2026.
- [How to edit a Theme for my Eshop](https://guide.common-ground.io/en/article/3437778594/how-to-edit-a-theme-for-my-eshop), updated2November2026.
- [App Editor and CSS snippet codes](https://guide.common-ground.io/en/article/3079988330/app-editor-and-css-snippet-codes).
- [Official Admin API overview and schema download](https://docs.common-ground.io/admin-api/overview).

The downloaded official Admin GraphQL schema has no `invalidate`, `revalidate` or `purge` fields; its only `cache` occurrence concerns historical Discogs prices and its only `theme` occurrence is descriptive prose. No documented cache-clearing or theme-publication API was found. This does not establish what internal, undocumented platform facilities may exist; no speculative mutation should be presented as a supported repair.

The local project logs describe saving the active theme and checking public routes but provide no native CMS cache-publication procedure.

## Closure requirement

Keep AUD-UI-001 open for customer delivery until the ordinary, untagged route is shown to serve the current shared CSS and the user's affected path is checked. If a native article republish is used by the parent agent, retain its before/after source and observe the ordinary route afterward. Do not silently replace normal navigation with cache-busting URLs or describe preview correctness as a resolution of this issue.

Evidence files: `public-customs-bare-readback.json`, `public-customs-bare-revalidate.json`, `public-customs-after-activation.json`, `public-customs-after-article-save.json`, `published-source-readback.json`, `published-source-revalidate.json` and their saved HTML/CSS payloads. Official schema inspection is recorded in `official-schema-review.json`.
