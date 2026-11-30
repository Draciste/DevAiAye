# Verify selected text, 0.4.15

`verifyText(tabId, options)` compares one explicitly selected current DOM property to a host-side UTF-8 file or to an expected SHA-256 digest **and both lengths**. `text056Methods` and `text056Schemas` are exported by `tools/browser-text056.mjs`. The selected tab must already have a valid claim. The method is read-only: it does not navigate, submit, fetch a raw URL, or inspect a server. To inspect a raw representation, open it deliberately first and select its actual DOM element.

```js
const result = await browser.verifyText(tabId, {
  source: {selector: '#payload', kind: 'value'}, // value, textContent, or innerText
  expected: {path: 'C:/absolute/path/report.txt'},
  normalization: {lineEndings: 'lf', trailingNewline: 'ignore-one'},
  maxBytes: 2_000_000
});
// result.matched, expected/actual {sha256, chars, bytes}, source, coverage
```

For a digest instead of a file, use `expected: {sha256, chars, bytes}` of the **already normalized** expected text. Characters count Unicode code points (not UTF-16 code units or grapheme clusters); bytes are UTF-8. The default is exact line endings and preserved final newline. `lineEndings:'lf'` converts CRLF and lone CR to LF; `trailingNewline:'ignore-one'` removes at most one terminal CRLF, LF or CR from each side after line-ending normalization. No other whitespace, Unicode or diacritics are normalized.

An expected file must be a regular local file. Select a trusted path without
symbolic links or junctions in its components.

The host opens the absolute file path itself; neither the path nor expected file text is sent to the page. Files must be strict UTF-8 and within `maxBytes`, whose default is 2,000,000 and upper limit 16,000,000. The observed raw page text has the same byte limit; a limit violation fails the operation instead of matching a prefix. Extraction materializes the DOM property in page memory before the bound is checked. Native selectors, `textContent` and `innerText` can be costly. An element must match uniquely in the main document; shadow roots and frames are outside this method. Unpaired UTF-16 surrogates in a DOM string are rejected as `source_invalid_unicode` before UTF-8 encoding; they are not silently replaced with U+FFFD.

When available, page Web Crypto computes the normalized digest, returning only a small summary. If Web Crypto is unavailable or rejects, the bounded complete raw text is transferred to the host for hashing; this fallback is identified by `coverage.hashMethod` and `fullTextTransferred`. Explicit full output or difference also transfers it. Do not equate reduced tool output with measured billed token savings. The page runtime and its APIs are not an independent trust anchor for adversarial content.

For a bounded first difference, use `difference:{acknowledge:true,contextChars:20}` with an expected file. It returns up to 80 code points on each side of the first difference, including potentially sensitive text. With `output:'/absolute/fresh/path.txt'`, a raw current DOM-property UTF-8 artifact is exclusively created using the existing artifact writer; a pre-existing file is never overwritten. The artifact contains the raw observed text, not the normalized comparison representation. SHA-256 and sizes in the result concern normalized text; artifact hash and size concern raw encoded output.

Source document identity, URL and session/claim are checked around acquisition, and the page checks document and URL around its own read. These are multiple observations, not an atomic snapshot or proof that a dynamic application did not change and change back. A match confirms equality of this observed representation under the selected normalization; it does not prove server persistence, provenance, successful publication or a durable result. A separately opened result/raw representation is a separate observation, not a retroactive change to an action journal.

Synthetic tests cover 16k/90k Czech text, diacritics, truncation, CRLF/LF, final newline, invalid local UTF-8, selected property kinds, bounded fallback and explicit artifact/difference. Windows existing Chrome additionally passed an owned long-text fixture and a read-only comparison of an already-published Pastebin raw representation. See AUDIT056_VERIFICATION.json (local project material) for evidence and limits. Portable Node APIs target Linux and macOS; this refinement has not yet been qualified on those platforms.
