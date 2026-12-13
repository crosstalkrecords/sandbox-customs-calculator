# Crosstalk storefront changes

Read `WEBSITE_AUDIT.md` before changing shared layout, page headers or browse-view styling. Preserve existing customer functionality and other in-progress work.

## Shared page headers

`shared-page-headers.css` is the source of the common image-header contract. Its route adapters cover the ten image-header pages listed in `header-consistency-contract.json`. Every newly added image-header page must be added to the route list and selectors in the contract before release. Update the shared rule when geometry changes; do not add another page-specific width, height or typography patch to make one screenshot pass. Legacy About and Customs adapters target verified embed structures, so recheck their selectors after CMS markup edits.

The homepage brand image, voucher artwork, product galleries, Contact page and native Japanese collection are different content types. Keep their functional proportions and record their separate navigation/overflow smoke checks.

## Verification and closure

- Capture actual browser DOM geometry at matched viewport sizes using `validation/capture-header-metrics.js` and the route selectors. Check every named route, including both Grid and List on the four browse pages.
- Run `validation/validate-header-metrics.py` with `header-consistency-contract.json`. The validator compares rendered geometry, not CSS source strings. A failed or missing required row keeps the audit issue open.
- Inspect representative screenshots for image crops, readable titles and correct spacing. Record the exact surface: staging, ordinary public URL, or published-theme preview. Do not describe a preview as a physical-device or real-network benchmark.
- Keep the source/register, before-and-after native theme readback, validation results and rollback instructions in one checkpoint. Remove preview credentials and private metadata from committed evidence.
- After publication, make an ordinary anonymous request to every canonical image-header URL without cookies, login, preview, theme overrides or cache-busting queries. Record the theme version and exact compiled CSS hash for each route. Preview geometry and a tagged response cannot close a failing ordinary URL. If a native page save is needed, back up its content, read the saved content back, and then repeat only that route's delivery check.
- Keep the geometry gate and the ordinary-delivery gate separate. Both must pass before closing the shared-header issue. Update the existing Repair Log and Roadmap with the actual result, including any failed observations and the action that preceded recovery. Do not close a site-wide issue based on a subset of pages.

Do not add customer-page scripts, fonts or network requests solely to repair header geometry. Record CSS/JS byte changes and any observed loading-layout movement. These checks do not certify checkout, shipping rules or overall site performance.

## Same-tab storefront checks

For storefront navigation or catalogue changes, test direct entry and same-tab journeys separately. See AUD-NAV-001 in [the audit register](WEBSITE_AUDIT.md). Check both the draft and an ordinary live entry after publication. Record which routes, browsers and viewports were actually exercised.

- From the website directory, run `node validation/japanese-navigation.cjs japanese-collection-browser-v0.1.2-rc3.js` against the candidate script, substituting its filename when updated. The simulation and real browser checks cover different risks.
- From the homepage menu open Japanese Pressings. Wait for real cards. Click Gift Cards and then Custom Vinyl in the same tab. Scroll to the very top at each stop. Repeat directly to Custom Vinyl and across the other menu destinations. Start from other browse pages too. Check the first visible content and controls as well as the URL. A correct title can coexist with a stranded grid.
- Off the Japanese route, verify zero `[data-xt-japanese-browser]`, `#xt-japanese-filters`, `[data-xt-japanese-mounted]` and `[data-xt-japanese-native-hidden]` elements. Check for stale grids from other categories and unintended scroll locks. On return expect one active grid when enhanced data is available. Check repeated trips, Back and Forward, List, filters, Load more, a real product return and mobile drawer exits. Distinguish a preview from a physical device.
- Keep failures in the audit history. A pass on fresh URLs alone cannot close a same-tab failure.
