# Crosstalk image-header source audit — 10 December 2026

## Finding

The size differences in the user's About and Turntables screenshots are explained by conflicting generations of page CSS, not by a deliberate shared layout. The earlier About/Customs/Shipping block uses a 1000px image canvas and a 520px desktop height, with titles reaching 116px. The later Turntables family uses a 1068px canvas, a 420px minimum height, and an 86px title maximum. Separate wrapper gutters, breakout widths, transforms and negative top margins further change each header's rendered width and vertical position. The recent browse fix only stabilised the outer width of four browse routes; it did not unify the remaining image headers.

These are source rules, not measured computed layout. Root's live browser comparison supplies rendered dimensions at identical viewport sizes.

## Evidence captured

- Public HTML for every route below was fetched on 10 December 2026 from `https://www.crosstalkrecords.com`. Files, extracted article markup and inline styles are in this directory.
- `checkpoint-after.css` and `checkpoint-after.js` are recovered from `crosstalkrecords/sandbox-customs-calculator`, branch `review/webstore-handoff-20261209`, checkpoint `d660a0cd130a82155b6444b0b3d62533e7ea3bfe`, under `website/theme-checkpoints/2026-12-10-browse-consistency/`.
- `japanese-collection-browser.js` is the exact public script referenced by that checkpoint: commit `39142bfc98e96d5828426d7da734771d5cea3a60`, `website/japanese-collection-browser-v0.1.1-rc2.js`.
- The standalone Japanese marketing page and the Japanese collection browser are distinct routes. Navigation points customers at the native collection route.

## Routes with image headers

| Route | Hero / title selector | Existing desktop rules | Existing mobile rules / significant exception |
| --- | --- | --- | --- |
| `/about` | Legacy structural selector A below; title is a `div`, **not** an `h1`. Text: Crosstalk Records. | Outer embed max1032 with internal16px side padding; hero breakout `min(1000px, calc(100% + 62px))`; height `clamp(360px,37vw,520px)`; Georgia600 title `clamp(55px,8vw,116px)`; title inset `clamp(30px,6vw,88px)`; radius8; top margin−15. | At700px: hero350px high, width `calc(100% + 30px)`, left50%/translateX−50%; radius0; title `clamp(42px,11vw,64px)`; hero top margin−15. |
| `/crosstalk-customs` | Legacy selector C below; title is second copy `div`: Customs. First copy div Crosstalk is an eyebrow, not the main title. | Inline wrappers: full width, padding20px20px30px, nested max1000. Shared legacy block gives hero520px maximum height, title116px maximum, radius8. Hero width `min(1000px,calc(100% + 70px))` with translate centring. Outer embed top margin−35. | At700px: hero350 high, width100%+30, translate centring, radius0, top−10, title42–64. |
| `/shipping` | `#shippingPolicies > .header`; title `> h1`. Hero photograph is `::before`; eyebrow is `h1::before`. | Native wrapper max1000; containing content max1032. Header minheight `clamp(330px,37vw,520px)` plus explicit legacy height `clamp(360px,37vw,520px)`. Title55–116px, inset30–88px, margin-bottom70, radius8. | At700px: header350 high, padding32px24px, margin-bottom40, radius0. Preserve photograph pseudo-element and eyebrow pseudo-element. |
| `/audio-technica-turntables` | `#xt-turntables .xt-tt-hero`; copy `.xt-tt-hero-copy`; title `.xt-tt-hero-copy > h1` = Turntables. | Original inline page stylesheet: wrapper1133, top60, hero min445. Later theme override: wrapper1068, top18, hero min420. Georgia normal title54–86px. Copy inset30–65px, maxwidth680. Radius18. | At620px: hero min350; copy29px25px; wrapper width100%, top18. More than one earlier mobile wrapper override remains in the stylesheet. |
| `/newsealed-vinyl` | `.xt-sealed .xt-category__hero`; copy `.xt-category__copy`; title `h1#xt-sealed-title` = New & Sealed Vinyl. | `.xt-category` max1100, padding18px16px26px; hero420 high; title50–96px after local final override; copy inset30–88px. Theme radius18 overrides local24. | At700px: hero350; width100%+30 with translate centring; wrapper top−15; title42–64px; copy32px24px. Grid/list mode must not change ancestor width. |
| `/used-vinyl` | `.xt-used .xt-category__hero`; title `h1#xt-used-title` = Used Vinyl. | Same category geometry as New, but local title retains55–116px. **Even the three category pages are not typographically identical.** | Same350 high/mobile breakout as New. |
| `/essential-vinyl` | `#xt-essential-article .xt-category__hero`; title `h1#xt-essential-article-title` = Christmas Picks. | Same category geometry as New; title50–96px; intro text uses different flex structure but the shared descriptor styling already covers it. | Same350 high/mobile breakout as New. Filters now live in the browse controls, not the hero. |
| `/shop-all` | `#article.shop-all .xt-all-hero`; copy `> div`; title `> div > h1` = Shop all. | Native row is `fullWidth`, unlike other article rows. Hero max1068, width `calc(100% - 32px)`, height420, margin18px auto0; title43–86px; copy absolute left5%/bottom10%; eyebrow `small`. | At650px:350 high, width100%, margin0, h1 fixed49px. This differing breakpoint creates an intermediate-width discrepancy. |
| `/merch` | `#xt-merch .hero`; copy `.hero-copy`; title `.hero-copy > h1` = Merch. | Root max1132 with16px padding; later override hero max1068 and top18; hero and copy each minheight420. Title52–92px; copy inset30–80px. | At700px: hero and copy min350; hero width100%+30/margin-left−15; copy28px26px; title52–75px. Reset copy minimum height as well as hero height when unifying. |
| `/japanese-pressings` | `.xt-jp-page .xt-jp-hero`; copy `.xt-jp-hero__content`; main title `h1.xt-jp-hero__accent` = Japanese Pressings. `.xt-jp-hero__title` is the small Crosstalk eyebrow. | Legacy block followed by a desktop761+ override: root max1100, padding0 16px26px, margin18 auto0; hero width100%, height420, bottom35, radius18; title54–86px. **Earlier `left:50%; transform:translateX(-50%)` rules are still inherited unless explicitly neutralised.** | ≤700 legacy350 high; ≤620 width100%, margin18px0 35px, radius18. The620/700/761 breakpoints leave different intermediate layouts. |

## Exact legacy selectors

### About

```css
/* A: root */
#article.about .block.embed:first-child > div:first-child
/* Hero */
#article.about .block.embed:first-child > div:first-child > div:first-of-type
/* Copy */
#article.about .block.embed:first-child > div:first-child > div:first-of-type > div:nth-of-type(2)
/* Title */
#article.about .block.embed:first-child > div:first-child > div:first-of-type > div:nth-of-type(2) > div:first-child
/* Subtitle */
#article.about .block.embed:first-child > div:first-child > div:first-of-type > div:nth-of-type(2) > div:last-child
```

### Customs

```css
/* C: outer root */
#article.crosstalk-customs .block.embed:first-child > div:first-child
/* Inner width wrapper */
#article.crosstalk-customs .block.embed:first-child > div:first-child > div:first-child
/* Hero */
#article.crosstalk-customs .block.embed:first-child > div:first-child > div:first-child > div:first-of-type
/* Copy */
#article.crosstalk-customs .block.embed:first-child > div:first-child > div:first-child > div:first-of-type > div:nth-of-type(2)
/* Title */
#article.crosstalk-customs .block.embed:first-child > div:first-child > div:first-child > div:first-of-type > div:nth-of-type(2) > div:nth-child(2)
/* Eyebrow */
#article.crosstalk-customs .block.embed:first-child > div:first-child > div:first-child > div:first-of-type > div:nth-of-type(2) > div:first-child
/* Subtitle */
#article.crosstalk-customs .block.embed:first-child > div:first-child > div:first-child > div:first-of-type > div:nth-of-type(2) > div:last-child
```

These selectors are verified against the public markup. Explicit shared semantic classes would make later maintenance less brittle, but applying broad rules to every `header`, `h1`, first image or `.hero` would catch unrelated UI and product artwork.

## Routes and elements to preserve as distinct layouts

| Route / element | Source finding | Consequence for image-header repair |
| --- | --- | --- |
| `/` homepage | `#article.homepage .xt-hero > img.xt-hero-img` is the Crosstalk animated brand banner. There is no overlaid textual page title. Mobile rules preserve its1640:720 ratio using `object-fit:contain`. | Keep the banner's intrinsic artwork ratio. Do not force the editorial hero dimensions onto it. |
| `/gift-cards` | `#xt-gifts > header.mast > h1` is a text heading. `.preview .art > img` is the voucher itself, with personalised text overlays and a reversible message preview. | Do not crop or resize the voucher as a page hero; preserve alignment with printed fields. |
| `/contact-us` | `.xt-contact` contains an `h2` Contact Us, contact details and mapiframe. It has maxwidth560 and32px18px40px padding; no hero photograph exists. | Preserve its text/contact layout. No new image is required to fix existing hero consistency. |
| `/collection/22/japanese-pressings` | Actual Shop Vinyl nav destination. Native `#collection > .header > h1` is text-only; collection script inserts `[data-xt-japanese-browser] .xt-shell > h1` and a deck, also text-only. No hero/image is created by the script. | Distinguish from the standalone `/japanese-pressings` marketing page. Keep collection controls, heading and cards outside image-header selectors. |
| Product detail pages | Product images and galleries serve purchasing rather than page identity. They are not descendants of the audited article hero selectors. | Exclude product galleries from all sizing/cropping rules. This audit did not perform checkout or product changes. |
| Basket / checkout | Transaction UI; no audited marketing header selectors apply. | Leave transactional layout outside the header stylesheet. |
| Native catalogue/collection/search pages and `/legal` | These are linked by the public navigation/footer/homepage but are not among the custom image-hero templates. | Avoid broad `#content`, `header`, `.header`, `.banner` or `h1` rules that would affect these routes. |

## What the shared fix must reset

1. The outer article content width and native row gutters, so the hero's same configured width yields the same measured width.
2. Every route's root top padding/margin and its hero top margin, including negative offsets.
3. Explicit width, min/max width, height, min/max height, left offset and translate transform from old breakout rules.
4. Title family, weight, font size, line height and letter spacing; target legacy div titles as well as h1.
5. Copy inset, flex alignment, title/eyebrow/deck margins, and radius.
6. Mobile breakpoint behaviour across all routes, including widths around620,650,700 and761px where old rules disagree.

Images can retain their subject-specific `object-position`; that changes the crop, not the shared header dimensions. About's long location descriptor and Japanese Pressings' long title need wrapping within the same copy area rather than bespoke hero dimensions.

## Verification needed in the live/staged browser

- Compare all ten image-header routes at identical desktop and phone widths, measuring hero rectangle, title computed font and distance below the ticker/header.
- Repeat New, Used, Christmas and Shop All with grid and list states; changing results layout must not alter header geometry.
- Confirm all long titles remain within the image at mobile widths and text is not clipped.
- Confirm homepage brand banner, gift voucher overlay, native Japanese browser, product artwork and checkout remain unaffected by scoped rules.

No public content, settings, theme, repository or application was changed by this audit. Only the evidence and audit files in this shared working directory were created.
