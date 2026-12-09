# Shop All RC10 — quiet stock refresh and preserved browsing

Prepared against `review/webstore-handoff-20261209` at `68d6c949a74534a7d832fab6e079f4e7b284f140`. No `AGENTS.md` was present in the complete repository tree.

## Observed cause

RC9 displayed its long stock-refresh explanation whenever a seed-based visitor interacted before the live scan completed. It did not compare the old and refreshed results, so even an identical scan produced the notice. Its protection applied only to the embedded seed; a stale local-cache refresh could replace an active list immediately. Every successful view also carried the stock-age and item-page caveat.

## RC10 behaviour

- Routine successful loads and unchanged refreshes show no freshness paragraph or update button.
- Refresh comparison uses the actual selected filters, sort and displayed card content. Changes outside the selected results are adopted quietly, without replacing cards, moving focus or scrolling.
- A relevant change while the visitor is browsing is offered in one compact row: **New items available / View new items**, or **Updates available / View updates** for changes to existing results.
- The pending notice is re-evaluated when filters change. Selecting an unaffected category silently adopts the latest snapshot and dismisses an irrelevant notice.
- Applying an update preserves the selected filters, typed search, sort, Grid/List view, loaded-item count and the visible product's position. The results receive keyboard focus without scrolling. If a selected category has become empty, it stays selected and shows no matches rather than broadening the results silently.
- A genuine failed refresh retains the saved results with one short notice: **Showing saved results. Live stock couldn’t be checked.** The original saved timestamp is retained.
- Initial loading copy is **Loading the shop…** / **Loading more items…**. No index, page-scan count or price caveat appears in normal browsing.
- The request helper awaits the JSON body before clearing its existing 12-second timeout. This repairs the same missing-`await` pattern previously fixed in the Essentials module.

## Scope and data integrity

The exact RC9 embedded seed declaration is preserved byte for byte: 1,441 rows and timestamp `1796806170303`, including the two recently repaired image URLs. Normalisation, stock eligibility, API pagination, cache keys/schema/expiry, price calculation and the existing filters are otherwise unchanged.

The declared version is `0.1.7-rc10`. The source and compiled forms match exactly after replacing the seed declaration with `PUBLIC_SEED_PLACEHOLDER`.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `shop-all-browser-v0.1.7-rc10.source.js` | 39,192 | `156d7013b21ece3ae981ce2f530f91d4d6a0156e75fcadc69dd44565fd45ed75` |
| `shop-all-browser-v0.1.7-rc10.js` | 692,624 | `044248aa0e1f356298261a9d736d075e01680cfbb2d0f4ca05f13fc61ec4f592` |

SRI:

`sha384-Hk8qu9jO2tlBTFKTOB81YXB/FbqjQW13GuO950ERLUQ2fNx1QnaNjHhYW0XTdyWG`

## Verification

Both JavaScript files pass Node syntax checks. Ten focused tests execute the real compiled module in jsdom 26.1.0 with controlled stock responses:

1. Exact preserved seed/timestamp/artwork.
2. Silent identical refresh, retained card nodes and input focus.
3. No prompt for a new item outside the selected genre.
4. Relevant seed refresh deferred during browsing.
5. Relevant cached refresh deferred during browsing.
6. Explicit update retains filters/search/sort/view/count/visible anchor and transfers focus to results without a jump.
7. Pending notice dismissed after selecting an unaffected category.
8. An emptied selected category remains selected.
9. Honest, compact failed-refresh notice while retaining saved results.
10. A stalled JSON body remains subject to the existing request deadline.

The identical-refresh and cached-browsing regression tests were also run against RC9 and both failed for the expected reasons: RC9 emitted the unwanted explanation for identical data and replaced the cached list's card nodes during active browsing.

Local test command:

```sh
NODE_PATH=/workspace/scratch/5202ac1e61ea/20261210-repair/stock/test-runtime/node_modules node --test /workspace/scratch/5202ac1e61ea/20261210-repair/stock/shop-all-rc10-refresh.test.cjs
```

The tests use the public `jsdom@26.1.0` package, installed only in the isolated temporary test runtime. In a repository checkout, make `jsdom` available to Node and run the test under `website/tests/`; it resolves the neighbouring `website/` module files automatically. `XT_SHOP_MODULE_DIR` can override the module directory and `XT_SHOP_MODULE` can select RC9 for the two targeted regression cases.

## Publication status

This is an immutable source checkpoint for the parent's coordinated release. No browser, active theme, stock, listing or shipping changes were made by this subtask. The parent must update the theme's immutable Shop All module URL and SRI together, then verify the normal, changed-results and failed-refresh presentations in the actual theme before the final public check.
