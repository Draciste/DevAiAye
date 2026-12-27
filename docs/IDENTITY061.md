# Script identity and mapped logpoints

Use `scriptSources` on the claimed tab. Select one inventory entry and preserve
its `scriptId`, `childSession` (null for the root) and `origin` together. A URL
alone does not identify a script. Inline scripts may share it.

1. Give `resolveMappedLogpoint` those fields, the exact source name, a zero-based
   original line and optionally a column. Use the script's embedded map or pass a
   reviewed map object obtained separately. Check the original source and version.
   An external map is caller evidence. Its digest covers the supplied serialization.
2. Select `coordinateSpace: "script"` (default) for positions relative to the script.
   For an inline script DevAiAye adds the script start line and adds its start
   column only on the first generated line. Use `"resource"` for map positions
   already relative to the resource. Do not shift them a second time.
3. Compare `generatedPositions` with `positions`. Only the latter are placement
   candidates. A missing origin triggers a fresh inventory attempt. If it cannot
   be bound to the same claim, session, document and source, re-inventory.
4. For an authorized placement, pass the same request, its bound origin,
   `documentKey`, `scriptSha256` and `mapSha256` to `setMappedLogpoint` with
   the reviewed expression and required acknowledgement. The page can execute
   the expression at each hit. Read the actual resolved location and event,
   retain the returned handle and use `closeLogpoint` in the original session.

A live element reference also has limited scope. A virtualized element may now
describe a different record. Check its record key and fresh field values before
interacting. A retained reference does not freeze a row.
