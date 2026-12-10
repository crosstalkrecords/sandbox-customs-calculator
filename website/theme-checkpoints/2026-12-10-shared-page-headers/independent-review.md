# Independent candidate review — 10 December 2026

## Reviewed candidate

Reviewed against `header-route-audit.md`, public article markup and embedded styles, and the recovered prior theme.

| File | Bytes | SHA-256 at review |
| --- | ---: | --- |
| `layout/theme-candidate.css` | 82361 | `996961bc542c3f753f30714e0c8a58e1151edf6e6ecbabb150ab62051bf35ffb` |
| `layout/shared-page-headers.css` | 11321 | `03e6b8af5d84b52781cb2a0ff5336e754d53cccbc04bafbc3e41b560c9869555` |

## Finding requiring a correction

The first staged candidate produced matching 1068×420px frames on About, Customs, Turntables and Shipping, but Shipping's title had **0px left inset**, compared with **62px** on the other three. The browser metrics validator caught this.

The common frame selector uses `:is(...)`, which takes the specificity of its most specific legacy selector. Its `padding: 0 !important` therefore outranked the apparently later Shipping `padding` override. This was a real CSS cascade defect despite matching frame dimensions.

The CSS agent corrected it by making the winning common frame declaration `padding: var(--xt-page-header-frame-padding, 0) !important` and setting the variable on Shipping to `var(--xt-page-header-inset)`. The reviewed hashes above include that correction. The source change resolves the cascade conflict; the staged and published captures still need to confirm the resulting inset.

## Coverage and resets checked

- All ten image-header routes in the audit are covered.
- Native article-row gutters and constrained wrapper widths are addressed, including Shop All's different full-width row.
- Width, max width, minimum width, explicit/minimum height, aspect ratio, negative top margins, horizontal positioning and old centring transforms are reset.
- About and Customs' div titles are targeted explicitly. Customs' first div remains the eyebrow and second div remains the main title.
- Merch's copy minimum height is reset as well as the hero's height.
- Japanese's legacy breakout transform is reset. Its italic/script title styling is reset by the shared font shorthand.
- Shipping's existing photograph and gradient pseudo-elements remain; the eyebrow remains `h1::before`.
- Shared title size, family, weight, line height, letter spacing, copy inset and corner radius apply at one mobile breakpoint.
- Legacy shared header blocks were removed from the candidate rather than left competing with the new ownership rules.

## Scope and collateral effects

The new rules are scoped to the ten named image-header families. They do not target the homepage brand image, voucher preview, Contact Us details/map, native Japanese collection browser, product galleries, search/catalogue or transactional pages.

The first-embed structural adapters match one intended header embed on the current About and Customs markup. About has one embed; Customs has two, but only the header embed is the first child of its column. Future markup changes should be checked against the route contract because these adapters are less explicit than dedicated semantic classes.

The wrapper rules also align the width of content owned by those page wrappers. This is part of removing their conflicting inherited gutters; they do not restyle product-card selectors or transactional controls.

Hero bottom margins and following-content spacing remain route-specific. The observed 26px versus28px header-bottom margins are preserved by the parent agent's scope decision; they are not failures of the shared image frame or its gap below navigation.

The candidate also reserves38px for the existing ticker until its DOM insertion. Root confirmed `#content` is a direct child of `#app`, matching the scoped selector. The reservation disappears when `#xt-store-ticker` is present. Settled metrics do not prove absence of initial layout shift; that requires the separate first-load observation retained in the contract.

## Regression gate delivered

`validate-header-metrics.py` validates captured DOM geometry against `header-consistency-contract.json`. It does not inspect CSS to derive expected results. It requires the ten routes at matched desktop and phone viewports, plus grid/list captures for four browse routes. It checks frame and title consistency, chrome gap, containment, horizontal overflow and grid/list invariants. When present, it also checks the captured global header and content-shell geometry.

The validator's positive synthetic set has28 captures. Ten independently mutated regressions were rejected, including a narrow frame, oversized title, wrong gap, Shipping's zero inset, document overflow, title clipping, list-induced navigation resize, mismatched viewport and unsettled scroll. `validator-selfcheck.json` explicitly labels this as validator self-check evidence, not live website validation.

At this review point the live evidence file is incomplete. A partial validation failure is expected until all route/state/device rows are captured; this review does not claim publication or a completed numerical gate.

## Subsequent staged validation

After the Shipping correction and complete recaptures, `staged-metrics.json` contains28 settled samples:14 desktop and14 phone captures, covering all ten routes plus both grid/list states on four browse routes. `staged-validation.json` reports a complete **PASS** with no errors or warnings.

| Measured property | Desktop: inner1363×936, document1348px | Phone: inner375×667, document360px |
| --- | ---: | ---: |
| Hero width × height, every route | 1068×420px | 328×300px |
| Left position, every route | 140px | 16px |
| Gap after ticker, every route | 24px | 24px |
| Title left inset, every route | 62px | 24px |
| Title font size, every route | 84.924px | 37.8px |
| Corner radius, every route | 18px | 18px |
| Captured navigation height | 136px | 136px |

All16 captured grid/list controls report `aria-pressed="true"`; the validator checks this when `controlPressed` is supplied. A deliberately inactive control is rejected. All28 captures pass title containment, horizontal overflow and scroll-at-top checks, and the grid/list changes preserve header and title geometry.

The final image evidence inspection reports26 fully loaded image-element captures. The two Shipping captures intentionally have no img element because the photograph is a CSS pseudo-element; they require the parent's visual evidence. Three earlier incomplete image captures were replaced by settled captures and are no longer present in the current file. `audit/staged-image-audit.json` records the inspected metrics-file hash.

These results cover the staged theme. Publication/readback and any optional tablet boundary evidence remain separate. Widths320px and1920px were not part of an agreed mandatory matrix and are explicitly optional additional coverage in the contract.

## Expanded staged matrix:56 captures

Root subsequently completed the two additional native-preview sizes. `staged-complete-metrics.json` combines the original28 samples with14 compact and14 medium samples, retaining the source file hashes. `staged-complete-validation.json` reports **PASS:56 captures,4 matched viewport groups**, with no numerical errors or warnings.

| Group | Actual inner viewport | Document width | Hero size on every route | Title inset | Font size |
| --- | --- | ---: | --- | ---: | ---: |
| Phone | 375×667 | 360px | 328×300px | 24px | 37.8px |
| Compact | 640×824 | 625px | 593×300px | 24px | 52px |
| Medium | 905×824 | 890px | 858×420px | 40.9375px | 56.07px |
| Desktop | 1363×936 | 1348px | 1068×420px | 62px | 84.924px |

All four groups retain24px after the ticker and18px corner radii. Every group covers all ten image-header routes and both grid/list states on the four browse routes. All32 selected controls are active. All52 image-element captures are complete with positive natural widths; the remaining four captures are the documented Shipping pseudo-element cases. The source-hashed image audit is `audit/staged-complete-image-audit.json`.

The contract now requires these four measured groups for `inactive-theme`. For `published`, it explicitly requires the desktop/phone subset of28 captures, without claiming56 published measurements. Validator output names the environment and required groups. It rejects an incomplete28-row staged set and rejects attempts to override an already declared evidence environment from the CLI.

No further optional width expansion is required. The broader source-level breakpoints are exercised by the actual compact and medium previews; unmeasured320px,768px and1920px suggestions remain clearly separate from the completed matrix.

No candidate CSS, live theme or settings were changed by this reviewer. The reviewer created audit/validator artifacts and updated the draft route contract's measured viewport metadata and optional boundary classification at the parent's request.
