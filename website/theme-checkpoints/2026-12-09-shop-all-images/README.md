# Shop All image and alphabet repair

CSS-only checkpoint for the 9 December 2026 webstore handoff.

## Changes

- Show complete product artwork in the existing square Shop All frames using `object-fit: contain` and centered positioning. Square album covers retain their proportions; the wide gift voucher is no longer cropped.
- Center the mobile alphabet labels, remove inherited button padding, and give the first All button a 36px minimum width and flex basis at widths up to 590px.

The patch preserves the existing hero, toolbar, header, Christmas hats, neutral image placeholders, and browse behavior. The more specific image selector overrides the separately injected Shop All module without `!important`.

## Files

- `website/shop-all-presentation-repair-v0.1.0.css`: standalone patch, 493 bytes.
- `before.css`: complete theme baseline, 79,519 bytes.
- `after.css`: complete theme with the appended patch, 80,013 bytes.

## Staging verification

The saved staging theme was read back byte-for-byte. Browser checks at a 360px phone viewport found no page overflow. The 1800 x 720 voucher artwork was fully contained in both the 128px square grid frame and the 86px list frame. All was centered in its 36px button. The alphabet scrolled to Z, Z returned one result, and All restored the 1,446-item index observed during the check. The filter drawer opened and closed normally.

Two records in the reported screenshots also lacked artwork on their native item pages. Their existing neutral placeholders remain; supplying missing catalogue artwork is a separate source-data repair.
