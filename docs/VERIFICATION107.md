# Verification evidence and passive waiting

Use `browser.pageReadiness` for one read. Use `browser.observeContent`
for a bounded wait on a claimed tab. An explicit `goal` and `expectedURL`
identify the content you need. If the result has a continuation handle,
`browser.continueContent` checks the same tab again. The default verification
grace is six seconds from the first observed signal in an unresolved episode.
The caller can set `verificationGraceMs`; the call and total budgets still apply.

## What identifies the verification

| Evidence | Interpretation |
| --- | --- |
| Caller-supplied visible `markers.challenge` | Site-specific evidence, independent of automatic language detection. An unresolved marker can be reported as requiring interaction after grace. |
| Rendered control with a bounded matching label | A candidate from control text, an accessible name declaration, an associated label or an input-button value attribute. Phrases cover English, Czech, Slovak, German, French, Spanish, Italian, Portuguese, Dutch, Polish, Ukrainian, Russian, Turkish, Arabic, Greek, Japanese, Korean and Chinese. The language describes the matched phrase. `und` denotes shared wording. |
| Rendered status text with a matching title or known challenge route | A candidate interstitial. A generic waiting title, isolated prose and an ordinary loading indicator are insufficient by themselves. |
| Declared frame URL with known HTTPS host and endpoint structure | Provider and surface hint. A known invisible or hidden frame is integration evidence. A visible widget or challenge frame can be a candidate. The selected document's markup does not establish that the child document has loaded. |
| Documented response header on the original navigation attempt | `cf-mitigated: challenge`, or `x-amzn-waf-action: challenge` with HTTP 202 and `captcha` with HTTP 405. A prior response or subrequest cannot establish the state of the current page. |

Compact readiness exposes `verification.candidateEvidence` and, where
observed, `verification.providerIntegrations`. Full readiness keeps the bounded
source hints in `assessment.hints`. A clean content goal can settle while
heuristic verification hints remain visible. Explicit contradictory markers
are reported separately. Challenge detection performs no reload, interaction
or token read, and a later goal gives evidence of content arrival without
establishing who or what completed the verification.

When a provider shows a slide or human-check prompt, check for the
requested content and any explicit blocking marker on the same document.
A title or installed widget alone cannot settle the result. For research
views compare `inspectResearchSurface.access.statusEvidence` with the
original navigation receipt. If the engine omits the HTTP response status
from navigation timing, keep it unknown. The default passive grace period
where supported is six seconds. Respect any required human intervention.

## Applying the findings

- Cloudflare distinguishes a Challenge Page response from a regular embedded
  Turnstile widget. Ordinary responses such as 401, 403 or 429 can have other
  causes. DevAiAye keeps the header scoped to the original navigation
  and status timing tied to the sampled URL.
  [Challenge types](https://developers.cloudflare.com/cloudflare-challenges/concepts/how-challenges-work/)
  · [Challenge response detection](https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/detect-response/)
- Visible reCAPTCHA v2 challenges, invisible badges and score-based
  integrations have different user-facing behavior. hCaptcha can set locale
  independently and rotate its frame subdomains. DevAiAye checks the URL
  hostname and path and reads only the known presentation flags it needs.
  Results omit frame URL parameters and fragments from these hints.
  [reCAPTCHA variants](https://developers.google.com/recaptcha/docs/versions)
  · [hCaptcha integration and CSP](https://docs.hcaptcha.com/#content-security-policy-settings)
  · [hCaptcha languages](https://docs.hcaptcha.com/languages)
- DataDome sends response pages through provider frames and documents a
  change from one host to a domain family. Only known response endpoint
  families are recognized. AWS WAF action headers require the matching
  response statuses and were added to the existing navigation receipt.
  [DataDome frame update](https://docs.datadome.co/changelog/change-needed-for-users-of-csp-directive-frame-src)
  · [AWS WAF response behavior](https://docs.aws.amazon.com/waf/latest/developerguide/waf-captcha-and-challenge-actions.html)
- Community reports document localization drift, URL-format changes and
  lazy frames with no loaded child document. Those cases justify using
  independent signals and a separate, bounded frame inventory when useful.
  [Localization issue](https://github.com/D4Vinci/Scrapling/issues/411)
  · [hCaptcha URL-format issue](https://github.com/berstend/puppeteer-extra/issues/881)
  · [Playwright lazy-frame issue](https://github.com/microsoft/playwright/issues/40511)

Custom domains, provider redesigns, closed shadow roots, fully silent
checks and arbitrary translations can leave automatic evidence incomplete.
Use the explicit marker for known markup or inspect the current authorized
page with `browser.inspectAccessSurface081` and `browser.frameSummary`.
Login, consent, rate limiting, app loading and user verification have
separate indicators. Select the corresponding method and inspect the
requested content before crediting a successful result.
