# Capture constraint hints 058

The target subtree and up to 32 light-DOM ancestors have separate evidence.
Ancestor inline event names are in `ancestry.handlers`, and each print hint
includes `ancestorMatches`. `budgetMs` sets the cooperative per-phase
renderer budget, 250 ms by default. Check `feedback`, `state` and
`coverage.truncated` before using the counts. See [passive page safety](SAFETY108.md).

`tools/browser-capture058.mjs` exports `browserCapture058Runtime`, `browserCapture058Methods` and `browserCapture058Schemas`. The method and schema are integrated into BrowserAccess, the developer dispatcher and catalogue. A claimed tab is required, and source identity and lease continuity are checked around the evaluation.

```js
await client.inspectCaptureConstraints(tabId, {
  scope: 'article', maxNodes: 500, maxItems: 50,
  maxStylesheets: 50, maxRules: 1000, maxDepth: 8
});
```

Scope must match exactly one element, defaults to `body` and is at most 512 characters. Limits: nodes 1–5000, output items 1–200, document stylesheets 1–200, CSS rules 1–10000, nested rule depth 1–32. A node cap reached exactly is conservatively marked truncated. Optional `rootOnly: true` visits only the scope root; default remains the subtree. `dom.items` contains only visited elements with relevant hints; `matched` includes omitted items. The DOM walk includes the scope root and its light-DOM descendants, not ancestors, frames or shadow roots. It reports a small allowlist of computed user-select, prefixed user-select, user-drag and touch-callout values, the names of present inline event attributes, canvas presence, and media metadata. It does not return handler code, text, field values, media URLs or keys. CSS and attributes may be legitimate, inherited, overridden, or ineffective; presence does not show an event was cancelled or a copy/save action blocked. Registered listeners are not enumerated here; use `inspectEventInterference` for its separately documented bounded-target listener hints.

The CSSOM walk includes document sheets, document adopted sheets and bounded accessible imports, without fetching. It returns property names, narrow declaration-effect booleans and the count of scanned target elements matching each selector. Selector strings and arbitrary CSS values are not returned; invalid, unavailable and unsupported selectors report `selectorUnavailable`. Counts are limited to visited targets, not all matching page elements. `disabled` and `notPrintMentioned` are hints; print mentions and negations are lexical. Conditions, cascade, layers, variables and custom properties are not evaluated. A selector match is not evidence of effective print styles or a block. Rules applying to print without mentioning it are outside this search. Disabled sheets are counted. Open shadow roots observed among scanned targets are counted but excluded, as are frames; their presence makes CSS coverage partial. Inaccessible sheets/groups, skipped imports, depth, sheet, rule and output limits and incomplete target scans are signaled by `printCSS.partial` and counters. Browser-prototype tampering may limit results. Output caps do not bound browser-internal style calculation or selector processing.

`displayCapturePolicy` reads the current document's Permissions Policy when supported. It relates to `getDisplayMedia` and does not establish that the user granted capture or that OS screenshots are blocked. Media flags indicate a browser control or feature hint, and MediaKeys presence is metadata: neither proves DRM enforcement, protected playback, or screenshot blocking. No clipboard, capture, screenshot, download, printing, permission request, input, bypass, listener modification or network operation is initiated. Rendering/style reads can trigger layout, and scripts may continue operating. Results and main-world APIs are untrusted; an identity check is not an atomic snapshot.

Primary references: [MDN printing](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing), [MDN media queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media), [MDN user-select](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/user-select), [MDN copy event](https://developer.mozilla.org/en-US/docs/Web/API/Element/copy_event), [MDN Screen Capture API](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Capture_API), [MDN video controls](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/video), [MDN mediaKeys](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/mediaKeys), and [MDN picture-in-picture hint](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/disablePictureInPicture).

Designed for the existing portable Node/desktop Chrome contract. Synthetic tests exercise limits, inaccessible CSSOM, conditional print hints and non-inference of screenshot blocking. Initial module development used synthetic checks; parent integration and actual Windows Chrome receipts are recorded in AUDIT058_VERIFICATION.json. Other platforms have not been requalified for 0.4.17.

0.4.18 additions have synthetic tests only; earlier Windows receipts do not qualify them. Passive inspection does not emulate print, invoke print callbacks, or inspect a print artifact.

Pseudo-element-like selectors cannot be resolved by Element.matches here; their target match is unknown and the CSS diagnosis stays partial. This includes conservative lexical detection, not a complete selector parser.
