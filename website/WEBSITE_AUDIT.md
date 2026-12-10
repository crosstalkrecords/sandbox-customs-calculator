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
