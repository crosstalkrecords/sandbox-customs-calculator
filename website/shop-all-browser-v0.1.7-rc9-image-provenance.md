# Shop All RC9: initial-index artwork correction

RC9 changes only the declared module version and two `image` fields in the existing embedded public catalogue index. It preserves all 1,441 rows, their order, prices, offers, stock-related data, categories, product paths and all other metadata. The source template changes only `VERSION` from `0.1.7-rc8` to `0.1.7-rc9`.

## Image provenance

On 9 December 2026, the existing front images for these Common Ground items were updated through the native account Images interface. The listing data and catalogue synchronisation were unchanged. Both image URLs were subsequently observed on their native public product pages and on Shop All after its ordinary complete public inventory refresh. These are corrections to the two existing seed records, not runtime product-specific overrides.

| Item | Common Ground ID | Corrected public image URL |
| --- | --- | --- |
| System Of A Down — Toxicity | `2848413019` | `https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/items/2848413019/img-lsC9lyvFVVl.png` |
| Various — A Christmas Gift For You From Philles Records | `5723306595` | `https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/items/5723306595/img-0gXPU0R8x0.jpg` |

Both original seed `image` values were `null`, consistent with the native missing-art placeholders before the image repair.

## Snapshot age and cache behaviour

The embedded seed timestamp remains exactly `1796806170303` (9 December 2026, 08:49:30.303 UTC). This artwork correction is not a new stock capture and does not claim fresher stock, prices or availability. No timestamp, row count or cache freshness label was advanced.

The cache key remains `xt-shop-all-v3`, with schema `3`. Cache selection, expiry, public inventory fetching, loading and fallback behaviour are unchanged. A visitor's newer cached inventory can still take precedence over this seed; its existing normal refresh resolves stale artwork. No local storage export or new extraction feature was used.

## Source and verification

The RC8 files were read from commit `0340d6e1b6851c1d7c5f88e7d340d86300aeb3a1` on `review/webstore-handoff-20261209`:

- `website/shop-all-browser-v0.1.7-rc8.source.js`, blob `a65c67203415bb76083f8162a7d97395b6bf32c6`.
- `website/shop-all-browser-v0.1.7-rc8.js`, blob `3c97d8048cddf347b58805a64bc44defa896876b`.

Verification asserts that the parsed seed differs at exactly the two specified image fields; its timestamp, row count and every other field remain identical. Reversing the version and two image replacements reproduces the original compiled file byte for byte. Removing the embedded seed declaration reproduces the corresponding source template. Both RC9 JavaScript files pass Node's syntax check, and the compiled module's existing seed validator accepts the corrected index.
