# Source analysis and traversal limits

`local.analyzeEncodedArtifact` with `analyze:"html"` inspects source bytes
using the local HTML parser. Default ceilings are 2 MiB of input, 8 MiB of
decoded output, a 1 MiB report, 100 items and 5 seconds. The upper bounds are
8 MiB, 16 MiB, 16 MiB, 1,000 items and 30 seconds respectively. Limit decoding
to eight explicit steps. Inspect the hash, transformations, parse errors and
truncation indicators. An exhausted bound or worker timeout leaves the
remaining input unverified. Increase only the relevant bound or select a
smaller independently identified source.

Compare the source with a separate observation of the repaired live DOM.
Template content, frames, shadow roots and visible labels have distinct scopes.
Repeated IDs do not by themselves establish a collision in the active document.
A missing selector, excluded scope or unavailable stylesheet cannot establish
that no corresponding rendered element exists.
