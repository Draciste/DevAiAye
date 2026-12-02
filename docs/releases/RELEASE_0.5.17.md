# DevAiAye 0.5.17

Local Windows runtime maintenance, 2 December 2026.

- Update the direct Microsoft Playwright Core dependency to 1.65.2 and Sharp to 0.35.6. Refresh compatible transitive dependencies in the shared lockfile and retain platform-specific optional packages.
- On Windows x64, install the pinned BtbN FFmpeg and ffprobe build n9.1-7-gb19b76de55. The installer verifies the archive SHA-256 before extraction.
- The system Chrome connection continues to use the Playwright CLI and extension. The Chrome DevTools MCP fallback follows its own installed version.
