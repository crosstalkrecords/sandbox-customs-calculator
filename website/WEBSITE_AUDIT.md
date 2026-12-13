# Website audit register

Read this register before shared layout changes. A successful editor save, preview, numerical pass or query-tagged response cannot overrule a failing ordinary customer route.

## AUD-UI-001 — shared image headers and ordinary-route delivery

| Field | Verified record |
| --- | --- |
| Priority / status | P1 / **CLOSED for the defined header and delivery scope** |
| Verification date | 10 December 2026, Australia/Sydney |
| Geometry scope | Ten image-header routes; 56 staged and 28 captured post-publication states |
| Ordinary delivery | 10/10 canonical, cookie-free/query-free routes serve identical current CSS |
| Active native theme | `6b1a35e980b37cfc8dcec945` |
| Current public theme | 32 / version 977 |
| Previous theme retained | `6b1686abd5e26ce58b8477fe` — contains the same repaired CSS/JS |
| Contract | [header-consistency-contract.json](header-consistency-contract.json) |
| Checkpoint and rollback | [2026-12-10-shared-page-headers](theme-checkpoints/2026-12-10-shared-page-headers/README.md) |

### Causes and correction

Competing legacy and newer hero rules set different widths, heights, typography and gaps. One scoped CSS system now owns these values for the ten named routes; obsolete header-only geometry was removed. A separate previously repaired intrinsic-width bug had affected Grid/List browse frames.

Ordinary delivery required independent verification. The owner's fresh Customs screenshot showed old styling even after existing-session and preview measurements passed. Clean ordinary responses confirmed stale theme versions. Native duplication/activation and standard no-cache requests did not by themselves demonstrate a correction. Query-tagged success was not accepted as canonical-route success.

After native article publication actions, all ten canonical routes now serve the same compiled stylesheet. The observations show the result after those actions, not the platform's internal invalidation mechanism or a global cache purge.

### Evidence and limits

- **Staged geometry:** 56 captures, all ten routes plus Grid/List on four browse pages, at inner viewports 1363×936, 375×667, 640×824 and 905×824. All pass.
- **Post-publication captured geometry:** 28 passes—14 ordinary desktop URLs in the existing browser session and 14 published-theme native phone previews. Phone preview is not a physical-phone or fresh anonymous browser test.
- **Representative interactions:** 13 desktop states pass—Christmas search/sort/filter; New and Used direct List/restored Grid/filter; Shop All filtered Grid/List/Back/Forward. Back/Forward coverage is Shop All only. No stock-update control was offered; forced stock refresh was not tested.
- **Functional/visual smoke:** Christmas phone Filters opens/closes within the document; its desktop descriptor remains 13px Inter on one line. Shipping's phone photograph/title is visible; About OFF-mode geometry is unchanged. Sampled Home/Gift/Contact/native collection/product content remains outside hero sizing, with working checked destinations and no cart changes.
- **Ordinary anonymous delivery:** all ten named routes return HTTP 200, theme 32/version 977, current shared fingerprints and identical compiled CSS SHA256 `840eb880effbe7086dcd35aa3e141287b5365bafa50f5960ddcc731c6bf43e3a` (61,019 characters). Nine observations are from 16:34:13–16:34:59 Sydney; Shipping from 16:41:46. Historical failures remain in the checkpoint.

Matched desktop geometry is 1068×420px, phone 328×300px, with 24px ticker gap and 18px corners. Intermediate staged groups use 593×300px and 858×420px. Title type/insets, global navigation, content frame and overflow are checked numerically. The independent validator caught a Shipping inset specificity conflict before recapture. Widths 320, 768 and 1920 were not captured in these matrices; no such pass is claimed.

### Exact source and publication history

Saved CSS: 82,361 bytes, SHA256 `996961bc542c3f753f30714e0c8a58e1151edf6e6ecbabb150ab62051bf35ffb`, 236 bytes fewer than before. JavaScript: unchanged 27,398 bytes, SHA256 `e6d02ee91b4cfb36ae172957aa8706163b1cbd35c3ea2679113c358ed925da52`. No new CSS URL/import/font definition was added. Ticker space is reserved in CSS; this is not a measured zero-CLS or cold-network speed result.

The repaired theme was duplicated, read back exactly and activated through native controls. After activation alone still returned old Customs CSS, native article first embeds were backed up and saved with only a 76-byte invisible publication comment: IDs 5, 17, 37, 45, 50, 51, 52, 53, 56 and 58. Every original embed remains an exact prefix. Article 17's verified Preview target is `/shipping`; the displayed policy text separately comes from Legal. Shipping's native policy changed only “No code needed.” to “No code is needed.”, with exact readback and no rate edits. Unchanged-policy and equivalent-phrase saves did not fix the ordinary source response; Article 17's subsequent save preceded its first current response. The old failures and the successful readbacks are preserved.

### Gate for future changes

1. Every image-header route, including newly added routes, joins the route/selector contract before release.
2. Run the named environment-specific geometry matrices and inspect representative images/titles. Report the actual surface and viewport; missing or failed required rows prevent closure.
3. Verify current CSS on each ordinary canonical route in a clean anonymous request. Cookies, login, preview/theme parameters or cache-busting query tags cannot replace this gate. Contrary customer evidence reopens the issue.
4. Record actual interaction coverage and reviewed exceptions. A layout pass is not a certification of stock refresh, checkout, payment, voucher delivery or every cache/device.
5. Keep exact theme/CMS backups, native publication evidence, source-delivery failures/successes and the final checkpoint together. Compare live sources before rollback. Activating the retained former theme does not restore the prior layout because its code is identical; theme switching also does not undo CMS edits.

The existing Repair Log and Roadmap receive this same scoped result after the checkpoint is committed. Their earlier dated observations remain intact.

## AUD-STOCK-004 — public vinyl arrivals

On 13 December 2026 we published a common order for the two homepage arrivals shelves and the Recently added view of Used Vinyl and New & Sealed Vinyl. Christmas Picks keeps its curator order. The published script is [vinyl-browser-v0.4.0-rc22.js](vinyl-browser-v0.4.0-rc22.js), pinned to commit `fb15f5e0f3407f18ebd0681db5cb302840b9c4a9`. The loader URL and integrity value are the only changes to the theme script. No CSS changed. The downloaded script shrank from 645,068 to 83,372 bytes before compression by removing an embedded catalogue snapshot. A local gzip comparison at level 9 measured 124,086 and 22,305 bytes respectively. These sizes do not measure connection or rendering time.

### What counts as an arrival

A record enters the front of its own category when a complete check first sees it for sale, sees a new listing for it, or sees it return after a previous check recorded it as unavailable. Editing artwork, changing the price or increasing stock on an already available listing does not promote it. The initial order comes from the inventory snapshots available at launch. Earlier exact publication times could not be recovered. Within the same check, availability date and release ID break ties. A sale and return entirely between checks can be missed.

Checks run every ten minutes. The browser requests only the ordered public release IDs and reads actual product details and offers from Common Ground. It checks stock, price, condition, format, future availability and preorder status before displaying a card. An incomplete or implausible read must leave the last good snapshot intact. If the index is unavailable or over 30 minutes old, the original shelves and live browse order remain available. These fallbacks may differ in order.

### Verification

The first complete automatic recheck on 13 December started at 3:00:52 pm Sydney time. It loaded saved history, checked 1,151 Used and 565 Sealed releases and verified delivery at 3:02:22 pm. The public endpoint matched the stored ordered IDs exactly and allowed the shop origin. A failed or stale read keeps the previous history intact.

- An unpublished duplicate was saved and reloaded, then compared against the tested script before activation. The prior active theme was retained for rollback. After activation, the homepage and both browse pages were opened at ordinary public URLs without preview parameters.
- Each shelf matched the first twelve browse results on release ID, product path, price, artist, title and image URL. Each See more link points to the corresponding browse page.
- Both browse pages returned 72 unique releases after two Load more actions. All 144 rows matched the preview. The preview also passed Rock filtering, Artist A–Z sorting, and restoration of Recently added.
- The public desktop check measured a 1,348 px viewport, 1,348 × 136 px site header, 1,068 × 420 px image banner and 1,168 px browse container on both pages. Grid, List and return to Grid preserved widths, banner and header sizes and all 72 release IDs on each page. This is a scoped check. It does not renew the full ten-route header audit or certify a physical mobile device, checkout or payment.
- All 50 Used, 50 Sealed and 26 Christmas Picks priority positions loaded cover images. Seven previously repaired product pages had a real cover and Add to basket. Eight Used LPs beyond the priority range had no cover at positions 54, 55, 56, 57, 59, 61, 63 and 64. Use the release IDs below because positions change.
- The [order tests](validation/new-arrivals-order.cjs) exercise publication, restocks, multiple copies, bad or stale data and unchanged offers. The [browser tests](validation/new-arrivals-browser.cjs) cover both categories and failure recovery, including 72 consecutive unavailable records. From the validation directory run `node new-arrivals-order.cjs` and `node new-arrivals-browser.cjs ../vinyl-browser-v0.4.0-rc22.js --dom --gap`.

### Next cover batch

All eight are LPs. Record each exact pressing match before uploading.

| Position at check | Artist and title | Public release ID |
| --- | --- | --- |
| 54 | Various – Special Reggae | 3090604517 |
| 55 | Various – San Isidro Rock | 6781513988 |
| 56 | Various – Best Of British Rockabillies | 9411349694 |
| 57 | Various – The Original Rock & Roll Show | 8614658371 |
| 59 | AC/DC – Highway To Hell | 3686332342 |
| 61 | Voyage – Voyage | 4304913 |
| 63 | Jessy Dixon – You Bring The Sun Out | 6884683917 |
| 64 | The Preatures – Girlhood | 1278232534 |

### Rollback

The 13 December Arrivals theme was activated over the 10 December shared headers release. Compare the current theme for subsequent edits before restoring the retained version. If newer edits exist, restore only the previous script URL and integrity value from the preserved theme. The original script was `vinyl-browser-v0.3.6-rc21.js` at commit `9311c6e70b35582e8a4dd608e07a4ae83c8f36f9`. Neither action changes inventory or the independent refresh schedule.

## AUD-SHARE-001 — social link previews

**13 December 2026 · Live site verified.** The homepage used a square image and its preview description ended mid-word. Five retail pages inherited one black-on-white logo. The site now supplies a landscape space-dog card by default and separate cards for the pages below. The source artwork, record bins, store interior, lathe, turntable and voucher come from existing store media.

| Page | Preview title | JPEG supplied |
| --- | --- | --- |
| [/](https://www.crosstalkrecords.com/) | Crosstalk Records \| Leichhardt | [crosstalk-home-share-1200x630.jpg](https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/media/NL03VUB1/crosstalk-home-share-1200x630.jpg) |
| [/used-vinyl](https://www.crosstalkrecords.com/used-vinyl) | Used Vinyl \| Crosstalk Records | [crosstalk-used-share-1200x630.jpg](https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/media/8Z3CY532/crosstalk-used-share-1200x630.jpg) |
| [/newsealed-vinyl](https://www.crosstalkrecords.com/newsealed-vinyl) | New & Sealed Vinyl \| Crosstalk Records | [crosstalk-sealed-share-1200x630.jpg](https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/media/HSSY4SW7/crosstalk-sealed-share-1200x630.jpg) |
| [/crosstalk-customs](https://www.crosstalkrecords.com/crosstalk-customs) | Custom Vinyl Records \| Crosstalk Customs | [crosstalk-customs-share-1200x630.jpg](https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/media/Y6QAT64Q/crosstalk-customs-share-1200x630.jpg) |
| [/audio-technica-turntables](https://www.crosstalkrecords.com/audio-technica-turntables) | Audio-Technica Turntables \| Crosstalk Records | [crosstalk-turntables-share-1200x630.jpg](https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/media/4C779X77/crosstalk-turntables-share-1200x630.jpg) |
| [/gift-cards](https://www.crosstalkrecords.com/gift-cards) | Gift Vouchers \| Crosstalk Records | [crosstalk-gift-share-1200x630.jpg](https://static-production.fra1.cdn.digitaloceanspaces.com/accounts/141/media/RW15JURP/crosstalk-gift-share-1200x630.jpg) |

### Checks to repeat after a theme, page or social image change

- Fetch each public page without signing in. Check its title and description against the Open Graph and X fields. Confirm one correct image per route, a large image card, the original canonical URL and no accidental change to indexing. All six passed. The six public images opened at 1200 × 630 each.
- Follow the non-www homepage to the canonical www address and compare the title, text and image. Confirm the default is used on Christmas Picks and an individual record retains its own cover. Both homepage forms and both control pages passed.
- Check that link artwork does not appear as an extra image in the storefront. All six pages passed at the tested desktop width. The header logo, placeholder, email logo and favicon matched the previous settings after a reload.
- Compare both homepage arrivals shelves with the first 12 entries in each corresponding browse page. All 24 matched on listing ID, artist, title, price, link and cover.
- Check Facebook’s cached preview separately in the Sharing Debugger before a campaign. The public-page checks above establish what a fresh fetch receives.

### Rollback

Use the page thumbnail settings to restore `Thumbnail_1080x1080-ycZsVGAXkf.jpg` on the assigned homepage and clear the five new page thumbnail assignments. Restore the previous 960 × 540 black-on-white logo in the Social image field only. The original files remain in the media collection. Restore any affected titles and descriptions in the site and page SEO dialogs separately. Preserve each URL, indexing choice, publication state and page contents. No theme release or stock update is involved.

## AUD-NAV-001 — Japanese Pressings remained above other pages

**13 December 2026 · Reproduced and fixed on the published shop.** A customer who opened Japanese Pressings could carry its entire grid onto later pages. On a 1363 px desktop session the Gift Cards article started 3,108 px from the document top and Custom Vinyl started 3,327 px down. A 24-record grid remained above both. The correct page title and URL masked the problem. Reloading each route independently also masked it. Earlier browse history coverage was limited to Shop All.

### Cause and change

Common Ground replaces the collection inside a shared main element. The Japanese browser inserted its own section alongside that collection. On successful navigation away it previously disconnected its observer without removing that section. The replacement script removes its section, restores the native display state, releases the mobile drawer, cancels pending work and ignores late responses. When returning from another collection it waits a frame for the new host before attaching. An unsuccessful stock query leaves the native collection available.

### Evidence

- The [repeatable Node test](validation/japanese-navigation.cjs) simulates 48 navigation states. The original script passed 8, the first repair passed 46 and the published build passed 48. The intermediate failures revealed a duplicate query on return from another collection. These are simulations. Separate customer-browser results follow.
- A native duplicate and the public shop both passed Japanese Pressings → Gift Cards → Custom Vinyl and the direct exit to Custom Vinyl. After the repair both articles began 237 px from the top at the same desktop width. Each destination had zero Japanese grids, zero Japanese filter panels and no remaining Japanese markers or body scroll lock. Scrolling to the top showed the intended page first.
- Public same-tab exits also passed to Home, About, Turntables, Merch, Contact, Shop All, Christmas Picks, New & Sealed, Used, Shipping and Terms. Each started from a rendered Japanese grid. The first visible page content and the absence of the old panel were checked after navigation. The voucher purchase link and Customs start control were present. No order was placed.
- A direct product link can leave the theme preview. On the public site the first Japanese record opened its product page and Back returned to one grid with all 48 loaded records in List view. In a separate test Back restored List and the Rock filter after visiting Customs. Forward removed the Japanese browser again.
- Ordinary entries on Home, Gift Cards, Custom Vinyl, Shop All, Christmas Picks, Used and the collection itself produced the revised Japanese script. Additional same-tab paths passed from Shop All to Gift Cards, Used to Gift Cards, Christmas Picks to Custom Vinyl and New & Sealed to Turntables.
- On the active theme's 375 × 667 Common Ground portrait preview, the hamburger menu opened a single 24-card Japanese grid. Opening and closing Filters released the scroll lock. Gift Cards and Custom Vinyl each began at 179 px, with no retained grid or filter. The phone check used a preview. No physical handset was tested.

### Release and rollback

The active theme is Crosstalk — JP navigation 13 Dec 2026. Its [Japanese browser](japanese-collection-browser-v0.1.2-rc3.js) is pinned at `cbab9c4bd7ae5103dfdc9cf731c5836be9828d7f`. The script grew from 28,232 to 29,393 bytes before compression. No additional script or request was added. The 27,398-byte theme script changed only the Japanese URL and its integrity digest. Its SHA256 moved from `b5a82cbbb8c7a01f997d2a42f8d41cb8e789fbcd2a80c6b92a6370c20ea06891` to `a8af5b2eac94b414b0ef288a15df7a91254d42b9e62f207c6dec3df7b45f53ab`. CSS matched the saved source exactly. The prior Arrivals theme was retained. Compare against any later changes before restoring it. To revert just the Japanese loader, restore the prior version `japanese-collection-browser-v0.1.1-rc2.js` at `39142bfc98e96d5828426d7da734771d5cea3a60` and its matching integrity string from the retained theme. That version has the navigation defect described above.
