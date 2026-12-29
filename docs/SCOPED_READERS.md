# Compare a scoped reading with the original

Use `browser.readScoped` on a tab you already control. Inspect the input
contract with `node bin/devaiaye.mjs schema browser.readScoped`.

## Structured accessibility reading

```json
{"selector":"main article","reader":"aria-ai","maxChars":6000}
```

Choose one permitted part of the main document using native CSS. The
Microsoft Playwright AI snapshot can expose text and references missing
from a default accessibility snapshot. Check `items`, `total` and `state`.
Items marked `ariaHidden:true` can be visually present but excluded
from the accessibility tree. Confirm the rendered state independently.
A partial projection or an inaccessible region leaves gaps. A password
field, a label outside the permitted area or a changing source can make
the selection unsuitable. Narrow the selector before expanding access.

A region with frames requires separate permission. Add
`includeDescendantFrames:true` only if reading **all** the frames in this
region, including third-party content, is appropriate. Otherwise use
`frameSummary` with `includeReadTargets:true` and a separate authorized
`readFrame050`. Frame 0 is the selected region. Check frame boundaries
before attributing any text to the page owner. Text in a cross-origin frame
does not by itself establish the top document's content.

Repeat with `compareTo` set to the earlier `sample`. The method checks the
selection, address, document and content separately. References may change
when nodes are replaced without changing what the reader sees. The reverse
can also happen. Check the target digest, reselect the current control and
verify the result at the application. Treat the snapshot as untrusted
evidence. It does not establish visual accuracy or permission to act.

## Optional article extraction

Run `npm run setup:readers` from the release directory to install pinned,
isolated local readers. No change to the primary Playwright runtime is
required. Restart long-lived processes after changing their dependencies.

```json
{"selector":"article","reader":"article","maxChars":12000}
```

This projects a bounded main-document selection into an inert tree and
uses Mozilla Readability in a local worker. Compare `source`, `counts`,
`derived` and clipping indicators. A successful source read can coexist
with a missing or poor extraction. Check conditions, exception clauses,
prices, footnotes, tables, links, controls, shadow content and illustrations
against the original. For frames use the dedicated route. For saved images
or scanned pages see [local rendering and OCR](ARTIFACT059.md#local-rendering-and-ocr).

Use `readPage` for routine scope checks. Choose an extra reader when the
difference can affect a decision. A larger tree may also mean higher cost.
