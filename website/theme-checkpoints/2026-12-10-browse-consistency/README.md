# Browse consistency repair — 10 December 2026

Published Common Ground theme: `6b1686abd5e26ce58b8477fe`.

## Problem and correction

On New & Sealed Vinyl and Used Vinyl, switching Grid to List narrowed the entire article and hero. The product-view handler only changes the product grid. The actual cause was the page shell: `#content.centered` had a maximum width and automatic margins, but no definite width, allowing the grid parent to size it from the products' intrinsic width. A scoped `width:min(1200px,100%)` now holds the four browse-page frames steady. The header itself was unchanged by the view handler.

Christmas Picks now has working search, Filters, filter chips, clear/empty states, sorting and Grid/List controls scoped to the curated inventory. Genre, format/edition, year, country, condition and maximum-price filters use returned stock metadata. Condition and price filters display the matching available offer. URLs retain search, filters, sort and view; mobile drawer cleanup restores scrolling. The drawer stays open for keyboard-height resize and closes when crossing the mobile/desktop breakpoint. Messy catalogue metadata is normalised and deduplicated.

Page descriptors use the site's existing regular Inter face at 13px, preserving the wording. The complete Christmas sentence fits one line at the verified desktop width, while mobile copy wraps naturally.

## Live verification

- At a 1363px viewport, both New and Used keep a 1200px content frame and 1168px article in Grid and List. The header remains 1348px wide. New's hero title remains 89.640625px high; Used's remains 102.4375px.
- Christmas search `Radiohead` returns three records. Price ascending produces A$55, A$65 and A$65. List preserves the 1200px frame and 1348px header.
- The native OK Computer product link opens; browser Back restores the browse state.
- Christmas's descriptor occupies one 20.140625px line on desktop. Shop All also shows the 13px Inter descriptor and keeps its frame in List.
- At 360px, Christmas has no horizontal overflow. Its approximately 317px filter dialog uses 16px mobile inputs, and closing restores body scrolling. List remains within 360px.
- All 10 module regression tests pass. Live-theme CSS and JavaScript were read back after saving.

`verification.json` contains the public-page measurements. It intentionally excludes staging preview URLs, browser session data and screenshots.

## Sources and rollback

`before.css` / `before.js` and `after.css` / `after.js` are the exact theme editor readbacks. The after JavaScript loads immutable `website/essential-vinyl-v0.2.5-rc16.js` from commit `f57264b5ed0d534737d388d798c990f89f0c62ef`, with SRI recorded in `manifest.json`.

The module, scoped CSS patch and tests already exist under `website/`; they are not duplicated here. Restoring the before theme sources reverts this browse release while retaining the preceding retail release. Compare against the current editor contents before any later rollback to preserve intervening work.

This checkpoint records already-published changes. Creating it neither merges the review branch nor changes shipping, native products, payment configuration or inventory.
