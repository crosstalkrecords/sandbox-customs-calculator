# Shop All image and alphabet repair

Complete CSS and JavaScript checkpoint for the 9 December 2026 webstore handoff. The CSS presentation repair and RC9 image metadata correction are saved and published.

## Changes

- Show complete product artwork in the existing square Shop All frames using `object-fit: contain` and centered positioning. Square album covers retain their proportions; the wide gift voucher is no longer cropped.
- Center the mobile alphabet labels, remove inherited button padding, and give the first All button a 36px minimum width and flex basis at widths up to 590px.

The patch preserves the existing hero, toolbar, header, Christmas hats, neutral image placeholders, and browse behavior. The more specific image selector overrides the separately injected Shop All module without `!important`.

## Files

- `website/shop-all-presentation-repair-v0.1.0.css`: standalone patch, 493 bytes.
- `before.css`: complete theme baseline, 79,519 bytes.
- `after.css`: complete theme with the appended patch, 80,013 bytes.
- `before.js`: complete theme JavaScript baseline, 26,639 bytes, loading Shop All RC8.
- `after.js`: complete theme JavaScript with only the Shop All immutable module URL and adjacent SRI changed to RC9, 26,639 bytes.

## Staging verification

The saved staging theme was read back byte-for-byte. Browser checks at a 360px phone viewport found no page overflow. The 1800 x 720 voucher artwork was fully contained in both the 128px square grid frame and the 86px list frame. All was centered in its 36px button. The alphabet scrolled to Z, Z returned one result, and All restored the 1,446-item index observed during the check. The filter drawer opened and closed normally.

During the initial CSS check, two records in the reported screenshots also lacked artwork on their native item pages. Their existing front images were subsequently repaired through the native Common Ground Images interface, preserving listing data and catalogue synchronisation. Both corrected URLs were verified on the native product pages and then rendered by Shop All after its ordinary complete public inventory refresh.


## Published verification

The staging and active theme JavaScript baselines both matched `before.js`. The RC9 loader candidate was saved in each theme, reloaded and read back byte-for-byte as `after.js`. The published CSS was also saved and read back exactly; the existing `before.css` and `after.css` checkpoint files are preserved unchanged.

On the public [Shop All page](https://www.crosstalkrecords.com/shop-all), the mounted module reported `data-xt-all-mounted="0.1.7-rc9"`. Its script URL and integrity value matched the immutable pin below. Both corrected record images and the gift voucher rendered with `object-fit: contain`. The 360px staging phone check also showed all three complete artworks.

## RC9 source pin

[Immutable compiled module](https://cdn.jsdelivr.net/gh/crosstalkrecords/sandbox-customs-calculator@d3a4f7ca18fda192256a47199465e4add1a38b28/website/shop-all-browser-v0.1.7-rc9.js)

```text
sha384-nd7hpzY9MJEjuB2UDdd7s3yZna+Z3Gs4JPF8OT0nQOWkdlawpHBA9VFwh65pTBVT
```

Before publication, a normal public CDN fetch returned HTTP 200 and exactly matched all 689,807 bytes of the committed compiled module. The compiled Git blob is `6daae15d1ba4b86fffa20a6cfbd41ecd013d6a82`.

RC9 changes only the declared module version and the two corrected image URLs in the existing initial index. Its 1,441 rows, original `at=1796806170303` timestamp (9 December 2026, 08:49:30.303 UTC), and every other row field remain unchanged. The two image corrections are not a new stock capture. Cache schema, selection, expiry, fetching and freshness messaging are unchanged; the newer 1,446-item inventory observed in the browser came from the normal inventory refresh.

See [image provenance and module verification](../../shop-all-browser-v0.1.7-rc9-image-provenance.md) for the two item IDs, verified artwork URLs and exact-difference checks.
