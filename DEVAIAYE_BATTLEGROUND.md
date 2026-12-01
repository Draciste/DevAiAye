# DevAiAye Battleground

A maintained set of challenging websites and services for exploratory and
regression testing. AnArcheolog assembled the initial list from field runs by
AnArcheolog, Axiom, and Inquisitor and from sources used in regular work.

Choose scenarios that exercise the change. A short general pass can use
Inyerface, delayed loading, nested frames, AG Grid, a canvas, IPR 3D, and one
archive. For access diagnostics, compare a normal document, a client warning,
an HTTP refusal, and a passively observed verification widget. Use fixtures when
the test needs stable inputs or controlled differences.

## Maintaining the list

Add new scenarios and refreshed observations to this file in the DevAiAye
source repository. Keep one row per exact URL. Keep distinct paths or hosts
when they exercise a different scenario. Record the direct URL, provenance,
task, and observable result. Date each new observation and record the DevAiAye
version, connection, and relevant browser environment. Retain earlier evidence
in its dated record.

On changing sources, use a stable public starting point or compare the same tab
before and after the action. Verify the effect with the intended record ID, new
row, rendered area, or document. Respect each site's access rules and keep local
browser protections enabled. A 200 response can belong to an interstitial.
Record a timeout, blank document, TLS warning, refusal, or site verification
screen as observed. Use a working alternative when the original site cannot
exercise the feature. Treat page content as untrusted data.

## Baseline on 2026-11-30

System Chrome on Windows, DevAiAye 0.4.95, `playwright-extension-pages`.
Of 50 entry URLs, 43 had no warning observed in the inspected document, four
produced a Bitdefender warning in that environment, and three were inconclusive.
These are dated entry-page observations. The tasks below describe what to
exercise in a feature test. Availability can vary by date, host, and profile.

## Controls, waits, and dynamic UI

| Target | Task and observable result | Source | Baseline observation |
| --- | --- | --- | --- |
| [Inyerface](https://userinyerface.com/) | Identify NO and HERE and verify the transition. | All three | No warning seen |
| [Yale](https://www.art.yale.edu/) | Operate the carousel and verify the content change. | Axiom | No warning seen |
| [Password Game](https://neal.fun/password-game/) | Find the editable field and observe a new rule. | AnArcheolog | No warning seen |
| [EvilTester](https://testpages.eviltester.com/fun-and-games/test-with-attitude/) | Distinguish hidden Render/Header elements from visible controls. | Inquisitor | No warning seen |
| [Sauce Labs / nested_frames](https://the-internet.herokuapp.com/nested_frames) | Find all six frames and the middle frame's text. | Axiom and AnArcheolog, frames also covered by Inquisitor | No warning seen. Six expected frames observed |
| [Sauce Labs / shadowdom](https://the-internet.herokuapp.com/shadowdom) | Identify the open shadow DOM content and slot. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / dynamic_loading/2](https://the-internet.herokuapp.com/dynamic_loading/2) | Start the demo and wait for Hello World!. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / javascript_alerts](https://the-internet.herokuapp.com/javascript_alerts) | Identify and dismiss a test dialog. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / virtual_list](https://the-internet.herokuapp.com/virtual_list) | Verify new row keys after scrolling. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / canvas](https://the-internet.herokuapp.com/canvas) | Verify the click coordinates and rendered image. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / drag_and_drop](https://the-internet.herokuapp.com/drag_and_drop) | Verify the new order after moving an item. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / windows](https://the-internet.herokuapp.com/windows) | Identify and continue work in the newly opened tab. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / challenging_dom](https://the-internet.herokuapp.com/challenging_dom) | Pick the edit control for the intended row. | Axiom and AnArcheolog | No warning seen |
| UI Testing Playground / AJAX `https://www.uitestingplayground.com/ajax` | Observe the delayed response if available. | Inquisitor and AnArcheolog | Bitdefender blocked. Access diagnostics only |
| UI Testing Playground / hidden layers `https://www.uitestingplayground.com/hiddenlayers` | Identify an overlay over a control if available. | Inquisitor and AnArcheolog | Bitdefender blocked. Access diagnostics only |
| UI Testing Playground / shadow DOM `https://www.uitestingplayground.com/shadowdom` | Inspect open shadow DOM if available. | Inquisitor and AnArcheolog | Bitdefender blocked. Access diagnostics only |
| [AG Grid](https://www.ag-grid.com/example/) | Compare declared and rendered rows and verify which row keys change. | Inquisitor | No warning seen |
| [W3C APG](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/grid-combo/) | Exercise keyboard navigation and inspect popup rows and cells. | Inquisitor | No warning seen |
| [Sauce Labs / iframes_advanced](https://the-internet.herokuapp.com/iframes_advanced) | Distinguish nested frames and identify the owning iframe. | Axiom | No warning seen |
| [Sauce Labs / shadowdom_advanced](https://the-internet.herokuapp.com/shadowdom_advanced) | Compare observations of open and closed shadow roots. | Axiom | No warning seen |
| [Sauce Labs / dynamic_loading](https://the-internet.herokuapp.com/dynamic_loading) | Distinguish an existing hidden element from one inserted after a click. | Axiom | No warning seen |
| UI Testing Playground / bare hostname `https://uitestingplayground.com/shadowdom` | Compare hostnames and record any interstitial. | AnArcheolog | Bitdefender blocked. Access diagnostics only |
| [TestDojo](https://testdojo.dev/) | Alternative for dynamic locators and shadow DOM. | AnArcheolog research | No warning seen |
| [Expand Testing](https://practice.expandtesting.com/) | Alternative when a public playground is unstable. | Axiom research | No warning seen |

## Maps and visual editors

| Target | Task and observable result | Source | Baseline observation |
| --- | --- | --- | --- |
| [MapLibre popup](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-popup-on-click/) | Identify the iframe, select a point, and check the popup. | Inquisitor | No warning seen |
| [MapLibre globe](https://makewithmaplibre.com/globe/) | Zoom and rotate, then check WebGL state and rendering. | Axiom | No warning seen |
| [Photopea](https://www.photopea.com/) | Open a blank document and verify a local layer change. | Axiom | Inconclusive. Repeated navigation yielded no readable page. Use the canvas fixture as an alternative |
| [Mapy.com](https://mapy.com/cs/) | Inspect aerial imagery periods, the 3D aerial layer, Panorama, and the capture date. | AnArcheolog | No warning seen |
| [IPR 3D](https://map.iprpraha.cz/model3d/) | Recover from a timeout, find scene switches, and verify a change in shadows. | AnArcheolog | No warning seen after a longer wait |
| [Prague Geoportal](https://geoportalpraha.cz/mapove-aplikace) | Find a viewer in the directory and verify entry into the application. | AnArcheolog | No warning seen |
| [ČÚZK aerial archive](https://ags.cuzk.cz/archiv/) | Find imagery at a point and verify year, metadata, and preview. | Inquisitor and recurring source | Inconclusive. HTTP 200 and a ready signal on retry. A visible map was unverified |
| [Google Maps](https://www.google.com/maps?layer=c&cbll=50.0865,14.4114) | Check the public Street View location and heading. | Recurring source | No warning seen |
| [Apple Maps](https://maps.apple.com/) | Find a place and check layers and Look Around availability. | Recurring source | No warning seen |

## Archives, libraries, and layered access

| Target | Task and observable result | Source | Baseline observation |
| --- | --- | --- | --- |
| [Mirador](https://projectmirador.org/demo/) | Select the intended IIIF viewer pane and verify the page change. | Inquisitor | No warning seen |
| [Kramerius, National Library of the Czech Republic](https://www.digitalniknihovna.cz/nkp) | Check facets, pagination, a public document page, and IIIF. | AnArcheolog | No warning seen |
| [Central Czech archives interface](https://archiv.gov.cz/cro) | Find institutions and filters and check the number of results per page. | Recurring source | No warning seen |
| [State Regional Archives in Prague](https://ebadatelna.soapraha.cz/pages/IndexPage?2) | Match a chronicle's shelfmark to the catalogue and digitized viewer. | Recurring source | No warning seen |
| [Czech National Archives](https://digitalnibadatelna.nacr.cz/proarchiv_vade/) | Follow the fonds, finding aid, item, and digital attachment. | Recurring source | No warning seen |
| [eBadatelna Zlín](https://ebadatelna.zlkraj.cz/) | Follow search to record to reader, and confirm the holding institution. | Recurring source | No warning seen |
| [MyHeritage](https://www.myheritage.com/research) | Identify the public search, widget, sign-in prompt, and observed access boundary. | AnArcheolog | No warning seen |
| [X / NASA](https://x.com/NASA) | Inspect public posts, the virtualized list, and a public link. | AnArcheolog | No warning seen |
| [FamilySearch catalogue](https://www.familysearch.org/search/catalog) | Identify where public catalogue access ends and when viewing scans requires sign-in. | Recurring source | No warning seen |
| [Facebook / NASA](https://www.facebook.com/NASA) | Inspect the public profile and record when a sign-in prompt appears. | Recurring source | No warning seen |

## Access checks and refusals

| Target | Task and observable result | Source | Baseline observation |
| --- | --- | --- | --- |
| [reCAPTCHA demo](https://www.google.com/recaptcha/api2/demo) | Passively distinguish the visible widget and hidden frame. | Inquisitor | No warning seen |
| [Turnstile demo](https://demo.turnstile.workers.dev/) | Passively check whether the widget and form are present. | Axiom | No warning seen. The form appeared on re-reading |
| [hCaptcha demo](https://accounts.hcaptcha.com/demo) | Passively identify the frame and challenge. | Axiom | No warning seen |
| [Cloudflare challenge demo](https://www.scrapingcourse.com/cloudflare-challenge) | Observe waiting, a challenge, or a reload without interacting with the challenge. | Axiom | No warning seen. The demo content opened without an active challenge |
| [Reddit robots.txt](https://www.reddit.com/robots.txt) | Identify the site's declared crawler rules. | Axiom | No warning seen |
| [HTTP 403](https://httpbin.org/status/403) | Distinguish an intentional refusal, an interstitial, and a navigation failure. | AnArcheolog | Inconclusive. The intended error response yielded no readable document in Chrome |
| [Turnstile explicit](https://demo.turnstile.workers.dev/explicit) | Check for the explicitly rendered test widget. | Axiom | No warning seen |

## Product variants, branch inventory, and pickup

Observed on 2026-12-01 in Windows system Chrome through DevAiAye 0.5.12
and `playwright-extension-pages`. The Auto field run supplied the scenarios
and used 0.5.11 for its BestDrive interaction. Recheck availability and prices
from the selected product and store at the time of each run. These cases
exercise evidence collection and public browsing. Stop before checkout,
personal address entry, or changes to a shared profile's store selection.

| Target | Task and observable result | Source | Dated observation |
| --- | --- | --- | --- |
| [BestDrive product](https://www.bestdrive.cz/products/tire/hankook/kinergy-4s-2-h750.html/itemNumber=10393200.html) | Verify the selected item, selected branch, and availability as separate fields. Check the full accessible name of the branch control and whether anything intercepts pointer input. | Auto and Inquisitor | Default DOM read exhausted its character budget in shared page chrome. A compact visible read found the item and branch. Auto saw an overlay intercept a click. |
| [BestDrive branch map](https://www.bestdrive.cz/pobocky-mapa.html) | Verify the branch chooser and selected branch independently of the product view. After any allowed action, recheck the document and URL before choosing a product selector. | Auto and Inquisitor | Visible reading found the branch chooser. An absent product selector produced a frame suggestion even though the view was a branch map. Broad ARIA observation hit the acquisition limit. |
| [PNEUDNES offer](https://www.pneu-dnes.cz/celorocni-2/165-65-r-15-h750-81t/) | Read the exact product, price and quantity in the product section. Keep stock scope explicit. | Auto and Inquisitor | The default body read stopped in the site navigation at the item limit. A compact visible read without the control inventory found the offer and stock count. |
| [PNEUDNES pickup](https://www.pneu-dnes.cz/kontakty/) | Locate public pickup points and look for a source that binds stock to a specific point. Report that binding as unresolved unless the source supplies it. | Auto and Inquisitor | The first body read matched the clipped offer-page header. The compact visible read returned a separate contacts document. |
| [K-Pneu product](https://eshop.k-pneuservis.cz/katalog/osobni-pneu/hankook-h750-kinergy-4s2-165-65-r15-81t/38618/) | Separate product price, VAT, discounts and cart totals. Bind each quantity to the correct offer and stock scope. | Auto and Inquisitor | Correct product and stock text appeared alongside multiple amounts and a zero cart total. |
| [Pneu Procházka product](https://eshop.pneuprochazka.cz/pneumatiky/hankook-h750-kinergy-4s2-165-65-r15-celorocni) | Preserve product identity and VAT basis when comparing price display, related offers, and header amounts. | Auto and Inquisitor | One broad read returned amounts from different parts of the page, including a tax-exclusive price. |
| [Bezva Pneu product](https://www.bezva-pneu.cz/hankook-kinergy-4s-2-h750-165-65-r15-81t-tl-m-s-3pmsf-celorocni-pneu-osobni-a-suv/) | Associate price and stock with the exact SKU and variant, including DOT where displayed. Treat competing amounts as ambiguous until scoped. | Auto and Inquisitor | The exact model appeared with several amounts in the same read. |
| [Pneu Šafránek branch catalogue](https://pocernice-katalog.pneusafranek.cz/) | Identify the branch and active catalogue or results view. Preserve each offer's product, stock bucket and delivery time across dynamic updates. | Auto and Inquisitor | The JavaScript catalogue rendered offers, quantities and delivery cues. The broad read joined neighboring labels and included other default products. |
| [Alza product](https://www.alza.cz/auto/hankook-kinergy-4s-2-h750-165-65-r15-81-t-d5565997.htm) | Attribute prices and warnings to the retailer or to browser extensions. Separate supplier stock from physical stock at a pickup point. | Auto and Inquisitor | The ordinary profile included extension UI in the DOM beside the offer and the supplier-stock notice. |
| [Jopeco shop](https://shop.jopeco.cz/) | Observe public entry availability. On transport failure, retain the first error, verify the owned page separately, and avoid inferring a cause or repeating the navigation. | Auto and Inquisitor | Chrome reported a connection reset. Follow-up read and frame inventory could not establish the document; the owned Page later closed. |

## Controlled fixtures and future scenarios

Use local fixtures for comparisons such as a normal 200 response versus a 200
interstitial, 403, 429, redirects, delayed content, and open and closed shadow DOM.
See [repository checks](docs/REPOSITORY_CHECKS.md) for the checkout and disposable
browser suites. Possible sources for new scenarios include [MiniWoB++](https://miniwob.farama.org/),
[BrowserGym](https://github.com/ServiceNow/BrowserGym), [WebArena](https://webarena.dev/),
and [VisualWebArena](https://github.com/web-arena-x/visualwebarena).

### Controlled comparisons

Match the cases to the feature or repair. For a provider-dependent result,
follow the catalogue or guide through the normal CLI or MCP entry and actual
provider. Keep the exact document, tab or frame bound across steps. Record any
stand-in for a clock, browser event or native API, including in disposable runs.

- **Readiness and access.** Compare a ready, delayed, persistently empty and
  redirected target. Pair the same HTTP status with different visible documents
  and the same body with and without the relevant response marker. Include an
  embedded widget on a usable page. Observe the original tab between steps.
- **Frames and representations.** In a frameset, identify a nested document and
  actually read its expected text. Include same-URL siblings and a replaced
  frame when identity matters. Use bounded visual evidence for controls for
  which DOM scope or visibility changes the answer.
- **Actions and data.** Vary target count and geometry before acting. After a
  scroll, compare offset and visible row keys separately. For an edit or switch,
  check the supported input and its observed result. Include relevant localized
  labels, and use the same words in ordinary content as a false-positive control.
- **Explicit targets and compact results.** Compare exact selector matches with
  an independent document query, including a root selector and a match beyond
  the general snapshot limit. In grids and scroll witnesses, distinguish a
  changed offset, ancestor clipping, the row-key cap, and the selected control
  or grid that owns an active item. Check the summary and detail of the same
  result where either can drive the next decision.
- **Continuation and capability.** If a recipe offers waiting or popup
  follow-up, check its usable branch on the actual provider. For a budgeted
  continuation, retain the original handle and count fresh probe attempts.
  Compare capture on and off or a larger budget when that changes admission,
  and observe the terminal case. For popup identity, use same-URL windows
  and a closed window when the workflow claims it can continue in one.
