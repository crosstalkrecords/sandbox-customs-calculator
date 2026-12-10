# Captured header metrics: numerical regression gate

`validate-header-metrics.py` consumes **browser measurements**, not application CSS or source. The adjacent `header-consistency-contract.json` is the route inventory. A successful result means the numerical image-header checks passed for the supplied captures. It does not certify checkout, image quality, navigation behaviour, initial loading shifts or the manual smoke checks listed in the wider contract.

## Run

```bash
python website/validate-header-metrics.py checkpoint/header-metrics.json \
  --contract website/header-consistency-contract.json \
  --environment inactive-theme \
  --report checkpoint/header-validation.json
```

The validator uses only Python's standard library. Exit status is `0` for a complete passing capture set, `1` for a failed or incomplete gate, and `2` for unreadable/invalid input files.

## Capture coverage

- Capture all ten `family: image-hero` routes at every viewport group required for the named environment by `required_viewport_groups_by_environment`.
- Capture `view: grid` and `view: list` on New & Sealed Vinyl, Used Vinyl, Christmas Picks and Shop All. These provide eight captures per viewport; the six other routes use `view: default`. Each complete viewport group contains **14 captures**.
- The staged `inactive-theme` gate now requires **56 captures** across desktop, phone, compact and medium. The `published` gate requires **28 captures** across desktop and phone, explicitly recorded as a published subset. Passing that subset does not claim56 published measurements.
- Set top-level `environment` in the input or pass `--environment`. The default is `inactive-theme`. If both are supplied, they must agree; the CLI will not relabel evidence from one environment as another.
- Contract `automated_metric_states`, if present, defines the views required by this numerical gate. Otherwise a route listing both grid/list states requires both, and other image routes require default.
- Use the same actual `window.innerWidth` **and** `window.innerHeight` for every capture within a device group. Device names match `required_viewports[].name` in the contract.
- `required_viewports[].width` and `.height` are optional fixed targets. If supplied, they mean `window.innerWidth` and `window.innerHeight`. They do not mean `documentElement.clientWidth`, which can be smaller by a scrollbar gutter.
- Captures at additional widths are supported, but every supplied desktop/phone viewport group must be complete. Keep partial boundary-smoke captures in a separate evidence file.
- Scroll to the document top before capturing, and wait until the intended grid/list state and the shared chrome have settled. Capture first-load layout shift separately; do not mix its transient measurements into the settled parity set.
- Use the **same chrome landmark** for every route. Current capture helper uses the bottom of `#xt-store-ticker`. Do not substitute a different element on one page to make gaps agree.

## Input format

Values below illustrate the shape, not recorded production evidence. Rectangles are from `getBoundingClientRect()`. CSS lengths are numeric CSS pixels from `getComputedStyle()`.

```json
{
  "schemaVersion": 1,
  "environment": "inactive-theme",
  "samples": [
    {
      "route": "/about",
      "device": "desktop",
      "view": "default",
      "url": "https://www.crosstalkrecords.com/about",
      "viewport": { "width": 1363, "height": 936 },
      "scrollY": 0,
      "chromeBottom": 213,
      "document": { "clientWidth": 1348, "scrollWidth": 1348 },
      "hero": {
        "x": 140, "y": 237, "width": 1068, "height": 420,
        "radius": [18, 18, 18, 18]
      },
      "title": {
        "x": 202, "y": 470, "width": 601, "height": 88.3,
        "fontFamily": "Georgia, \"Times New Roman\", serif",
        "fontSize": 84.924,
        "fontWeight": "600",
        "lineHeight": 88.321,
        "letterSpacing": -3.82158
      },
      "globalHeader": { "x": 0, "y": 39, "width": 1348, "height": 136 },
      "content": { "x": 74, "y": 213, "width": 1200, "height": 1630 }
    }
  ]
}
```

`hero.radius` is top-left, top-right, bottom-right, bottom-left. Font size, line height and letter spacing must be finite numbers, not strings containing `px`. `fontWeight` may be a computed-style string. All required rectangles must have positive rendered dimensions.

The `title` rectangle must describe the actual main title: About and Customs use a div; Japanese Pressings uses `.xt-jp-hero__accent`; Shipping's h1 includes its eyebrow pseudo-element. Title widths and heights can differ across routes because words and line wrapping differ.

`globalHeader` and `content` are recommended optional fields. When every sample in a group supplies them, the gate also compares navigation geometry and content width/left position. The current capture helper supplies both. Missing shell measurements produce an explicit note rather than pretending they were checked.

Optional `title.contentBounds` uses the same rectangle shape and can contain a DOM Range bounding box for the rendered title text. It is checked for containment in addition to the title element's rectangle. Optional `title.overflow: true` is a failure. This helps detect glyph/content overflow even when the CSS element's box stays within the hero.

For grid/list captures, `controlPressed` should contain the selected control's actual `aria-pressed` attribute. If supplied, it must be the string `"true"`; the gate does not accept a capture merely labelled list while its list control is inactive. All current staged grid/list captures supply this field.

Extra metadata, such as captured image-load details, text, browser/theme revision and screenshot paths, may be retained in each sample. The numerical gate ignores those fields. Exception-page captures produce an explicit excluded-page note; they do not inherit hero dimensions.

## Checks and tolerances

The geometry tolerance comes from `geometry_expectations.max_cross_route_difference_css_px` in the contract, currently **1 CSS px**. Typography permits **0.25 CSS px** for font size, line height and letter spacing; font families and weights must match. Document horizontal overflow permits at most **1 CSS px** for browser rounding.

The gate checks:

1. Complete route and grid/list coverage for every required device set, at matching viewport dimensions.
2. Equal hero width, height and left position; equal gap from the shared chrome; equal four-corner radius.
3. Equal title typography and title left inset. It does not force different words to have the same text-box width or line count.
4. Title containment inside the hero, hero containment inside the document width, and no horizontal document overflow.
5. Grid/list invariance for the same route's hero rectangle, title rectangle, document width and chrome bottom.
6. Navigation rectangle and content-width parity when the recommended shell measurements are supplied.

There are no hardcoded 86px title or 1068px frame assertions. The gate checks the actual shared contract between pages and exposes measured ranges in its JSON report. For example, `84.924px` can be the correct common computed title size when viewport units use a width that excludes the scrollbar gutter. The visual review remains responsible for deciding that the common scale, crops and layout are suitable.

## Known regression caught during development

The initial staged captures had equal 1068×420px hero frames on the first four routes, but Shipping's title inset was **0px** while the other three were **62px**. The validator failed this difference. Independent source review traced it to the common `:is(...)` selector's specificity overriding the narrower Shipping padding rule. This is why matching frame dimensions alone is insufficient.
