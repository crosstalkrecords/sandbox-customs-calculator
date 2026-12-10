# Shared image-header repair — 10 December 2026

Audit item: **AUD-UI-001 — CLOSED for the documented shared image-header scope** after numerical layout checks and ordinary anonymous delivery checks both passed. Native active theme: `6b1a35e980b37cfc8dcec945` (a byte-identical release copy of `6b1686abd5e26ce58b8477fe`), public theme32/version977. Earlier failures and the owner's contradictory screenshot remain part of this record.

## Why this change was necessary

Earlier repairs checked selected browse frames and mobile insets. They did not compare every image-header page. About, Customs and Shipping retained an older maximum 520px frame and 116px title, while other pages used 420px frames and several different title sizes. Separate wrapper padding, negative margins and breakout transforms also changed their widths and top gaps. The Grid/List width repair was valid but narrower than a site-wide consistency fix.

## Result

One shared CSS system now owns the ten image-header routes: About, Customs, Shipping, Turntables, New & Sealed Vinyl, Used Vinyl, Christmas Picks, Shop All, Merch and the editorial Japanese Pressings page. It controls the container, image frame, title scale, inset, radius and space below the ticker. A CSS reservation preserves the ticker's 38px space before its existing script mounts it.

The replacement removes obsolete header-only geometry rules. The active readback matches `after.css` exactly. JavaScript is byte-identical. CSS is 82,361 bytes, 236 bytes smaller than the previous active version; there are no new customer requests, scripts or font definitions for this change. This is not a real-device speed benchmark or a zero-CLS claim.

## Verification

The staged numerical gate passes 56 captures: all ten routes plus Grid/List on four browse pages, at four matched viewport sizes. The records contain measured document widths as well as browser viewport widths, including scrollbar gutters.

| Viewport | Document width | Shared hero | Gap after ticker | Title inset |
| --- | ---: | --- | ---: | ---: |
| 1363 × 936 | 1348px | 1068 × 420px | 24px | 62px |
| 905 × 824 | 890px | 858 × 420px | 24px | 40.9375px |
| 640 × 824 | 625px | 593 × 300px | 24px | 24px |
| 375 × 667 | 360px | 328 × 300px | 24px | 24px |

All groups also match title font, weight, line height, letter spacing and 18px corner radii. The check rejects document overflow, title overflow, scrolled captures and Grid/List changes to the header. The independent review caught and resolved a Shipping text-inset specificity conflict before publication. Early/loaded image captures retain identical frame geometry.

Post-publication validation passes 28 captures: 14 ordinary public desktop URL states and 14 published active-theme phone-preview states. All ten routes and both views on the four browse routes are covered. All 26 image-element captures are loaded; Shipping uses a CSS background and its phone photograph/title were visually inspected. Compact and medium widths remain staged coverage. No physical-phone test is implied.

Thirteen additional ordinary-public desktop captures preserve the same geometry through Christmas search, sort and genre filtering; New/Used direct List entry, Grid restoration and genre filtering; and Shop All filtered Grid/List plus browser Back/Forward. These retain normal browse scroll and compare document-relative hero position separately from the zero-scroll matrix. The stock-refresh control was not offered during the settled Shop All observation, so that conditional state is a documented exception, not a passed test.

### Customer-visible delivery correction

The initial geometry matrix did not establish ordinary customer delivery. A query-tagged anonymous About request returned the new CSS, but the user's new Customs screenshot still showed the old narrower/taller frame. Ordinary query-free source checks then confirmed different older theme versions on different pages. The audit was kept open; the query-tagged success was not treated as a substitute for normal URL delivery.

The active theme was duplicated using the native platform, its CSS and JavaScript read back byte-exact, and the copy activated. That action alone did not change the observed old Customs response. Native article37 was then saved with only an invisible HTML publication comment; its next ordinary anonymous response returned current theme32/version977 and the shared CSS. No particular internal cache mechanism is claimed.

The other eight image-header articles were republished using the same native Save and exact-readback process. Nine of ten ordinary routes then returned the current theme; Shipping still returned older theme29/version975. Submitting the existing Shipping policy unchanged did not resolve it. A minimal equivalent wording revision, “No code needed.” to “No code is needed.”, was then saved and read back exactly in the native policy editor, but the ordinary Shipping response remained old.

The native legacy Shipping Article17 was subsequently verified to target `/shipping` through its Preview link. Saving that article with only the same invisible HTML publication comment was followed by a passing ordinary anonymous Shipping response. All ten article before/after pairs and the policy's original/final HTML are included under `cms/`. Checkout rates were not changed. This sequence establishes observed recovery after native article publication; it does not identify the platform's internal invalidation mechanism.

The final ordinary-delivery gate passes **10/10 canonical routes**, with no query parameters or cookies. All return theme32/version977 and byte-identical compiled theme CSS (61,019 characters, SHA256 `840eb880effbe7086dcd35aa3e141287b5365bafa50f5960ddcc731c6bf43e3a`). `anonymous-route-matrix-closed.json` combines the nine passing observations at16:34 Sydney with Shipping's passing observation at16:41:46 Sydney on10December2026; individual capture times are retained. The earlier9/10 matrix and failed Shipping responses are preserved separately. This is a point-in-time delivery result, not a guarantee about every future response or every network.

An independent browser-service attempt could not expose exact DOM geometry, computed styles or screenshots. Its estimates and unsupported observations are excluded from the passing evidence. The actual DOM measurements and screenshots here were captured with the primary browser tool.


Exception-page desktop smoke checks cover homepage artwork, Gift Cards, Contact and the native Japanese collection. The native LP60X Order link and Merch Choose a size link reach their correct public product pages. The Japanese Pressings collection link reaches its native collection. No cart, payment or shipping configuration was changed by this CSS repair.

## Repeating the gate

From the repository root:

```bash
python website/validation/validate-header-metrics.py website/theme-checkpoints/2026-12-10-shared-page-headers/staged-metrics.json --contract website/header-consistency-contract.json --environment inactive-theme
```

Use the same validator with `--environment published` and the published measurement file after deployment. The schema describes the read-only browser capture; the validator does not itself navigate or modify the storefront.

## Rollback

Restore `before.css` in the native active theme's CSS editor and save, then verify every ordinary canonical URL serves the restored stylesheet. Native theme activation alone did not prove public delivery in this incident. JavaScript was not changed and does not need to be rewritten. The previous theme remains available. Article changes are only invisible publication comments; the policy change is the equivalent wording revision described above. Original embeds/policy and exact readbacks are included if a separate CMS restoration is necessary. Recheck the live baseline before any later restoration so other authorized changes are preserved.

The previous repository checkpoint is `d660a0cd130a82155b6444b0b3d62533e7ea3bfe`. Preview credentials and private saved-file metadata are omitted from this checkpoint.
