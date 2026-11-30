# DevAiAye 0.4.96

- Standard setup installs Lighthouse and a pinned local FFmpeg/ffprobe pair.
  The installer checks media archive digests and validates the two executables
  before publishing them inside the checkout.
- Media inspection resolves that pair by default and accepts existing explicit
  tool overrides. Version diagnostics report Lighthouse and media tool presence.
- Setup reuses the same media build on subsequent runs. Audits and media work
  remain on demand.
