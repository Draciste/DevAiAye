# DevAiAye 0.4.86

- Authenticated `GET` and `HEAD` requests bind the selected document and route
  before dispatch. The image-manifest, sitemap and source-map helpers retain
  that authorization through preparation. Browser requests keep same-origin
  credentials and refuse redirects.
- Bounded local readers reject symbolic links and junctions in artifact paths.
  PNG comparison runs in a worker with a processing deadline, a bounded queue
  and a working-memory estimate. Larger comparisons may require smaller
  regions even within the requested image dimensions.
- DASH evaluates shared ContentComponent metadata once per AdaptationSet.
  Subtitle collection distinguishes standalone WebVTT and TTML from container
  bytes. ISO BMFF subtitle fragments are checked against initialization track
  evidence. Unverified subtitle bytes are retained with an explicit gap.
- Exact text-budget boundaries no longer imply truncation by themselves.
  Resuming traversal with a changed recipe returns an actionable error while
  preserving the original checkpoint and pending operation.
- Portability CI pins both GitHub Actions to verified upstream commits.

See [repository validation](../REPOSITORY_CHECKS.md) for the tested scope.
