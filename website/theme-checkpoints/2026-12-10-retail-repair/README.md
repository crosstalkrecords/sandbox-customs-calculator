# Retail repair and native turntable launch — 10 December 2026

This checkpoint records the active-theme source copied after save and reload, associated CMS changes, native shipping policy settings and the completed browser verification. The website changes were already live before this source checkpoint. It does not require a deployment or merge to take effect.

## Changes

The ticker announces **FREE WORLDWIDE SHIPPING OVER A$150** and includes **Est. Leichhardt 2022**. The user accepted automatic free shipping for launch because Common Ground has no native shipping-only coupon rule. All three regional policies have a threshold of A$150. Eligibility is strictly above A$150, including turntables. No coupon was created or advertised.

The homepage’s orphan Compare turntables native CMS button was removed from article 7. The normal Turntables navigation remains. The mobile homepage was checked at 360px with no horizontal overflow, no orphan button and the small corner Santa hats visually confirmed.

The voucher editor now uses Recipient text and Sender text labels, a short helper, compact controls and clearer borders. Clearing either field removes its printed text. Personalization remains a printable preview; it is not passed into the native order or voucher email.

Shop All loads immutable RC10. Ordinary successful and unchanged refreshes stay quiet. Relevant changes while browsing use a compact update control and preserve the selected filters, sort, view, loaded count and visible position. A failed refresh keeps saved results and says the live stock could not be checked. The original 1,441-row embedded seed and timestamp were preserved.

## Native turntables

| Model | Native product | Price | Published stock |
| --- | --- | ---: | ---: |
| AT-LP60X Black | 6579971905 | A$319 | 1 |
| AT-LPW40WN Walnut | 1678247042 | A$699 | 2 |
| AT-LP120XBT-USB Black | 1678248048 | A$829 | 1 |

These were existing drafts, not duplicate products. Their descriptions were updated and user-confirmed stock was published with tracking enabled. Native admin stock and prices were read back. All three public product pages showed the correct price and Add to basket control. A real LP120XBT-USB addition to the native basket succeeded.

Article 53 now shows each price and an **Order [model]** link to its native product page. Common Ground strips classes and ARIA labels from its internal router links, so the button styling targets the existing internal product href and the visible link text names the model. All three mobile order links were approximately 48.39px tall.

## Shipping policies and boundary checks

The public Shipping page is rendered from **Preferences → Legal → shipping policy**. The `cms/native-shipping-policy-*` files are the relevant before/after content, and the updated offer was verified publicly. Article 17 was a separate legacy shipping article containing an iframe; it was also replaced with readable shipping content, but is not the public Shipping route.

An Australian mixed basket of A$1,069 including the LP120XBT-USB received A$0 shipping and reached the native payment choices: Card, Afterpay, Klarna and PayPal. New Zealand and United Kingdom quotes for that basket also showed A$0 shipping. The turntable's configured weight is 12,000g and the mixed basket exceeds 12kg; these are product weight estimates, not measured packed weights. No exact inferred mixed-basket weight is claimed.

A separate basket totaling **exactly A$150**, containing two records with directly verified configured weights of 460g and 230g, correctly remained in paid shipping:

| Destination | Shipping |
| --- | ---: |
| Australia | A$15 |
| New Zealand | A$29 |
| United Kingdom | A$55 |

The UK checkout initially showed no option after a direct reload following a basket edit; resubmitting the address recalculated the correct A$55 option. New Zealand's missing option at 690g persisted and exposed a genuine configuration gap. Nine source-backed paid bands were added from 600g through 5,000g, and the same native checkout then quoted A$29. All bands and the unchanged lower bands are recorded structurally in `shipping-policies.json`. The added New Zealand bands use [Australia Post’s Rates Determination](https://auspost.com.au/content/dam/auspost_corp/media/documents/australia-post-rates-determination.pdf?fm=search-organic), effective 1 September 2026, Table 37 on PDF page 43. The existing A$25 band through 599g was retained.

## Gift vouchers

The native gift-code generator was visually enabled with no expiry; its configuration was not changed. A custom checkbox's DOM `checked` value did not represent its visible selected state and was not used to claim the generator was disabled. No code prefix is included in this checkpoint.

A real A$25 voucher alone reached native payment with N/A / A$0 shipping and a Card option. The voucher price was also verified in the basket. No charge, voucher-code generation, email delivery or redemption was performed.

## Verification

The active before CSS and JS exactly match the previous baseline. The saved after CSS matches the prepared candidate exactly. Native save only expanded the two-entry voucher-label array and removed the final newline in JS. Exact comparison confirmed no semantic change; the saved JS passes `node --check`. Three existing voucher regression tests pass against the saved before/after sources included here. Ten RC10 module tests were passed in the immutable RC10 source commit.

The live catalogue scan returned 1,448 items at the time of checking. A turntable search returned three products; price sort ordered them A$319, A$699 and A$829. List view and navigation to the native LP60X product worked, and the ordinary refresh notice remained hidden.

The mobile voucher form was checked at 360px without overflow; typing updated the artwork and clearing recipient/sender removed the printed text. The original basket was restored to its two records and A$240 subtotal, with all test items removed.

## Remaining limits

- No order or payment was submitted. Settlement, order-confirmation delivery, gift-code issuance and redemption are not verified.
- Paid shipping caps remain for subtotals of A$150 or less: Australia 4,999g, New Zealand 5,000g and other configured destinations 1,500g. Larger low-value orders need an individual quote; this is not an all-weights automated shipping claim.
- Manual unpaid order mode remains off because enabling it changes paid-order stock locking.
- Existing configured weights are estimates and should be replaced with measured packed weights for carrier costing.

## Files and rollback

`before.css` / `before.js` are exact active-theme backups. `after.css` / `after.js` are exact post-save readbacks. The CMS subdirectory contains the removed homepage block and before/after turntable and shipping content. Restore only the relevant source after checking for newer work.

The manifest contains hashes and verification provenance. `verification.json` records sanitized browser outcomes; `shipping-policies.json` records rates without copying admin AX snapshots. These files exclude customer details, addresses used in checkout tests, credentials and checkout-session links.

Run the voucher checks with:

```sh
node --test tests/voucher-form-refinement.test.cjs
```
