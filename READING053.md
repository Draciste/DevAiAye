# Opt-in reading representation filter

`reading053Methods.readingSession` and `createReading053` in `tools/browser-reading053.mjs` are in-memory library helpers for a single caller's task; they are not CLI or MCP commands. They delegate acquisition to the existing `BrowserAccess.extract`; they do not change the DOM or existing read routes. They reduce the returned representation only, not browser extraction cost. Up to 64 rules are retained by default, at most 256 when explicitly configured; expired and suspended rules occupy a slot until removed/reset. A SHA-256 digest of each baseline row is retained rather than its full text.

With an already connected and claimed `BrowserAccess` instance (`browser`), this is an executable library pattern. The selectors and attributes are examples: inspect the actual site first and substitute observed, stable values. The selected view node must be unique within the scope and its two attributes must be maintained by the application as the active view and meaningful revision.

```js
const reading = browser.readingSession(tabId, {
  recipe: {
    scope: '#surface', rowSelector: '[data-row-id]', maxRows: 100,
    fields: {key: {kind: 'attr', attribute: 'data-row-id'}, text: {kind: 'text'}},
    stableKey: 'key'
  },
  viewWitness: {
    scope: 'body', selector: '#surface',
    view: {kind: 'attr', attribute: 'data-view'},
    revision: {kind: 'attr', attribute: 'data-revision'}
  },
  limits: {maxChars: 30000, maxBytes: 131072}, maxRules: 64
});
const rule = await reading.add({key: 'nav-1', protectedKeys: ['post-1'],
  purpose: 'Repeated navigation', caller: 'research task', ttlMs: 600000});
const compact = await reading.read();
const fullCurrentExtract = await reading.read({bypass: true});
reading.remove(rule.id);
```

The adapter checks the claimed session and lease around a single main-frame evaluation for each witness; it checks the witness before and after the requested extract. It requires exactly one scope and one witness element. A witness field may also be `{kind:'text'}` (whole root text, bounded to 512 characters and 10,000 visited nodes); both fields must be nonempty, at most 512 characters. Browser-native selector evaluation cannot be interrupted by the node budget. Each reading performs two witness calls and one extraction, with no atomicity claim across calls. The example works independently of registry changes.

Use a deliberately inspected, bounded row representation and caller-defined protected content. For example, provide `readExtract: () => browser.extract(tabId, {scope: '...', rowSelector: '...', fields: {key: {kind:'attr', attribute:'data-id'}, text:{kind:'text'}}, stableKey:'key', maxRows:100})`. Each row must have unique nonempty `key` and `_key` and whole-row `text`, and the whole extract must complete without truncation. Pick row selectors so each desired content unit is represented. Existing extractor coverage, limits and hidden-text behavior still apply. Protect at least one known content row by its key. Add a rule explicitly with `{key, protectedKeys, purpose, caller, ttlMs}` (maximum one hour); `read()` returns the extract envelope and a visible rule/omission summary. `read({bypass:true})` gives an unfiltered current extract, `list()`, `remove(id)`, and `reset()` manage rules.

The required asynchronous `witness()` must freshly return nonempty string fields `{session, tab, document, view, revision}` both before and after every extract. `document` must match the extract's document identity. `view` and `revision` must reflect the actual inspected task surface and its meaningful changes, including same-URL SPA transitions; a URL or an invented constant alone is insufficient. If a reliable witness is unavailable, return null and filtering is suspended. Caller must monitor transitions: an unseen away-and-back transition between observations cannot be detected. A suspended or expired rule never resumes automatically; inspect and add a new rule.

Each suppression candidate's digest is compared to the original whole extracted row. Changed or missing rows, missing protected rows, text containment overlap, incomplete extraction, duplicate IDs or changed/unknown witness suspend suppression. This does not establish that rows are DOM-disjoint or classify comments. The caller must inspect the selected scope and ensure the row's whole extracted text covers protected descendants; images, links, attributes and empty-text content may not be represented by `text`. A comment that cannot be observed by this representation cannot be detected. Do not suppress a row where those limitations make content classification uncertain. Server filters, unloaded comments, shadow roots, frames and virtualized content remain outside the extractor's coverage. Use existing full/diagnostic routes as needed.

Designed using portable Node APIs for Windows, Linux and macOS. Automated tests are synthetic and run in the current environment; no live browser or cross-platform test is implied.

Active rules cannot suppress a key protected by another active rule. Expiry is
checked again after asynchronous collection. An unavailable view witness suspends
filtering but still permits an unfiltered extract, including one-shot bypass.
