# Connect an authorized browser

1. Start Chrome with the intended profile, and install the official [Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm) in that profile.
2. On first setup, copy the checked-in example to a local `bridge.config.json`. Keep settings and credentials specific to your machine.

   ```sh
   node -e "const fs = require('node:fs'); fs.copyFileSync('bridge.example.json', 'bridge.config.json', fs.constants.COPYFILE_EXCL)"
   ```

3. Use a unique session ID. Select the intended scope in the extension picker when Chrome asks for consent.

   ```sh
   node bin/devaiaye.mjs --session research01 attach --interactive-consent
   node bin/devaiaye.mjs --session research01 tabs
   node bin/devaiaye.mjs --session research01 detach
   ```

For a connection you have already authorized, the official extension can provide a token for reuse. Supply it as `PLAYWRIGHT_MCP_EXTENSION_TOKEN` only to the process that needs it. Keep the value out of command arguments, repository files, logs, and generated artifacts. Follow the [upstream extension setup](https://github.com/microsoft/playwright-mcp#browser-extension) for enrollment and token management.

The pinned Playwright CLI can pass the token to Chrome in local startup arguments
when connecting automatically. Local process diagnostics can therefore include
sensitive connection metadata. Keep that metadata out of logs and reports.
Use `--interactive-consent` when you want the ordinary extension picker for
this connection. DevAiAye omits the automatic token on that path.

Use the same session ID and state root throughout an operation. Before replaying an interrupted operation, check its actual effect on the original tab and connection. Close only tabs owned by your task. Detach and Chrome's visible tab group state are separate observations.
