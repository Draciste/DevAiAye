# Offline artifact inspection (component 059)

Test commands here require a full development checkout; tests are not shipped in
the runtime package.

`inspectBrowserArtifact(request)` is exported from `tools/artifact-inspect059.mjs`, along with `artifact059Schemas` and `artifact059Dispatch`. The catalogue lists `local.inspectBrowserArtifact`. Run `devaiaye parity inspectBrowserArtifact --request-file inspection.json`, or call MCP `devaiaye_artifact` with `method: "inspectBrowserArtifact"` and the same request object. The request selects an absolute local regular-file path and `kind: 'font' | 'pdf' | 'pdf-text' | 'script' | 'html' | 'oai-pmh' | 'fingerprint'`. `auto` identifies supported binary signatures only. Optional `sourceType` selects JavaScript script/module grammar. Defaults/caps: input 2 MiB / 8 MiB, serialized result output 256 KiB / 1 MiB, items 100 / 1000, worker deadline 5 / 30 seconds. The budget starts before opening the file. Synchronous OS and pending filesystem operations can still outlast it. The parser receives the remaining time. Fingerprinting accepts up to 128 MiB with an explicit input budget. Requests outside the schema and oversized results fail. Files are read once through the same handle, bounded, hashed, and checked for size and modification metadata before and after reading. An analysis failure does not produce a derived artifact.

The worker uses pinned local Acorn, parse5 and Mozilla PDF.js; no installation, browser, explicit network request, font installation, input execution or output file is involved. Windows UNC/device paths are rejected; a mapped network drive or network-backed mount cannot be identified portably by this component, so select a genuinely local path. Worker heap and deadline caps are defensive resource guards, not an OS sandbox. File contents and derived metadata remain untrusted. Hash and absolute path identify the selected input and can themselves be sensitive. The metadata modes omit source bodies. Explicit text and record retrieval can return sensitive content. Offsets for HTML and JavaScript are UTF-16 code units; PDF and font offsets are bytes.

* SFNT/WOFF: checks bounded directory entries and reports cmap subtable formats and GSUB lookup types when their tables are directly readable. Compressed WOFF tables are unsupported, as are WOFF2 and font collections. Table and offset structure is only partially checked. This does not establish mappings, display, authenticity, benignness or malice.
* PDF (`pdf`): reports byte-level occurrences of selected token-like patterns, including encryption, permission dictionary entries, text operators, ToUnicode and viewer preferences. Matches can occur inside strings, comments or streams; compressed/encrypted/incremental objects, indirect values and actual permissions are not interpreted. Missing matches do not prove absent content or permission, and no rendering or decryption is performed.
* JavaScript: parses selected Acorn grammar and reports bounded syntactic candidates for event registration/assignment, cancellation, clipboard/write, debugger, console clearing, timing and property/prototype APIs. No runtime binding, behavior, efficacy or intention is established. Dynamic syntax, unsupported grammar, minification and aliases limit coverage. No deobfuscation or execution occurs.
* HTML: parse5 source parsing supplies recovery/structure counts; simple instruction-like English text and source-level hidden-ancestor hints are metadata only. They do not prove malicious instructions, live DOM visibility, CSS effects or accessibility exposure. Matches may be quotations or harmless examples.

For maintained checks run `npm test` from the checkout. Local synthetic fixtures are not proof of live browser, PDF viewer or font-renderer behavior.

Release 0.4.19 corrects lexical PDF candidate boundaries and byte offsets. Parsers load only for their chosen format; dedicated owned bytes transfer to the worker after hashing. These changes have no measured speedup claim.

## Read the original PDF

Use `catalog --recipe read-pdf-text`. A response header, a local PDF signature
and the actual contents of a page answer three different questions.

1. Reuse an authorized original or acquire it through the reviewed download
   route. Do not print a browser viewer as a substitute. Retain the source URL
   and download receipt separately. Neither proves which local file was saved.
2. Select that local file by absolute path. Request `kind:"fingerprint"` and
   compare `source.sha256` with the independent download or source evidence.
   A matching digest binds the next read to the same bytes. It cannot certify
   that the source is authoritative.
3. Pass the same path, `expectedSha256`, `kind:"pdf-text"` and a one-based
   `page` (default 1) to `local.inspectBrowserArtifact`. A changed input is
   rejected with `ARTIFACT_IDENTITY_MISMATCH`. Verify `source`, `analysis.page`,
   `analysis.pages` and `analysis.state` before using `analysis.text`.

`text-observed` means embedded text on that page in extraction order. Hidden
text, columns, images, overlays and handwriting may differ from the rendering.
`partial` means an item or output bound interrupted extraction. `unread` covers
cases including no extractable text, permission limits, password prompts and
an unavailable reader. An execution error also leaves the page unverified.
When the reader reports document permissions, it must confirm copying is
allowed before extracting any text. Printing permission alone gives
`copy-permission-unavailable`. A document requiring a password gives
`password-required`. In both cases the text remains `null`.

`maxOutputBytes` covers the complete result, including the escaped file
path and the source digest. A partial response retains only whole text
items. It can contain zero items when even the first item does not fit.
If the metadata alone exceeds the limit, expect `ANALYSIS_REJECTED`.

The default budget for `pdf-text` is 24 seconds to allow for a cold start of
PDF.js. Other modes default to 5 seconds. An explicit `timeoutMs` from 100
to 30000 takes precedence, including a shorter deadline. This covers the read,
worker startup and result check. `ANALYSIS_DEADLINE` does not prove that the
page was empty. Before retrying, keep the same expected digest and page.

Keep the file digest and page number with any subsequent result. For a scan,
use an authorized local renderer and OCR on that specific page, then check
the result against its pixels. The reader does not launch OCR or download
resources. Do not supply passwords in requests.
