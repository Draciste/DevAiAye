# Screenshots, display modes and responsive tests — 0.4.11

Use the catalogue for exact schemas. These are optional operations; no screenshots,
resizing, mobile emulation or display picker are started during normal discovery.

## Screenshot surfaces

For input tied to a screenshot, use the `visualInput` receipt from a compatible
viewport or clip capture. See [screenshot-bound pointer input](CUA_INSPIRED084.md#screenshot-bound-pointer-input).

`captureParityVisual(tabId, options)` supports:

- `mode:"viewport"` (default): visible page viewport, excluding browser toolbars.
- `mode:"fullPage"`: current scrollable page, including offscreen rendered content.
- `mode:"element", selector:"…"`: one element, including Playwright scroll-into-view.
- `mode:"clip", clip:{x,y,width,height}`: rectangle inside the visible viewport,
  expressed in CSS pixels even when the current document is scrolled.

Choose `scale:"css"` for one image pixel per CSS pixel, or `scale:"device"` for
device pixel ratio (the existing default). Output is PNG in an explicit new local
file, with dimensions, hash and environment metadata. Mask selectors, caret and
animation settings remain supported. Full-page and budgets above 16 million
pixels require `acknowledgeCost:true`; this is a caller option, not a repeated
human approval. Upper capture limits are 64 million pixels and 16 MiB PNG.
Actual browser allocation can exceed the resulting compressed image size.
Known pixel rejections are reported as `CAPTURE_PIXEL_LIMIT`; the
diagnostic records dimensions and whether capture had started. A completed
capture over the byte limit returns `CAPTURE_BYTE_LIMIT`. Neither case
publishes a PNG. A transport interruption still carries uncertain outcome
information and merits reconciliation before repeating.

When Chromium reports an empty frame during `captureVisual` or
`captureParityVisual`, DevAiAye returns `CAPTURE_FRAME_UNAVAILABLE`. No image
was published. The cause is still unknown. Scrolling or animation may have
changed, so the tool does not repeat the capture automatically. Recheck the
same tab, document and geometry, look for dialogs, and allow the renderer to
paint before requesting a fresh capture. Focus alone cannot prove readiness.

```json
{"method":"captureParityVisual","options":{"output":"/new/viewport.png","mode":"viewport","scale":"css"}}
```

```json
{"method":"captureParityVisual","options":{"output":"/new/full.png","mode":"fullPage","scale":"css","acknowledgeCost":true}}
```

```json
{"method":"captureParityVisual","options":{"output":"/new/large-budget.png","scale":"css","maxPixels":40000000,"acknowledgeCost":true}}
```

The pixel budget is a ceiling. Select the intended viewport/profile separately
and verify the returned dimensions when the task needs a particular size.

Use actual host paths. Full-page is **not** automatic infinite-scroll collection,
lazy-load activation or reconstruction of every virtualized row/nested scroller.
Use existing traversal workflows to deliberately acquire those states. A dynamic
page can change while captured; this is a point-in-time image, not a frozen site.

`captureBrowserWindow` is a separate opt-in screen-sharing path. It can include
address bar, tabs and decorations when the chosen OS/browser surface provides
them. It requires the actual window picker and may require OS permission; it
does not silently acquire desktop pixels. The scoped Playwright Page provider
reports the missing window identity and activation capabilities before opening
the helper or requesting window sharing. Use `captureVisual` for page content
or an authorized native window observation for the Chrome interface.

## Display size versus mobile behavior

`displayProfiles()` returns the small preset list. `setDisplayProfile` accepts a
preset or custom CSS width/height, DPR, portrait/landscape orientation, desktop or
mobile mode, and independent touch control. Presets cover small/medium/large
mobile sizes, tablet, laptop, HD, FHD, QHD, 4K and **8K 7680×4320**. These do not
resize the OS window, change the physical monitor or create a physical phone.
Mobile behavior also depends on the document viewport meta tag.

An optional explicit `userAgent` can test server/browser branching; no invented
device/Chrome version is supplied automatically. Switching to desktop while
retaining a managed UA override does not magically reset that UA. Restore the
handle to clear managed overrides. Changes to UA do not retroactively replace
already-loaded server content; reload only when independently appropriate.

Display mutations use owned tabs and the environment generation, lock and journal.
For `setDisplayProfile`, pass `acknowledge:true`, `acknowledgeReset:true` and the
current `expectedDocument`. For `testResponsive`, supply the two acknowledgements.
The sweep samples its starting document and binds each profile change to it.
Retain the returned handle. Sequential changes use `replaceHandle`. A stored
owned generation can be recovered with `restoreEnvironment({tabId,generation}, options)`.
Restoration clears managed overrides to the supported defaults. It cannot infer
previous external settings.
Unknown/partial outcomes retain recovery handles. See `DISPLAY051.md`.

## Responsive sweep

`testResponsive` runs 1–12 explicit profiles sequentially, reads bounded geometry
and caller-selected media queries/landmarks, optionally saves one screenshot per
profile, then resets managed overrides in `finally`. No parallel 8K renderers.

```json
{"method":"testResponsive","options":{"profiles":[{"preset":"mobile"},{"width":767,"height":900},{"width":768,"height":900},{"width":769,"height":900},{"preset":"fhd"}],"checks":[{"selector":"main","mustFit":true},{"selector":"nav","required":false}],"queries":["(max-width:768px)","(pointer:coarse)"],"screenshots":{"directory":"/new/responsive","mode":"viewport"},"acknowledge":true,"acknowledgeReset":true}}
```

Use widths just below/at/above a known breakpoint; do not assume every site has
the same breakpoints. Optional `ready` is a site-specific selector; `settleMs` is
a small stabilization delay, not proof that all async work finished. Checks report
missing/ambiguous/hidden or horizontally out-of-bounds landmarks, page overflow,
bounded overflow candidates, media-query matches and small-target geometry hints.
`required:false` permits an absent element; it does not declare a hidden element
correct. Interpret intended mobile navigation explicitly.

A completed run can include failed landmarks. Check `assessment.landmarks`
and `summary.landmarkIssues` for the specific selectors and profiles.
`assessment.measuredAll` describes measurement coverage. Check viewport
restoration separately.

These observations concern the main light DOM. They are not complete accessibility
certification, occlusion checking, content correctness or layout inspection inside
every frame/shadow root. Intentional horizontal scrollers/offscreen panels can be
reported as candidates. `state:completed` means the requested measurements ran,
not that the page has no bugs. Inspect summary and per-profile findings. A failed
reset returns a remaining handle; do not silently continue with unknown overrides.

Existing `environmentScenario` can separately exercise color scheme, contrast,
reduced motion, locale, timezone, CPU and network conditions. Existing visual
comparison tools can compare saved captures under matching environments; pixel
differences alone are not usability failures. Retain efficient targeted checks and
explicit full screenshots when needed.

Sources: [Playwright screenshots](https://playwright.dev/docs/api/class-page#page-screenshot),
[Playwright emulation](https://playwright.dev/docs/emulation),
[Chrome device-mode limits](https://developer.chrome.com/docs/devtools/device-mode).
