# DevAiAye 0.5.4

- Scoped reads report excluded representations explicitly. Timed and workflow
  reads carry incomplete results through dependency decisions and checkpoints.
  An acquired empty result remains usable. A workflow can explicitly accept a
  partial read.
- Grid and listbox pages distinguish omitted eligible rows, an incomplete page,
  and a safe continuation. Apply suggested bound adjustments to retry the same
  page before advancing. Guarded cursors report their structural scope and
  detect changes to active references and label attributes. Start paging again
  if you have a cursor from an earlier release.
- Structured control URLs and visual-source candidate URLs are returned whole
  within budget or listed in the item's `omittedFields`. Child-frame reads
  reject ambiguous CSS selections. Selector syntax errors identify the affected
  input when the route can determine it.
- Active listbox references resolve using the original ID. Ambiguous references
  report their match count. An opt-in `textBlocks` read keeps nearby navigation
  labels and text blocks distinct. Related context distinguishes declared names
  and resolved reference text from the separate browser ARIA snapshot.
- Canvas CSS geometry and backing dimensions are available separately from
  pixel capture and observed resource evidence.
- Generated MCP handle examples describe how to bind the actual live handle.
  Provider metadata points to published guides. The distributed `npm test`
  command runs package smoke tests, while a source checkout runs the full suite.

See the [field workflows](../FIELD100.md),
[continuation guide](../READINESS084.md) and
[repository checks](../REPOSITORY_CHECKS.md).
