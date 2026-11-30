# DevAiAye 0.4.90

- Typed browser operations use a shared JavaScript argument encoder for data
  embedded in Playwright CLI scripts. JSON containers preserve their data keys
  and strings retain their original values across the script boundary.
- Short and long `run-code` invocations both use a temporary source file. This
  keeps document URLs, dialog text and other encoded values out of child
  process arguments.
- The local media test server resolves routes only from its fixture table.
  The catalogue tests launch fixed stdio MCP fixtures directly.
- Existing operation guards, confirmation receipts and browser capabilities
  continue to apply. See [browser script arguments and transport](../HARDENING066.md#browser-script-arguments-and-transport).
