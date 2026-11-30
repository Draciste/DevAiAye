# Data boundaries, failure recovery and value context

These controls protect the normal library/CLI/MCP boundaries and selected parsers.
They are resource/representation contracts, not a proof that Chrome, Node, native
code or the OS cannot fail. Defaults remain bounded; fuller inspection is available
through explicit scopes, paging, artifacts and supported per-operation budgets.
No automatic replay or guessed data conversion is introduced.

## Input, output and resource contracts

- Shared `data-boundary066.mjs` uses iterative traversal/serialization for inert
  JSON data: no custom getters or `toJSON`, recursive call stack or implicit object
  casts. Cycles, unsupported types/prototypes, nonfinite numbers, malformed Unicode
  and structural/byte limits fail explicitly. Optional undefined object fields are
  omitted; undefined array entries become null, as in ordinary JSON. Number -0 has
  ordinary JSON serialization semantics. Direct JS numbers may already be rounded.
- Text preflight bounds depth and a conservative token count before `JSON.parse`;
  the parsed tree is checked again. Duplicate keys (including escaped equivalents)
  and numeric magnitudes outside the safe integer range are rejected before silent
  integer rounding, including decimal/exponent spellings. For exact large values,
  preserve the original string/artifact. This is not arbitrary-precision arithmetic
  or a guarantee of exact binary representation of decimal fractions.
- Default inert input: 16 MiB, 200,000 nodes, depth 64. Supported helper ceilings:
  128 MiB, 2,000,000 nodes, depth 256. Normal developer/local dispatch and transport
  results are bounded to 96 MiB / 1,000,000 nodes; method-specific smaller budgets
  still apply. Durable batch checkpoints retain their existing byte cap and use a
  separate 2,000,000-node budget for supported large inline results.
- Local JSON/text files have byte limits, fatal UTF-8 decoding and start/end file
  checks. Trusted CLI code files are limited to 16 MiB. CLI numeric options reject
  missing/boolean/NaN/Infinity or locale-formatted numerals rather than guessing.
  CLI stdout defaults to 16 MiB; `--max-output-bytes N` permits a selected bound up
  to 128 MiB, including the final newline on help, version and result output. Fresh file output retains its separate 128 MiB serialization bound.
- MCP stdin frames have a 10 MiB pre-SDK limit plus depth/token/UTF-8 checks. Four
  simultaneous tool calls and 32 attached sessions are supported per MCP process;
  saturation returns a no-dispatch error, without stealing another session.
  A corrupt frame cannot always provide a trustworthy request ID: the server emits
  a bounded diagnostic and **closes the connection** so pending calls cannot hang.
  Restart/reconnect explicitly; an unrelated in-flight operation can still have
  effects, so reconcile its receipt rather than replaying it. Ordinary valid
  requests with bad fields return their normal correlated error instead.
- MCP output is bounded before serialization, retention and chunking. Invalid,
  too-deep or too-large delivery returns `delivery-unavailable`, selected effect
  receipts and supported exact recovery handles. Complete delivery is not claimed.
  Parser/transport failures do not erase an already-dispatched operation.

Errors carry `code`, bounded `diagnostic` (phase/reason/limit where available),
dispatch/effect uncertainty and a suggested next step. Values/secrets are not copied
into a structural diagnostic. Prefer a smaller selector/window, raw artifact or
explicit supported budget when useful; do not retry an action merely to recover
its output. An error-reporting failure itself falls back to a small safe report.

## Browser script arguments and transport

Project-owned browser scripts pass values as parameters to Playwright and CDP
where those APIs support arguments. If the CLI needs a source string, use
`scriptValue` for the data expressions in that source. It escapes characters for
the script context and decodes containers as JSON, preserving data keys as own
properties. Keep functions and control flow in project-owned code and use the
operation's existing input validation and resource budgets before encoding.

The CLI passes `run-code` source through an exclusively created temporary file,
even for short commands. Page URLs, field values and generated source stay out
of the child process argument list. Cleanup uses the exact file created for the
call. Temporary file access still follows the host's account permissions.

## Formats and time-sensitive behavior

HLS entry budgets include segments, variants and renditions. Sequence, byte range,
duration and DASH timeline arithmetic cannot silently become Infinity/unsafe
integers. XML attributes/DTD, glTF object shape and GLB byte/chunk/UTF-8 boundaries
are checked. Structured JSON inspection reports a partial traversal when its
selected node/output budget is reached; that is not an empty/complete document.

HTTP dates use a bounded RFC 9110 parser, not locale-sensitive `Date.parse`.
Resume validators require valid dates. `Retry-After` overflow/uninterpretable data
returns a reason and blocks only the affected pacer origin until the AI deliberately
chooses `resolveRetryAfter(url,{action:'use-backoff'})` or another strategy. No user
permission is implied for this ordinary scoped decision. Missing headers retain
the existing backoff. Long waits are split below Node's single-timer ceiling;
clock/TTL arithmetic is checked. These changes never retry a transfer automatically.

## Meaning of numbers, dates and units

Compact CLI/MCP value-convention metadata declares unlabeled zone/calendar/origin/
units unknown. It does not attach the host locale to page data or imply one global
unit for all timestamps. Specific source/field metadata takes precedence.

`valueEnvironment066(tabId,{frameIndex:0})` is an on-demand selected-frame browser
observation, with separate host receipt: navigator language(s), resolved Intl
locale/time zone/calendar/numbering system, Unix milliseconds, monotonic elapsed
milliseconds and timeOrigin, viewport CSS pixels and dimensionless DPR. Browser
and host clocks are separate samples. `timezoneOffsetMinutes` means UTC minus
local. CSS pixels do not establish screenshot raster dimensions. Failed optional
fields are unknown; frame/lease continuity remains a required boundary. Page APIs
may be modified or wrong, and runtime locale does not establish author intent.

Offline `inspectValueContext066({raw,kind,...})` preserves the raw selected scalar.
Kinds: auto/date/datetime/time/duration/number/epoch/quantity. Optional `timeZone`,
`decimal`, `epochOrigin:'unix'` and `epochUnit:'seconds'|'milliseconds'` are explicit
source declarations, not guesses. Output distinguishes identified, ambiguous,
invalid and unknown. Examples:

- `03/04/2026`: date order unknown; no US/Czech default.
- Local datetime without a zone: ambiguous. Named-zone candidates use host Intl
  offset sampling: multiple candidates show overlap; zero/one is not proof of a
  gap/uniqueness. Host time-zone data may differ or be outdated.
- Leap days use Gregorian calendar validation; unsupported leap seconds remain
  unknown rather than falsely invalid. Fractional-seconds and additional date
  syntaxes outside the implemented subset remain unknown; no universal parser claim.
- The HTTP-specific parser accepts `23:59:60` on listed UTC insertion days.
  It maps the instant to the following POSIX second and flags the conversion.
  Navigation retains the original header. Resume validators keep using the original
  header with the existing 60-second minimum on the POSIX timeline.
  [NIST insertion table](https://www.nist.gov/pml/time-and-frequency-division/time-realization/leap-seconds)
- Bare epochs need origin and seconds/milliseconds. `performance.now()` is not a
  Unix timestamp. Clock time and duration are separate interpretations.
- `1,234` can be decimal/grouping. `5 m` can be minutes/metres in automatic mode.
  Explicit quantity units such as ft, m, MB, MiB, °F, °C retain their notation and
  recognized conventional meaning; no metric/US conversion or correct source usage
  is inferred. Unknown units remain unknown instead of being assigned a default.

Discover only the relevant schema/guide through the existing catalogue, e.g.
`catalog --query "timezone metadata"`, `schema valueEnvironment066` or
`catalog --method local.inspectValueContext066`.

## Scope and remaining limits

Limits stop processing at selected boundaries, not every allocation in a producer.
From 0.4.26 selected Node paths reject native-detectable Proxy objects before reflection;
[docs/ATTACK067.md](ATTACK067.md) describes further event/output and PNG protections.
Already-materialized huge objects, browser-side Proxy reflection, blocking page
getters, Chrome's own serialization, native codecs, GPU drivers, external processes
and an OS kill/fatal runtime OOM cannot be made catchable by a JS `catch` block.
Worker heap limits also do not bound every external buffer/native allocation.
Existing deadlines, owned-process cleanup, raw artifacts and journals remain the
recovery routes. Do not claim a byte limit is a total RSS limit or that process
termination proves cancellation of an earlier browser/server effect.

Actual tests and platform scope: AUDIT066_VERIFICATION.json (local project material).
No new provider or mandatory whole-page scan is required by these additions.

Primary references: [Node streams](https://nodejs.org/api/stream.html),
[Node worker resource limits](https://nodejs.org/api/worker_threads.html#workerresourcelimits),
[HTTP-date](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7),
[RFC 3339 timestamps](https://www.rfc-editor.org/rfc/rfc3339),
[Date.parse limitations](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/parse),
[Intl resolved environment](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/resolvedOptions).
