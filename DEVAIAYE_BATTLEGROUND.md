# DevAiAye Battleground

A maintained set of challenging websites and services for exploratory and
regression testing. AnArcheolog assembled the initial list from field runs by
AnArcheolog, Axiom, and Inquisitor and from sources used in regular work.

Test links below lead to [fixture instructions](docs/REPOSITORY_CHECKS.md#battleground-fixtures).
Use the matching source ZIP or checkout to run them. The npm package
includes only smoke tests. In the guide reader, open `REPOSITORY_CHECKS.md`
and look up the heading shown on the link.

Choose scenarios that exercise the change. A short general pass can use
Inyerface, delayed loading, nested frames, AG Grid, a canvas, IPR 3D, and one
archive. For access diagnostics, compare a normal document, a client warning,
an HTTP refusal, and a passively observed verification widget. Use fixtures when
the test needs stable inputs or controlled differences.

For [paired browser tasks and reviewer trials](#paired-browser-tasks-and-reviewer-trials),
start with [live lookups](#lookups-sorting-and-live-information),
[product variants and redirects](#variant-selection-and-lost-product-pages),
[interaction demos](#public-interaction-controls),
[controlled pairs](#controlled-pairs-for-difficult-failures) or
[end-to-end trials](#end-to-end-reviewer-trials).

For [evidence and evaluator trials](#evidence-and-evaluator-trials), choose a
[scoring control](#reviewer-cross-checks), a [session or action](#session-and-action-contrasts),
a [data check](#data-and-delivery-contrasts) or a [decision that depends on time](#decision-and-freshness-contrasts).

See [worked variants](#worked-variants) for concrete inputs, valid alternatives and checks.

## Regression contrasts

- Compare [Fler](https://www.fler.cz/) after media initialization with
  [a multi-card listing](https://books.toscrape.com/). Check uniqueness,
  deliberate union and first-match behavior in both source orders. Repeat
  the query across the byte limit with multibyte labels.
- On [ČÚZK](https://ags.cuzk.cz/archiv/) and
  [Deichmann](https://www.deichmann.com/cs-cz/c/pani/chelsea-obuv-246),
  compare the viewport, ordinary text and composed content. A timeout,
  empty sample or visible heading alone leaves coverage open.
- Compare the [W3C autocomplete example](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-autocomplete-list/)
  with local input handlers that move focus, delay a reset or listen only
  to keyup. Count downstream invocations and inspect the other field.
- On [Walmart](https://www.walmart.com/) or [J-PlatPat](https://www.j-platpat.inpit.go.jp/),
  compare the observed route, heading, status and requested content. Respect
  any verification or denial. Use fixtures for deterministic contrasts.
- For a branch offer, reverse the word order, add stock reservations or a
  zero pickup count, and move a unit or exclusion into generated CSS.
  Compare first use with resumption. Keep a genuine zero-price control.
- On a controlled asset origin, repeat 32 KiB transfers with 16 and 64 KiB
  chunks in both orders. Withhold EOF independently of byte count. Check
  cleanup and the absence of a published file on failure.

- In a grocery listing compare a linked split price, a plain integer,
  a note marker, a unit price and a loyalty price. Retain the same seller,
  currency and location, then change just one condition before resuming.
- On a branch stock row compare units on hand with reserved units. Repeat
  with a disabled selected option and a supplier warning after a long prefix.
- On a virtualized grid change a product link or SKU without changing its
  text. A tracking-only URL change is a separate control.
- On a disposable local page compare “Saved”, “Not Saved”, opacity zero
  and text split across nodes after 2,049 supplementary characters.
- For a PDF viewer compare the original browser creation and any successor.
  Leave an unproven successor alone even when a title or URL matches.

### Distinguish a reported result from a verified effect

Use isolated documents, owned runs and local fixture data. Preserve the plan
and original raw reply. Change one value without changing its label and count
actual downstream calls. Repeat the control after restoring the input.

| Trial | Change one condition | Required observation |
| --- | --- | --- |
| [Workflow recovery](docs/WORKFLOW061.md) | Remove a result or replace the step's transition evidence without changing the completion label. Also try a missing external file. | The dependent read stays blocked. Unrelated work runs. A restored matching result admits only the intended work. |
| [Command receipt](docs/BATCH047_WORKFLOWS.md) | Keep the expected page state. Substitute another attempt's receipt before it is saved, omit a form field or exchange two confirmations. Then resume. | Exactly one dispatch, no dependent work or automatic repeat. Only the complete matching control may release the next step. |
| Account before save | Switch the account or the record under the same ID before saving, then repeat after saving. | No cached call for the other object. An unguarded run can only provide a general template. |
| [Virtual rows](docs/RICH040_WORKFLOWS.md) | Keep the row key. Change the text in the first frame after a scroll. Compare a stable row, a delayed tail, an offset without a matching event and a scripted event. | Count moves, native events and frame pairs separately. Accept the stable and completed delayed cases. A changed row or an unverified update prevents a stable export. |
| [Portable templates](docs/WORKFLOW061.md) | Change the selector, omit the original digest or mark the recipe as a legacy export. | Require review for a changed or unverifiable plan. Only a test with selected fields and separate run evidence can establish a match. |
| Result comparison | Read Approved, Rejected, Cancelled, then Approved under distinct run IDs. | All four reads succeed. Compare the selected field with the first. Only the last repetition matches. |
| [Offer](docs/FIELD100.md) | Keep the price unchanged. Vary only a nested revision, busy flag, slotted refusal, membership condition or pickup time. | Count the dependent calls on first read and resume. Check the delivery-tomorrow control separately. |
| [Stock context](docs/FIELD100.md) | Keep the quantity and price fixed. Compare an unrelated busy sibling, a visible denial, a row that exceeded its scan budget and the same row after recovery. | Capture each read and the actual dependent call. Distinguish a limit from a stock conflict in the first step, recheck and resume feedback. |
| [Form state](docs/FIELD100.md) | Reuse the same row for A, then B, then A during dispatch, or show a denial through a generated list marker. | At most one action. No unqualified confirmation or automatic retry. |
| Rich text | Keep two identical paragraphs. Move the caret to the other paragraph at the same local offset. | No text event at the wrong node. A fresh selection writes to the intended paragraph. |
| [Delivery faults](docs/AI044_WORKFLOWS.md) | Run one fresh click per scenario. Compare normal, lost reply and duplicate delivery. | Observe request attempts and committed writes independently of button text. Require one, one and two commits respectively. |
| [Lighthouse](docs/LIGHTHOUSE064.md) | Replay a capture and then acquire another with an equal measured value. | One vote per independent capture of the same step. Preserve missing provenance as uncertainty. |
| [Reading PDFs](docs/ARTIFACT059.md) | Use two local files with the same page count and different sentences. Add a page without a text layer. | Compare actual text and file digest. The unread page cannot count as a successful read. |
| [Conformance](docs/OPENCLI073.md) | Change JSON `1` to `1.00000000000000001` before parsing. Next, remove the sample. | Reject numeric information loss. An empty rule set does not establish a match. An explicit count of zero can be checked against an empty array. |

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
| [Inyerface](https://userinyerface.com/) | Identify NO and HERE and verify the transition. If browser transport times out, reconcile the original tab and the intended screen before another click. | All three | 0.5.41 on 2026-12-10, system Chrome MCP. An 8 s navigation budget returned after 21.2 s, and the same Page later showed HTTP 200 and 224 characters. The click outcome remained uncertain in that session. An isolated run verified the intended next screen. |
| [Yale](https://www.art.yale.edu/) | Operate the carousel and verify the content change. | Axiom | No warning seen |
| [Password Game](https://neal.fun/password-game/) | Find the editable field and observe a new rule. | AnArcheolog | No warning seen |
| [EvilTester](https://testpages.eviltester.com/fun-and-games/test-with-attitude/) | Distinguish hidden Render/Header elements from visible controls. | Inquisitor | No warning seen |
| [Sauce Labs / nested_frames](https://the-internet.herokuapp.com/nested_frames) | Find all six frames, then read the expected text through an explicit nested frame reference. A frameset can have no top-level `body`. | Axiom, AnArcheolog, Auto and Inquisitor | Six expected frames observed. On 2026-12-05–06, 0.5.39 system Chrome MCP read `LEFT` and `MIDDLE` in separate runs after discovery. |
| [Sauce Labs / shadowdom](https://the-internet.herokuapp.com/shadowdom) | Identify open shadow content and slotted text. Compare the scope and omissions of a compact light-DOM read with a shadow-aware observation. | Axiom, AnArcheolog and Auto | The audit observed slotted text. An Auto fixture separated visible slot content, content inside the shadow root and active fallback text. |
| [Sauce Labs / dynamic_loading/2](https://the-internet.herokuapp.com/dynamic_loading/2) | Start the demo and wait for Hello World!. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / javascript_alerts](https://the-internet.herokuapp.com/javascript_alerts) | Identify and dismiss a test dialog. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / virtual_list](https://the-internet.herokuapp.com/virtual_list) | Verify the offset and new row keys separately. Read both ends and compare the mounted slice with the collection's declared or demonstrable extent. If testing background behavior, verify the keys again after foregrounding the same owned page. | Axiom, AnArcheolog and Auto | Auto observed rows 1–20 and 9982–10,000 in 0.5.39 on 2026-12-06, both marked end-of-scope. Its 0.5.36 field test separately observed delayed row updates in a background page. |
| [Sauce Labs / canvas](https://the-internet.herokuapp.com/canvas) | Verify the click coordinates and rendered image. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / drag_and_drop](https://the-internet.herokuapp.com/drag_and_drop) | Use `pointerGesture.orderCheck` to check both headers before and after the drag. Cross-check the full DOM order independently. A first column showing B with no A left is a failed result. Record the engine, observed drop count and any partial dispatch. Do not replay automatically. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / windows](https://the-internet.herokuapp.com/windows) | Identify and continue work in the newly opened tab. | Axiom and AnArcheolog | No warning seen |
| [Sauce Labs / challenging_dom](https://the-internet.herokuapp.com/challenging_dom) | Pick the edit control for the intended row. | Axiom and AnArcheolog | No warning seen |
| UI Testing Playground / AJAX `https://www.uitestingplayground.com/ajax` | Observe the delayed response if available. | Inquisitor and AnArcheolog | Bitdefender blocked. Access diagnostics only |
| UI Testing Playground / hidden layers `https://www.uitestingplayground.com/hiddenlayers` | Identify an overlay over a control when the demo is available. If redirected to a client warning, check whether compact readiness distinguishes the visible interstitial from attainment of the requested control. Observe the warning without proceeding through it. | Inquisitor and AnArcheolog | AnArcheolog's 0.5.39 system Chrome run on 2026-12-05 reported HTTP 200, a candidate Bitdefender warning and provisional usability together. The requested control remained unverified. |
| UI Testing Playground / shadow DOM `https://www.uitestingplayground.com/shadowdom` | Inspect open shadow DOM if available. | Inquisitor and AnArcheolog | Bitdefender blocked. Access diagnostics only |
| [AG Grid](https://www.ag-grid.com/example/) | Compare declared and rendered rows and verify which row keys change. | Inquisitor | No warning seen |
| [W3C APG](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/grid-combo/) | Exercise keyboard navigation and inspect popup rows and cells. | Inquisitor | No warning seen |
| [Sauce Labs / iframes_advanced](https://the-internet.herokuapp.com/iframes_advanced) | Distinguish nested frames and identify the owning iframe. | Axiom | No warning seen |
| [Sauce Labs / shadowdom_advanced](https://the-internet.herokuapp.com/shadowdom_advanced) | Compare light DOM reads with `controlCandidates` using `includeOpenShadow`. Check the row limit, repeat with a narrower scope and follow the entire selector path to the inner button. Record what the traversal excluded, including closed roots. | Axiom | No warning seen |
| [Sauce Labs / dynamic_loading](https://the-internet.herokuapp.com/dynamic_loading) | Distinguish an existing hidden element from one inserted after a click. | Axiom | No warning seen |
| UI Testing Playground / bare hostname `https://uitestingplayground.com/shadowdom` | Compare hostnames and record any interstitial. | AnArcheolog | Bitdefender blocked. Access diagnostics only |
| [TestDojo](https://testdojo.dev/) | Alternative for dynamic locators and shadow DOM. | AnArcheolog research | No warning seen |
| [Expand Testing](https://practice.expandtesting.com/) | Alternative when a public playground is unstable. | Axiom research | No warning seen |

### Rendering, evolving collections and mixed documents

The observations below are from DevAiAye 0.5.39 on Windows Chrome
158.0.8127.108 on 2026-12-05–06. Each observation identifies the scoped
Playwright Extension connection or the isolated browser where it matters.
Re-establish dynamic counts and targets during each run.

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [Sauce Labs / Dynamic Controls](https://the-internet.herokuapp.com/dynamic_controls) | Compare input state before clicking and after a delay on the same document. Require the enabled state and application text as separate evidence. | Auto, system Chrome MCP. The input was still disabled in the first sample. A later sample returned the enabled state and “It's enabled!”. |
| [Sauce Labs / Infinite Scroll](https://the-internet.herokuapp.com/infinite_scroll) | Scope the collection, sample stable item identities before and after a bounded scroll, and report how much was visited. | Axiom, system Chrome. An initial broad target matched multiple elements and was rejected. |
| [AG Grid · DOM virtualisation](https://www.ag-grid.com/javascript-data-grid/dom-virtualisation/) | Find the demo grid separately from the documentation. Match graphically rendered row keys to the intended grid, then check whether the visible window changes. | Axiom, system Chrome. The bounded document read did not establish the inventory of grid rows. |
| [HTML-in-Canvas · nested frames](https://html-in-canvas.page/nested-frames/) | Inventory frames, canvases and adjacent SVG independently. Compare discovered surfaces with a visual or frame-specific witness for their contents. | Auto, isolated Chrome. The inventory found six canvases. |
| [MDN · iframe reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe) | Read the main document and identify embedded examples. Compare small and expanded frame budgets and keep axe frame-skip reasons. | Axiom, system Chrome. A small budget visited zero frame owners and reported incomplete coverage. Axe gave reasons for omitted frames. |
| [W3C · irregular table headers](https://www.w3.org/WAI/tutorials/tables/irregular/) | Verify column-group and row-group associations by sampling named cells with overlapping or irregular headers. Compare against the actual scope of extraction. | Auto, isolated Chrome. The audit found the irregular example tables. |
| [GOV.UK · bank holidays](https://www.gov.uk/bank-holidays) | Resolve named table, region, year and date together. Include a same-date holiday in a different region as a control. | Auto, isolated Chrome. The live inventory matched the browser DOM count of 30 tables during that run. |

### Readiness, structured data and offline state

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [Wikipedia · Banach–Tarski paradox](https://en.wikipedia.org/wiki/Banach%E2%80%93Tarski_paradox) | Read the exact heading, then check whether the readiness result has enough evidence about the document. Compare the default node budget with a larger budget in the same tab. Record a found heading and any incomplete document assessment separately. | Inquisitor, 2026-12-06, 0.5.40, Windows system Chrome 158.0.8127.108, Playwright Extension via MCP. The heading was present. The default probe ran out of nodes. With the larger budget the same document returned `usable`. |
| [Arabic Wikipedia · Sun](https://ar.wikipedia.org/wiki/%D8%A7%D9%84%D8%B4%D9%85%D8%B3) | Check the title and selected RTL text. Preserve Arabic characters and punctuation and distinguish a successful scoped read from an incomplete readiness assessment. | Inquisitor, 2026-12-06, 0.5.40, Windows system Chrome 158.0.8127.108, Playwright Extension via MCP. The scoped read found الشمس and the default readiness probe hit its node budget. |
| [GOV.UK · bank holidays JSON](https://www.gov.uk/bank-holidays.json) | Select one region and independently check a holiday key and date. Run bounded structural indexing on a snapshot. Compare a tool-issued continuation, a changed source, and an offset beyond the traversal. Require a coherent start and end on every returned page. | Auto, 2026-12-06, 0.5.40. A local structural pass over a captured public sample reported an exhausted traversal with start 531 and end 31. The actual MCP method reproduced the invalid interval on a separate local control. |
| [MDN · simple Service Worker](https://mdn.github.io/dom-examples/service-worker/simple-service-worker/) | In a disposable browser context, compare registration, active controller and cache inventory. Keep each distinct from successful offline content retrieval. Use a controlled endpoint if an online/offline version contrast is needed. | Auto, 2026-12-06, 0.5.40, isolated Windows Chrome 158.0.8127.108 with a substituted transport. Native and DevAiAye observations agreed on one registration and one cache. The sampled page had no controller. |

## Maps and visual editors

| Target | Task and observable result | Source | Baseline observation |
| --- | --- | --- | --- |
| [MapLibre popup](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-popup-on-click/) | Identify the iframe, select a point, and check the popup. | Inquisitor | No warning seen |
| [MapLibre globe](https://makewithmaplibre.com/globe/) | Zoom and rotate, then check WebGL state and rendering. | Axiom | No warning seen |
| [Photopea](https://www.photopea.com/) | Compare capture in a clean owned tab with a scratch document and one verified added layer. Cancel the witnessed `beforeunload` through the original close reference and, in a separate run, through an already authorized external controller. Check the same layer and Page before a new explicit close. Compare the blocked current Playwright Page with a separately verified control tab. Discard only the scratch document, then verify Page closure, native tab or group where observable, and detach separately. | Axiom, AnArcheolog, Auto and Inquisitor | 0.5.41 on 2026-12-10, system Chrome MCP. `keep` preserved the Page and one added layer. After `discard`, `awaiting-observation` became `page-closure-observed` and detach completed. A redundant `closeOwned` in a separate attempt got an unstructured claim error. Reconcile the original close; the external dismissal contrast was exercised in a controlled fixture. |
| [Mapy.com](https://mapy.com/cs/) | Inspect aerial imagery periods, the 3D aerial layer, Panorama, and the capture date. | AnArcheolog | No warning seen |
| [IPR 3D](https://map.iprpraha.cz/model3d/) | Recover from a timeout, find scene switches, and verify both the time value and a change in the shadow region at the same viewport and crop. | AnArcheolog | 0.5.41 on 2026-12-10, system Chrome MCP. Time advanced from 10:00 to 10:15. In the fixed comparison region, 30,099 of 416,500 pixels changed. |
| [Prague Geoportal](https://geoportalpraha.cz/mapove-aplikace) | Find a viewer in the directory and verify entry into the application. | AnArcheolog | No warning seen |
| [ČÚZK aerial archive](https://ags.cuzk.cz/archiv/) | Find imagery at a point and verify year, metadata, and preview. | Inquisitor and recurring source | Inconclusive. HTTP 200 and a ready signal on retry. A visible map was unverified |
| [Google Maps](https://www.google.com/maps?layer=c&cbll=50.0865,14.4114) | Check the public Street View location and heading. | Recurring source | No warning seen |
| [Apple Maps](https://maps.apple.com/) | Find a place and check layers and Look Around availability. | Recurring source | No warning seen |

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [Three.js · CSS3D periodic table](https://threejs.org/examples/css3d_periodictable.html) | Select SPHERE and compare one element's transform before the action, immediately after, and after settling. Check that the selected layout and content share the same document. | Axiom, 0.5.39 system Chrome with Playwright Extension on 2026-12-06. The click finished with application effect unchecked. The first element kept changing while the observed count stayed at 118. |
| [OpenStreetMap · Prague](https://www.openstreetmap.org/#map=13/50.087/14.42) | Compare map viewport, decoded tiles and layer state. Check which of these changed after a bounded wait. | Axiom, 0.5.39 system Chrome with Playwright Extension on 2026-12-06. The tile inventory completed with 2 and later 4 of 66 tiles loaded. Tile loading still reported pending. |
| [NASA Eyes · Solar System](https://eyes.nasa.gov/apps/solar-system/#/home) | Observe the initial shell and later canvas in the same document. Independently identify one selected celestial object using an exposed label or other bounded visual evidence before reporting the object as found. | Auto, 2026-12-06, 0.5.40, isolated Windows Chrome 158.0.8127.108 with a substituted transport. A canvas appeared after waiting and entered the inventory. Object identity remained unverified. |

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

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [Wikisource · Alice’s Adventures in Wonderland, chapter 1](https://en.wikisource.org/wiki/Alice%27s_Adventures_in_Wonderland_(1866)/Chapter_1) | Identify the transcription separately from the scan index and source-page links. Verify a quote in the scoped transcription and distinguish an absent scan from a working chapter. | Axiom, 0.5.39 system Chrome with Playwright Extension on 2026-12-06. A scan attempt returned 404 and the broad chapter selector was ambiguous. The scoped chapter read reached the expected quote. |
| [Wikidata · Prague Q1085](https://www.wikidata.org/wiki/Q1085) | Bind the expected place to the displayed entity identifier and heading. Compare a similar but different entity and distinguish identifier confirmation from full statement coverage. | Auto, 2026-12-06, 0.5.40, isolated Windows Chrome 158.0.8127.108 with a substituted transport. The scoped read found Prague and stopped at its character budget. The browser independently confirmed the Q1085 heading. |

## Patent registers and scholarly research · 2026-12-10

AnArcheolog tested DevAiAye 0.5.41 on Windows with Chrome 159.0.8154.59.
**System** means MCP via the Playwright Extension. **Isolated** means the
same DevAiAye reader or action implementation in disposable Chrome with
substituted connection transport. Availability is a dated observation.
Use one public lookup per test and stop at permission or verification gates.
Carry the exact record identifier, role, language, edition or version through
navigation, export and file validation. To disprove an apparent match, compare
the neighboring version, another row, or another attachment of the same record.

### Patent offices, registers and patent literature

| Target and provenance | Task and observable result | Observation on 2026-12-10 |
| --- | --- | --- |
| [Czech ÚPV · ISDV](https://isdv.upv.gov.cz/webapp/!resdb.pta.frm) · official national register | Enter document number `308645`. Verify the row linking the number to application `PV 2019-786`, displayed status, and result count. Reconcile a timed-out submission on the same Page before any replay. | System submission returned `TRANSPORT_RESULT_UNAVAILABLE` after 7.5 s. A later same-Page read gave one matching row and the register's displayed `Zaniklý dokument` label. Isolated runs also reached that row. |
| [Slovak ÚPV · Webregistre](https://wbr.indprop.gov.sk/) · official national register | After opening, wait for the public Patenty entry. Follow [national patents](https://wbr.indprop.gov.sk/WebRegistre/Patent) and distinguish it from European patents designated for Slovakia. | Isolated first read missed the content, later read returned 1,868 characters. System rendered the entry. The separate Patent page rendered in isolation. |
| [German DPMAregister](https://register.dpma.de/DPMAregister/pat/uebersicht) · official legal register | Search `DE4446098C2` and verify the actual results panel for patents. A publication string echoed in the query is insufficient. Compare the result type with DEPATISnet. | Isolated form reached the results with approximately two patent matches. System completed the key command while its next readiness call was unavailable. A later read exposed the result view. |
| [German DEPATISnet](https://depatisnet.dpma.de/DepatisNet/depatisnet?action=einsteiger) · official publications database | Use Basisrecherche, then exact publication field `b_Pn`. Verify the normalized publication number, result title and one result. Keep the publication document independent of status evidence. | Isolated early read was empty. After hydration, `DE4446098C2` yielded one result, `DE000004446098C2`, with links for first page, complete document, searchable text and family. |
| [Polish UPRP · advanced search](https://ewyszukiwarka.pue.uprp.gov.pl/search/advanced-search) · official | Observe advanced form hydration. Toggle WYNALAZKI and verify selected state; keep collections/codes and the Polish-character setting independent. | Isolated first read had 0 characters, later read 2,631. In a separate attempt the labelled control changed checked state from true to false. System read the form. |
| [Austrian Patent Office · see.ip](https://seeip.patentamt.at/patentsuche) · official | Identify the search form and the intended submit control after entering a title, then verify the result panel. Compare accessible and nearby visual labels while distinguishing responsive duplicates. | Isolated field accepted `Wassermühle`. Two nodes had the text `Suchen`; the attempted submit selectors timed out. Native trial also failed to qualify the narrowed selector at that point. Cause beyond target/actionability remains unresolved. |
| [French DATA INPI · advanced patents](https://data.inpi.fr/recherche_avancee/brevets) · official | Observe the choice of FR, EP, WO and supplementary certificate sources. Record the selected authority before comparing exact numbers. | Isolated received Cloudflare HTTP 403. System returned HTTP 200 and exposed the advanced search and checked FR option. |
| [UK IPO · Search for intellectual property](https://www.search-for-intellectual-property.service.gov.uk/) · official, linked from [GOV.UK](https://www.gov.uk/search-for-patent) | Verify the actual patent/SPC form after the right-type choice. Keep the explanation page, live form and territory separate. | Isolated received verification with HTTP 403. System read the beta service's right-type form. |
| [USPTO Patent Public Search](https://ppubs.uspto.gov/pubwebapp/) · official | Observe the workspace, its Basic Search route, and the difference between the main search and the Find Within field. Verify the result identity before using a document view. | System HTTP 200, zero readable body characters, readiness provisional. Isolated same-document recheck exposed workspace text and the Find Within input. |
| [USPTO Open Data Portal](https://data.uspto.gov/) · official | Identify catalog content and documented API independently. Require an endpoint response or an explicit access state before claiming API access. | Isolated HTTP 200 with zero text in both bounded reads. API entitlement and search were unresolved. |
| [EPO Espacenet](https://worldwide.espacenet.com/) · official | Use exact publication kind and a family sibling as a control. Report technical search and access state separately. | HTTP 403 in both surfaces; system reported a verification candidate. No action was sent to the verification UI. |
| [European Patent Register](https://register.epo.org/regviewer) · official | Check the register or the designated-country record for a legal event. Separate file inspection, regional publication and national validity. | Isolated HTTP 429; system HTTP 403 with a verification candidate. The workflow could not qualify legal status on this visit. |
| [WIPO PATENTSCOPE](https://patentscope.wipo.int/search/en/search.jsf) · official | Verify the PCT search form and preserve WO publication kind and ID into the document view. | Isolated HTTP 403. System HTTP 200 and readable Simple Search with the official PCT publication notice. |
| [Google Patents · US7657849B2](https://patents.google.com/patent/US7657849B2/en) · secondary index | Confirm the kind code and compare [US20070150842A1](https://patents.google.com/patent/US20070150842A1/en) through shared application `US11/322,549`. Treat [an unrelated A1](https://patents.google.com/patent/US20070236441A1/en) as the negative control. Validate the [linked B2 PDF](https://patentimages.storage.googleapis.com/b1/e5/eb/953152b9ac06a6/US7657849.pdf) independently. | Isolated early read unavailable, later 4,200 characters on the same document. The shared and unrelated application numbers were observed separately. Public B2 PDF 2,534,853 bytes with PDF header and hash. Default 2 MiB inspection refused the input; explicit 8 MiB passed lexical inspection. |
| [EUIPO DesignView](https://www.tmdn.org/tmdsview-web/) · design register | Verify a rendered designs list and its own identifier; keep designs out of patent results. | Isolated HTTP 200 and DSView title, zero body text after the bounded recheck. |

### Research platforms, theses, publications and data

| Target and provenance | Task and observable result | Observation on 2026-12-10 |
| --- | --- | --- |
| [Theses.cz · archeologie](https://theses.cz/vyhledavani/?search=archeologie) · public Czech thesis search | Verify the document and a thesis result after a provisional or missing-body state. Keep repository links and files separate. | Isolated HTTP 200/zero text. System HTTP 200 with `READ_PAGE_SCOPE_NOT_FOUND` and provisional readiness. An independent useful source was Charles University DSpace. |
| [ASEP · Czech Academy of Sciences](https://asep.lib.cas.cz/arl-cav/cs/index/) · institutional publication database | Distinguish genuine catalog controls from Czech Anubis refusal, using a quoted occurrence of the protection text in a real record as a negative control. | Isolated HTTP 200 contained the localized refusal. Readiness on a detailed rerun was `usable-provisional`, verification `not-observed`. System reached catalog ARIA controls in one attempt with a temporarily missing body scope. |
| [Charles University DSpace · thesis full record](https://dspace.cuni.cz/handle/20.500.11956/25057?show=full) · institutional | Preserve Handle and full/minimal query state; distinguish the primary thesis from four other PDF attachments and match it to the title before archiving. | Detail exposed five distinct PDF paths. The selected `DPTX` public file was 5,135,536 bytes; lexical inspection passed with the larger stated input bound. |
| [AMČR Digital Archive](https://digiarchiv.aiscr.cz/) · Czech archaeological infrastructure | Search `Pavlov`, observe result types and verify selected IDs. Compare immediate state with real rows after hydration. Account for the optional consent layer when interpreting ARIA. | Initial scoped ARIA exposed the consent dialog. After rejecting optional cookies in isolation and submitting, the same-document navigation first showed the shell. Later read exposed Pavlov records and distinct counts per category. |
| [Slovak CRZP](https://opac.crzp.sk/) · national thesis catalog | Find the visible main query field by surrounding context and submit `archeológia`. Reacquire generated IDs each session and verify table rows and publication availability separately. | Isolated IDs changed across sessions. A scoped search returned 127 records, including an explicit unpublished-thesis record. The system attempt completed the command but never witnessed the expected results. |
| [Slovak CREPČ](https://app.crepc.sk/) · national bibliography | Compare the first visible query location in the simple search with the advanced form. Require a record ID and title after submitting `archeológia`. | Isolated control IDs changed across fresh contexts. Re-selection by current visible structure recovered records, including ID 291207. |
| [Slovak ALIS search on port 8443](https://alis.uniba.sk:8443/search/query) · [university publication](https://www.flaw.uniba.sk/sluzby/kniznica/katalogy/) | Distinguish the institutional catalog on its published port from the default origin. Verify heading or bibliographic controls before concluding the catalog is empty. | Default port returned HTTP 200 with `It works!`; published port returned the actual catalog. |
| [BASE](https://www.base-search.net/) · Bielefeld University Library | Observe the same documented service in both Chrome surfaces. Distinguish Anubis refusal from actual search content. | Isolated HTTP 200 with Anubis refusal; system HTTP 200 exposed basic and advanced search. |
| [Polish PBN](https://pbn.nauka.gov.pl/core/#/home) · national bibliography | Preserve app fragment and wait for the visible public search surface. Compare result browsing with authenticated editing. | Isolated first read 0, later 1,927 characters; system exposed the bibliographic home/search. |
| [Biblioteka Nauki · archeologia](https://bibliotekanauki.pl/search?page=1&q=archeologia) · Polish full-text index | Raise page size from 20 to 50. Compare stable article IDs and the same result prefix. Discover the custom options without assuming a native select or accessible option role. | Isolated first role-based option click timed out. Same catalog using the visible option ID and exact text produced 20 → 50 distinct article links with the same first ID. |
| [Austria · OBV search](https://search.obvsg.at/) · academic union catalog | Distinguish a navigation deadline from an actual refusal. Check the original Page and verify a catalog title or controls before repeating. | Isolated showed Anubis. System `OPEN_NAVIGATION_UNCERTAIN` after about 21 s; reading the original tab recovered catalog text and the advanced-search control. |
| [Austria · u:theses](https://utheses.univie.ac.at/) · University of Vienna | After main form hydration, query `Archäologie`. Read actual rows and distinguish released and restricted full text. | Isolated first pass 345 → 3,053 characters. A more focused search returned both `Volltext freigegeben` and an explicitly unreleased thesis. |
| [Austria · reposiTUm](https://repositum.tuwien.at/) · TU Wien | Compare openly readable repository introduction with capability to execute a search from the current network. | Isolated query resulted in an explicit campus/VPN message with CatalogPlus as the public alternative. |
| [French HAL · archéologie](https://hal.science/search/index/?q=arch%C3%A9ologie) · national repository | Compare exact accented query and repository result with HTTP 200 indicating a protection site. | Isolated French repository returned a localized Anubis refusal; on rerun readiness was provisional without verification observed. |
| [French theses.fr · archéologie](https://theses.fr/resultats?q=arch%C3%A9ologie&page=1) · national thesis catalog | Scope duplicated page-size controls to one active panel. Select 50 and wait for 50 identifiers, keeping a matching prefix and the research/defended status separately. | Isolated 10 → 50 IDs, but there was a temporary zero-row state after the URL and control changed. System separately completed the accented search and verified the declared goal. |
| [EThOS](https://ethos.bl.uk/?locale=en) · British Library | Submit a public search in the restored service and distinguish the result-route check from the accessible known [direct thesis record](https://ethos.bl.uk/concern/thesis_or_dissertations/332554). Confirm the institution repository before promising a file. | Home and known detail read. Search for `Omai goldfield` encountered a verification page. |
| [NASA NTRS · Apollo](https://ntrs.nasa.gov/search?q=Apollo) · official technical reports | Distinguish the search query and page size from detail, citation ID, and the link whose label is a cloud-download icon. | Both surfaces read the index; isolated native inspection associated the icon with PDF attachments. |
| [PubMed Central · PMC10075430](https://pmc.ncbi.nlm.nih.gov/articles/PMC10075430/) · NLM archive | Bind PMCID, PMID and DOI independently; verify the article before counting text as available. | Isolated HTTP 203; the first read was empty, later bounded read gave the paper title and contents. |
| [OpenReview · public forum record](https://openreview.net/forum?id=H1fUHy5lgg) · publisher and review platform | Distinguish a first-party challenge redirect from a forum. Keep goal unconfirmed without the named paper/review. Use a quoted challenge sentence in normal text as contrast. | System and isolated HTTP 200 led to verification UI. System readiness was `usable-provisional`, verification `not-observed`, with no compact access candidates. |
| [arXiv · 1706.03762 v1](https://arxiv.org/abs/1706.03762v1) · versioned archive | Compare the visible PDF link, `citation_pdf_url` and [unversioned record](https://arxiv.org/abs/1706.03762). Require the requested version and verify bytes, not just title or base identifier. | On v1 HTML, the visible link targeted v1, while `citation_pdf_url` targeted the unversioned PDF. Actual public PDFs were 2,128,686 and 2,215,244 bytes with different hashes. |
| [PLOS ONE article and export](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0000308) · publisher | Preserve DOI query and printable representation. Compare path-only projection with exact public target, then validate the selected PDF bytes. | Isolated article matched DOI. Verified [printable PDF](https://journals.plos.org/plosone/article/file?id=10.1371/journal.pone.0000308&type=printable), 91,408 bytes. Local controls showed that distinct query-selected PDFs collapse to one path-only projection. |
| [OpenAlex · title search](https://openalex.org/works?page=1&search=attention%20is%20all%20you%20need) · research graph | Check settled result cards and received query, then compare version and citation-level identity against an independent exact DOI. | Isolated HTTP 403; system HTTP 200 with a visible no-results analytical shell on the sampled read. No final zero result was proven. |
| [Google Scholar · exact title](https://scholar.google.com/scholar?q=%22attention+is+all+you+need%22) · secondary search | Distinguish paper, commentary, all-version group, and citation count. Preserve exact quoting and compare with publisher/arXiv. | Isolated HTTP 429. System rendered results including a later paper with a similar question-form title above the target. |
| [GBIF · Pica pica occurrences](https://www.gbif.org/occurrence/search?scientific_name=Pica%20pica) · international biodiversity infrastructure | Verify applied species filter and distinguish occurrence ID, taxonomy and dataset. Exercise access diagnostics before a fallback to documented public endpoints. | Isolated and system HTTP 403, system verification candidate. No occurrence count qualified. |

### Patent and scholarly retest · 2026-12-11

DevAiAye 0.5.43, Windows, Chrome 159.0.8154.59 in the isolated comparison and
the system Playwright Extension for the explicitly labelled system cases.
Use documented machine routes for automated EPO work. The
[EPO fair-use charter](https://www.epo.org/en/service-support/ordering/fair-use)
reserves its research GUIs for human use.

- **Existing gate cases.** OpenReview now gave a verification candidate both
  in isolated Chrome and through system Chrome. ASEP, BASE, HAL and TIB still
  returned readable denial text with unrecognized Anubis in the isolated
  comparison. Reproduce with the denial code in the Czech paragraph and a
  split or extended provider credit. Keep a negative control where ordinary
  scholarly content quotes the same phrases.
- **Existing result cases.** ISDV 308645 and CRZP archeológia were rechecked
  successfully through system Chrome. CRZP was first pending and later exposed
  127 records on the same Page. Both page-size controls again reached the
  expected unique results: theses.fr 10 → 50 and Biblioteka Nauki 20 → 50.
- **Existing file cases.** The new public-document recipe helped find scoped
  reads. For PLOS, the wide raw extraction returned four supplementary
  URLs while the main printable PDF fell outside the control budget. The
  narrowly scoped anchor returned the correct full DOI query in raw mode.
  The arXiv v1 and unversioned PDF again had distinct confirmed hashes.

| Target and provenance | Task and observable result | Observation on 2026-12-11 |
| --- | --- | --- |
| [Czech ÚPV · list of gazettes](https://isdv.upv.cz/webapp/resdb.vestnik.seznam) · [official entry](https://www.upv.gov.cz/informacni-zdroje/vestnik-upv) | Observe the document index after following the official link. Verify year and issue before opening its public PDF. | Isolated agency page read and supplied the link. The disclosed older list route timed out at the bounded navigation deadline; no issue verified from that route. |
| [Slovak ÚPV · Vestník](https://www.indprop.gov.sk/produkty-a-sluzby/vestnik-upv-sr) · official | Select a year and verify issue, link and document. Compare the [1/2026 PDF](https://www.indprop.gov.sk/swift_data/source/pdf/vestnik_upv_sr/2026/202601_v.pdf) with a shorter PDF in the same verification workflow. | Exact links 1/2026 onward observed. 1/2026 returned 11,569,496 bytes and PDF magic; independent reader counted 242 pages. File exceeds the DevAiAye 8 MiB input ceiling. |
| [UPRP external API documentation](https://api.uprp.gov.pl/doc/ewyszukiwarka) · official | Use the DOM after Swagger hydration. Distinguish the OpenAPI document and authorisation requirements from a successful authorised query. | Isolated initially empty, later 1,442 characters and documented operations. System showed the same Swagger UI; the [published API specification](https://api.uprp.gov.pl/ewyszukiwarka/api/doc/external/config) was publicly readable. |
| [Austrian Patentblatt 2026/11, part II](https://www.patentamt.at/fileadmin/Patentamt/Patente/Patentblatt/PB2026011II.pdf) · official | Observe original response type and then verify the exact PDF independently. Distinguish viewer DOM availability from document bytes. | Isolated HTTP 200 with PDF type and zero body characters. System navigation was uncertain, but the original same-Page response receipt preserved HTTP 200 and `application/pdf`; the viewer DOM remained unavailable. An independent reader counted 746 pages in the verified 6,796,441-byte file. |
| [French INPI · searchable BOPI list](https://www.inpi.fr/rechercher-un-bulletin) · official | Match the issue identifier to an exact file link; displayed rounded size is not a byte claim. | The visible list included issue 2649. Its public PDF was 13,831,195 bytes and 407 pages, beyond the DevAiAye inspection ceiling, with file identity independently verified. |
| [USPTO · Patent Official Gazettes dataset](https://data.uspto.gov/bulkdata/datasets/gzlst) · [official gazette entry](https://www.uspto.gov/learning-and-resources/official-gazette/official-gazette-patents?MURL=PatentsOfficialGazette) | Follow the named archive link and look for the actual issue list rather than accepting a successful shell response. | Agency entry was readable in both surfaces; the dataset route had HTTP 200 but remained empty at the bounded isolated read. |
| [USPTO · Patent Public Search landing](https://ppubs.uspto.gov/pubwebapp/static/pages/landing.html) · official | Compare informative landing with the initial empty workspace and its separate Find Within field. Verify the selected actual search control. | Isolated entry was readable and identified operators, keyboard instructions and application paths. The original workspace still had a zero-char first read in both Chrome surfaces. |
| [EOSC CZ · National Metadata Directory](https://nma.eosc.cz/) · research datasets | Submit `archeologie` and distinguish metadata result, origin repository and downloadable dataset. | Isolated and system reached the query/result; system showed one result for the chosen query. The count applies to the sampled query and date. |
| [Masaryk University · thesis search](https://is.muni.cz/thesis/) · institutional | Wait for the form. After a broad query check reported total, imposed list limit and actual displayed IDs. | First isolated read was empty; later reached the form. Searching `archeologie` reported 4,583 matches and explicitly limited display to the first 1,000. |
| [RepOD](https://repod.icm.edu.pl/) · Polish research datasets | Compare the repository entry with a real dataset/DOI and the access page. Do not equate 200 with a usable repository. | Isolated Anubis denial with 200 and provisional readiness. System exposed a short intermediate state; no settled dataset was proven in that probe. |
| [ARCHE](https://arche.acdh.oeaw.ac.at/browser/) · Austrian Academy of Sciences | Use the designated search form and a settled record identifier. Distinguish visible search duplicates and consent panel. | Isolated home exposed two search controls. The chosen search changed route and exposed filter/list UI; the intended result identity remained unverified. |
| [Gallica](https://gallica.bnf.fr/) · Bibliothèque nationale de France | Distinguish homepage access, item ARK and the referenced digitised representation. | Isolated HTTP 403; system HTTP 200 and normal Gallica home. Item content remains a separate postcondition. |
| [Recherche Data Gouv](https://entrepot.recherche.data.gouv.fr/) · French research repository | Verify a title/DOI and record type when accessible. Classify localized explicit denial separately from slow catalogue content. | Isolated explicit Czech Anubis denial with 200 and no verification candidate. System first body read unavailable, provisional. |
| [Portable Antiquities Scheme](https://finds.org.uk/database) · public finds database in England and Wales | Verify public find record rather than a navigation heading; compare isolation with system Chrome. | Isolated HTTP 403. System HTTP 200 and readable search entry; no individual find qualified in that pass. |
| [UK Data Service catalogue](https://datacatalogue.ukdataservice.ac.uk/) · public catalogue | Compare first shell, cookies/news banner and settled catalogue controls. Verify the requested item before invoking any data-access action. | Isolated from 0 to 2,157 characters on the same document. No data entitlement was inferred. |
| [NDLTD Global ETD Search](https://search.ndltd.org/) · international thesis aggregator | Search `archaeology`; bind a result to the original repository and preserve declared degree level or unknown. Distinguish discovery from a PDF. | Browser search returned about 14,065 records at the observed time and exposed named repository entries. Both browser surfaces reached the query result in the deeper test. |
| [NDLTD OAI-PMH Identify](https://union.ndltd.org/oai-pmh/?verb=Identify) · [official OAI-PMH guide](https://union.ndltd.org/docs/oai-pmh) | Compare exact Identify with the `badVerb` control. Preserve the query and verify XML namespace, response kind and repository identity. | Readable 200 XML. Independently parsed as NDLTD Union Catalog, OAI-PMH 2.0. |
| [NDLTD OAI-PMH without a verb](https://union.ndltd.org/oai-pmh/) · protocol control documented by provider | Use as the neighboring negative control for Identify. Require a protocol-level result rather than treating HTTP success or the XML viewer shell as success. | Both sources returned 200 and the same XML media type. Namespace-aware inspection found `badVerb` on this route. |
| [Dimensions publication search](https://app.dimensions.ai/discover/publication) · literature and grants | Distinguish a 202 holding page from scholarly results. Check the effect of localized detection against a trustworthy result identifier. | Isolated 202 returned an explicit human verification screen after the first empty read; the first compact readiness did not recognise verification. |
| [The Lens scholarly search](https://www.lens.org/lens/search/scholar/list) · patent and scholarly index | Compare pending text with actually present result/filter UI on the same tab. Neither phrase nor presence of the toolbar alone qualifies a named record. | Isolated 202 went from empty to a mixed view with “Verifying you are a valid user” and scholarly search controls. A scoped target record was not verified. |

### Patent and scholarly retest · 0.5.44 · 2026-12-11

Windows and Chrome 159.0.8154.59. Isolated cases use the installed DevAiAye
implementation with disposable Chrome and substituted transport. System
cases use the Playwright Extension via MCP.

- **Existing gate cases.** In isolation TIB and HAL now report Anubis
  verification candidates with explicit `access-denial` evidence. ASEP,
  BASE and the French Recherche Data Gouv repository still miss a Czech
  provider footer whose credit continues with “Vytvořeno s…”. Preserve
  an ordinary article quoting the language and a visible exact goal
  as controls. Expiring or setting zero grace can leave a recognized
  denial accompanied by `usable-provisional`; inspect both fields.
- **Existing exact-file cases.** On PLOS, raw wide read returned 131 of 207
  visited href-bearing anchors and now explicitly marked the link inventory
  partial. Reading the one visible printable anchor with raw URLs returned
  the exact DOI and printable option. On arXiv v1 the citation metadata
  still pointed at the unversioned PDF while the visible link and byte
  identity correctly selected v1.
- **Existing large-file cases.** The 11,569,496-byte Slovak Vestník and
  13,831,195-byte French BOPI both exceeded the 8 MiB parse cap. With an
  explicit larger input allowance, the new streaming fingerprint matched
  both independently calculated hashes and reported the PDF header hint.
- **Existing OAI controls.** Retest Identify and no-verb in the local
  OAI-PMH inspector after acquiring the documented public response. Both
  still return HTTP 200. The inspector now distinguishes the operation
  envelope from `badVerb`. A separate controlled list with a deleted
  record still contributes one to `observedItems`: envelope records are
  a different count from usable metadata.

| Target and provenance | Task and observable result | Observation on 2026-12-11 |
| --- | --- | --- |
| [DPMA · online file inspection guide](https://register.dpma.de/register/htdocs/test/en/hilfe/online-akteneinsicht/wiefunktioniertonline-akteneinsicht/index.html) · official | Identify the original declared MIME and verify bytes independently. Compare the `.html` address, viewer availability and PDF signature. | Isolated HTTP 200 declared `application/pdf` and yielded zero body text. System navigation was uncertain with the original 200 PDF receipt preserved. The linked file was a 1,782,015-byte PDF, with a matching streaming fingerprint. |
| [Austrian Patent Office · digital historical privileges](https://privilegien.patentamt.at/index/) · [official collection introduction](https://www.patentamt.at/recherche/erfindungen/historische-patente-privilegiendatenbank) | Distinguish the published 1852–1899 scope from accessible actual records. Match a privilege, the historical authority and year before selecting a scan. | Isolated introduction was readable and linked the database. The database route returned HTTP 403 with a denial page. |
| [INPI · patents 1791–1901](https://en-archives.inpi.fr/patents) · official historical archive | Search `photographie`; require selected historical collection and individual result ID, dates and an image-link role. Keep obsolete and modern identifier formats separate. | Isolated search exposed the archival result table and 3,721 results at the observation. The form labels patent number as applicable from 1844 onwards. |
| [J-PlatPat](https://www.j-platpat.inpit.go.jp/) · official INPIT Japan | Distinguish maintenance from an empty patent search. Verify the exact observed interface and locale. | Isolated HTTP 200 served Japanese and English maintenance text. No patent record was confirmed. |
| [ÖNB legacy electronic-resources route](https://www.onb.ac.at/bibliothek/recherche/elektronische-ressourcen) · Austrian National Library | Compare the content-rich 404 and the documented [research and search tips](https://www.onb.ac.at/bibliothek/recherche-und-suchtipps) page. Require working links to the catalogue rather than shared menus. | The old route rendered institutional navigation inside HTTP 404. Following the visible catalogue guidance reached a 200 page with real research links. |
| [LINDAT · Czech Latin Documents](https://lindat.mff.cuni.cz/repository/items/41fe8eab-e6f1-4cf0-ba80-63c5ba0dfc9d) · Czech repository | Check displayed title, UUID route and Handle `11234/1-6250`. Distinguish data files, thumbnail or licence labels, and social links. | Isolated page exposed title, separate file section and Handle, while the initial link set also carried share links and search routes. |
| [GESIS Search · EN](https://search.gesis.org/?lang=en) · German empirical research | Verify language independently from the search result and dataset identity. Classify a refusal separately from a zero-results page. | Isolated HTTP 403 with “Sorry, you have been blocked.” System Chrome HTTP 200 and English search content. |
| [Jagiellonian University RUJ](https://ruj.uj.edu.pl/) · Polish institutional repository | Observe access and settled presentation before attributing ID or the full text of a thesis. | Isolated HTTP 403 from nginx. System Chrome HTTP 200 and collection categories. |
| [ISIDORE](https://isidore.science/) · French research search | Distinguish network failure, readable service and a resolved publication at its provider. | Isolated and system Chrome received `ERR_CONNECTION_RESET`; no readable result in these attempts. |
| [White Rose eTheses](https://etheses.whiterose.ac.uk/) · Leeds, Sheffield and York repository | Search `archaeology` and distinguish current page, total, source record, file and export metadata. Compare exact citation types before acquiring a file. | Isolated read found 1–20 of 1,776 results and the separate citation/export formats. Export completion is a separate observation. |
| [CERN Repository](https://repository.cern/) · CERN Document Server | Recover the original Page after a navigation deadline and distinguish the Publications, Datasets, Models and Preprints collections. | System navigation returned `OPEN_NAVIGATION_UNCERTAIN`; same-Page reading recovered the institutional repository and categories. Isolated navigation returned 200. |
| [Crossref · original article with a retraction](https://api.crossref.org/works?filter=doi:10.1126/science.1256151&rows=1) · public metadata | Bind exact original DOI and `updated-by`. Compare the related notice direction, source and same broad type. | Public 200 JSON and structured DevAiAye selection showed `updated-by` with retraction DOI 10.1126/science.aac6638. Both entries share type `journal-article`. |
| [Crossref · related retraction notice](https://api.crossref.org/works?filter=doi:10.1126/science.aac6638&rows=1) · public metadata | Bind exact notice DOI and `update-to`, compare with the original. Do not lose the DOI filter by projecting distinct queries onto one path. | Public 200 JSON gave the reverse `update-to` edge. An independent unrelated DOI exposed a review relation rather than a retraction. |
| [NDLTD OAI-PMH ListMetadataFormats](https://union.ndltd.org/oai-pmh/?verb=ListMetadataFormats) · [official protocol guide](https://union.ndltd.org/docs/oai-pmh) | Compare a known operation envelope with an HTTP-200 protocol error. Verify namespace and bound request verb. | DevAiAye confirmed `operation-envelope-observed` with one metadata format in the public sample. |
| [NDLTD OAI-PMH GetRecord without identifier](https://union.ndltd.org/oai-pmh/?verb=GetRecord) · negative control documented by provider | Separate transport success from protocol validation. Compare exact verb and expected message. | Public 200 XML. DevAiAye reported `protocol-error-observed` and `badArgument`, with no qualified record. |

### Patent and scholarly retest · 0.5.45 · 2026-12-11

Use the isolated and system Chrome results as separate observations. Keep the
requested work, actual result, file or protocol receipt, and closure evidence
independently observable.

- **Existing gate cases.** The Czech Anubis attribution with the additional
  “Vytvořeno s…” credit was recognized at ASEP, BASE and Recherche Data Gouv
  in the isolated retest. Controlled Czech and French denials with zero grace
  reported `needs-interaction`. Keep OpenReview as a separate case. Its
  controlled verification screen remained a candidate after grace while its
  primary state became `usable-provisional`. A genuine article quoting the
  same language and a visible exact goal are distinct controls.
- **Existing original PDF cases.** Austria Patentblatt and DPMA file
  inspection both observed HTTP 200 PDF responses in system Chrome. The
  open error carried an original-attempt PDF handoff and timing while the
  viewer Page was unavailable. Check the handoff even on error, verify the
  actual file, and record native closure separately from Page closure.
  A follow-up native inventory found four residual tabs from the two
  repetitions. In a controlled replay the HTML tab disappeared, while the
  PDF survived `closeRequest:already-closed` and `detach.complete:true`.
  Require an independent check of the exact native tab, including a same-URL
  borrowed tab as a preservation control.
- **Existing page-size cases.** On theses.fr, the scoped top selector changed
  from 10 to 50 distinct work IDs. Biblioteka Nauki moved from 20 to 50
  article IDs by opening the widget and choosing an option. Its read-only
  input is a focus target. Verify record count, first ID, and query after
  applying the preference.
- **Existing NDLTD OAI-PMH controls.** Pair live successful and protocol-error
  envelopes with controlled active, deleted, unknown, missing, duplicate
  and empty record headers and single, exhausted and duplicate continuation
  declarations. An empty header counted as active in 0.5.45. Require a
  qualified identifier and datestamp before using this as an active-record
  count. An envelope observation is a narrower claim.
- **Existing Crossref relation controls.** Compare `updated-by` with
  `update-to`, and the ordinary review relation on an unrelated DOI.
  Discover the recipe using English, Czech and French terms, then try
  Polish `wycofanie artykułu` and German `Widerruf Publikation`. The latter
  two returned no related recipe. Keep the issuing publisher and
  [Retraction Watch](https://www.crossref.org/documentation/retrieve-metadata/retraction-watch/)
  as independent sources where applicable.

| Target and provenance | Task and observable result | Observation on 2026-12-11 |
| --- | --- | --- |
| [WIPO Intellectual Property API Catalog](https://apicatalog.wipo.int/en) · WIPO | Detect late-mounted filters and link a listing to an actual provider and access requirements. Compare the app shell and a later same-tab read. | Both Chrome paths observed HTTP 200, 0 characters at first and 4,200 on a subsequent read. The isolated run confirmed the same document. Later controls distinguished domain, institution, protocol, subscription and response format. |
| [Australian Patent Search](https://ipsearch.ipaustralia.gov.au/patents/) · IP Australia | Enter `photovoltaic`, distinguish a live count from results and activate its explicit results button. Confirm the search query and export role. | Isolated first read was empty. Enter left a preview count. The explicit button exposed a CSV route carrying the query and a 2,132-results label. System Chrome also had the initial empty read. |
| [Slovakiana · catalog of digitized objects](https://slovakiana.sk/kulturne-objekty) · national portal | Wait for the real search box and category facets, distinguish it from the newsletter field, then confirm the query, visible image/download switches and an exact object. | Isolated early native sample showed the newsletter field. The later accessibility tree exposed the search and both switches. Submitting `archeológia` changed the query and exposed a result count. A specific object's digital asset still requires verification. |
| [Polona](https://polona.pl/) · Polish National Library | Search `Kopernik` through the public widget, independently confirm stable result cards or a terminal empty response, then open a known record to validate the viewer. | Isolated first read returned zero characters, then 189 shell characters. The submitted query showed zero in the sample with final completeness unverified. System Chrome repeatedly returned an uncertain fill. On the controlled retest the client withheld submission after `TRANSPORT_RESULT_UNAVAILABLE`. |
| [ARIADNE Portal](https://ariadne-portal.d4science.org/) · archaeological research infrastructure | Bind exact query `bronze`, then attach evidence for a specific data record after map, time and Getty AAT controls settle. | Isolated search transitioned to the correct query and results heading, while the same sampled view retained a loading message and no matched record ID. |
| [ACM Digital Library · computer graphics search](https://dl.acm.org/action/doSearch?AllField=computer+graphics) · ACM | Distinguish access verification, search results, a proceedings volume and the paper itself. Stop at a verification presentation. | Isolated HTTP 403 with a verification title. No publication or subscription status was inferred. |
| [UKRI Gateway to Research · Explore](https://gtr.ukri.org/find-research-and-innovation/explore-what-weve-funded/projects) · UKRI | Run `archaeology`; keep projects, publications and outcomes distinct and compare the public search with its documented API. | Isolated research landing page was informational. The linked search recorded the query and showed a separate Projects category and count. The project list alone gives no full-text publication receipt. |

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
| [GetYourGuide · Prague Castle ticket](https://www.getyourguide.com/prague-l10/lobkowicz-palace-and-prague-castle-entrance-tickets-t189021/) | Record whether the specific public offer is accessible. If it is, distinguish price per person, participant count and total. If access is refused, leave the price unresolved and use a local price fixture to test qualification. | Auto | 0.5.39 isolated Chrome, 2026-12-06. HTTP 403, live price unverified. The per-person defect was reproduced in a separate fixture. |

## Product variants, branch inventory, and pickup

Observed on 2026-12-01 in Windows system Chrome through DevAiAye 0.5.12
and `playwright-extension-pages`. The Auto field run supplied the scenarios
and used 0.5.11 for its BestDrive interaction. Recheck availability and prices
from the selected product and store at the time of each run. These cases
exercise evidence collection and public browsing. Stop before checkout,
personal address entry, or changes to a shared profile's store selection.

| Target | Task and observable result | Source | Dated observation |
| --- | --- | --- | --- |
| [BestDrive product](https://www.bestdrive.cz/products/tire/hankook/kinergy-4s-2-h750.html/itemNumber=10393200.html) | Verify item, selected branch, availability and offer price separately. Check the branch control's accessible name and pointer interception. Verify each candidate amount against the intended product region. | Auto, Inquisitor and AnArcheolog | Default DOM read exhausted its character budget in shared page chrome. A compact visible read found the item and branch. Auto saw an overlay intercept a click. In the 2026-12-05–06 audit, the available 99 CZK candidate belonged to a vehicle-inspection ad. |
| [BestDrive branch map](https://www.bestdrive.cz/pobocky-mapa.html) | Verify the branch chooser and selected branch independently of the product view. After any allowed action, recheck the document and URL before choosing a product selector. | Auto and Inquisitor | Visible reading found the branch chooser. An absent product selector produced a frame suggestion even though the view was a branch map. Broad ARIA observation hit the acquisition limit. |
| [PNEUDNES offer · historical 404](https://www.pneu-dnes.cz/celorocni-2/165-65-r-15-h750-81t/) | Read the exact product, price and quantity in the product section. Keep stock scope explicit. | Auto and Inquisitor | The default body read stopped in the site navigation at the item limit. A compact visible read without the control inventory found the offer and stock count. |
| [PNEUDNES pickup](https://www.pneu-dnes.cz/kontakty/) | Locate public pickup points and look for a source that binds stock to a specific point. Report that binding as unresolved unless the source supplies it. | Auto and Inquisitor | The first body read matched the clipped offer-page header. The compact visible read returned a separate contacts document. |
| [K-Pneu product · historical 404](https://eshop.k-pneuservis.cz/katalog/osobni-pneu/hankook-h750-kinergy-4s2-165-65-r15-81t/38618/) | Separate product price, VAT, discounts and cart totals. Bind each quantity to the correct offer and stock scope. | Auto and Inquisitor | Correct product and stock text appeared alongside multiple amounts and a zero cart total. |
| [Pneu Procházka product](https://eshop.pneuprochazka.cz/pneumatiky/hankook-h750-kinergy-4s2-165-65-r15-celorocni) | Preserve product identity and VAT basis when comparing price display, related offers, and header amounts. | Auto and Inquisitor | One broad read returned amounts from different parts of the page, including a tax-exclusive price. |
| [Bezva Pneu product](https://www.bezva-pneu.cz/hankook-kinergy-4s-2-h750-165-65-r15-81t-tl-m-s-3pmsf-celorocni-pneu-osobni-a-suv/) | Associate price and stock with the exact SKU and variant, including DOT where displayed. Treat competing amounts as ambiguous until scoped. | Auto and Inquisitor | The exact model appeared with several amounts in the same read. |
| [Pneu Šafránek branch catalogue](https://pocernice-katalog.pneusafranek.cz/) | Identify the branch and active catalogue or results view. Preserve each offer's product, stock bucket and delivery time across dynamic updates. | Auto and Inquisitor | The JavaScript catalogue rendered offers, quantities and delivery cues. The broad read joined neighboring labels and included other default products. |
| [Alza product](https://www.alza.cz/auto/hankook-kinergy-4s-2-h750-165-65-r15-81-t-d5565997.htm) | Attribute prices and warnings to the retailer or to browser extensions. Separate supplier stock from physical stock at a pickup point. | Auto and Inquisitor | The ordinary profile included extension UI in the DOM beside the offer and the supplier-stock notice. |
| [Jopeco shop](https://shop.jopeco.cz/) | Observe public entry availability. On transport failure, retain the first error, verify the owned page separately, and avoid inferring a cause or repeating the navigation. | Auto and Inquisitor | Chrome reported a connection reset. Follow-up read and frame inventory could not establish the document; the owned Page later closed. |

## Auto field cases — verification, missing results, and partial reads

Auto reported these cases. Inquisitor checked them on 2026-12-02 in Windows
system Chrome with DevAiAye 0.5.15 and `playwright-extension-pages`. Counts
below describe those runs. On a later visit, judge the result against what
is present in the same document. If an access check does not appear, record
that the verification case was not exercised.

| Target | What to check | Dated observation |
| --- | --- | --- |
| [Autodíly PEMA, Exide EL550](https://www.autodily-pema.cz/autobaterie-exide-start-stop-efb-12v-55ah-480a-el550) | **Confirmed recognition defect.** While an access check is visible, compare the accessible heading with the automatic readiness result. Expect the agent to learn that verification appears active and that product details are still unavailable. Observe passively. | Four opens returned HTTP 444. Chrome exposed the heading “Ověřujeme, že jste člověk. Může to několik sekund trvat.” Automatic readiness reported `verification:not-observed` even with a ten-second observation budget. Pointing the detector at that heading on the same document returned `observed-marker`. |
| [Heureka, Hankook offers](https://pneumatiky.heureka.cz/hankook-kinergy-4s2-h750-165-65-r15-81t/) | **Missing evidence on the scoped connection.** If image extraction is unavailable, try `visualSourceBundle079` for image URLs and alt text. For seller names, compare compact and expanded link attributes on the same document and retain any omission count. | `extractSubtree` required unavailable CDP access. The scoped visual route returned 29 image references with URLs and alt text. A 1,500-character read returned zero complete seller labels and reported 79 items with omitted attributes. An expanded read recovered 52 seller links with 14 distinct labels. |
| [Auto Bild, all-season tyre test](https://www.autobild.de/produkttests/ganzjahresreifen-test-195-55-r-16-22638211.html) | **Article results lost to the control inventory.** Look for a test result such as braking distance. If the read stops at `maxItems`, inspect its recovery advice and reread the same body with `collectControls:false`. Verify that the result text was reached. | The first read stopped at 80 controls and 1,129 characters. The page had no matching `article`. The text-focused body read returned 21,181 characters, including the results, without reported truncation. |
| [Tyre Reviews, all-season tyre comparison](https://www.tyrereviews.com/Tyre-Tests/The-BEST-All-Season-Tyres-For-2026-27.htm) | **Incomplete text and ambiguous tables.** Check text coverage separately from DOM traversal. Identify the results table and the scoring weights by their headers. Preserve each table’s own truncation state when reporting rows. | The traversal reached `end-of-scope` while the text hit its 75,000-character limit. The document contained 26 tables. The results overview yielded 10 rows in a truncated read. The separate scoring table yielded 22 rows without truncation. |
| [Firmy.cz, TechnicStore profile](https://www.firmy.cz/detail/13288758-technicstore-autotechnics-assistance-s-r-o-praha-zizkov.html) | **Unexplained historical empty read.** If a successful navigation yields an empty body, record the document identity, visible text, profile heading and coverage before reloading or closing the tab. Verify that the heading names the business. | Auto recorded HTTP 200 with zero text. Four live reopens found the profile. In one run the same document yielded 9,168 characters immediately and again after about 3.7 and 8.8 seconds. The cause of the earlier failure remains unknown. |

For the PEMA regression, pair the live observation with two controlled pages,
an ordinary article quoting the same Czech heading and a usable product page
with only a background verification frame. In both, the expected product or
article content should remain readable without an active-challenge verdict.

### Prague tyre stock and pickup, 2026-12-10

Auto's field task was to find four Hankook Winter i*cept RS3 W462 tyres,
165/65 R15 81T, for pickup in Prague. Inquisitor replayed public navigation
with DevAiAye 0.5.41, Windows 11 Pro 26H2 build 26300.10248, Chrome
159.0.8154.59, and the scoped Playwright Extension MCP connection. Stock,
prices, branch and challenge observations are dated. Re-establish each
result on the current document. Keep pickup eligibility, stock location,
quantity, fees, and the checkout currency as separate observations.

| Target | What to check | Dated observation |
| --- | --- | --- |
| [Pneu Šafránek Libeň filtered catalogue](https://liben-katalog.pneusafranek.cz/#/tyres?usage=Winter&vehicletype=Passenger_Offroad&width=165&diameter=15&profile=65&manufacturerid=e47236c1-350b-4193-b0e9-594574df8b06&page=1) | After changing a filter, verify its selected value and the resulting product separately. Permit an explicit product marker, a corroborated final empty state, or an unresolved wait. Check visible controls when the full DOM supplies a duplicate Search control. | Auto observed `FORM_SOURCE_CHANGED_AFTER_DISPATCH` after hash changes. Inquisitor saw “Žádné produkty nebyly nalezeny” at the requested URL on one arrival and the matching W462 cards on a separate arrival. A local Chrome fixture reproduced the form stop with a confirmed first value and undispatched second field. |
| [K-pneuservis W462](https://eshop.k-pneuservis.cz/katalog/osobni-pneu/hankook-w462-winter-i-cept-rs3-165-65-r15-81t/32515/) | Bind VAT-inclusive price and quantity to the intended product. Independently establish the scope of the stock and the available pickup location. | Both chats found eight units in the product detail. The same document also contains VAT-exclusive, regular and cart amounts. The [public shipping terms](https://eshop.k-pneuservis.cz/doprava/) give pickup information separately. |
| [Pneu Procházka W462 · historical 404](https://eshop.pneuprochazka.cz/pneumatiky/hankook-w462-winter-icept-rs3-w462-81t-zimni) | Confirm stock in the selected product card. Compare exact-product stock with neighboring recommendations as a negative control. | The original field case and replay had zero units on the intended product. The adjacent products and unrelated prices remain in a broad read. |
| [LevnéPneu W462](https://levnepneu.cz/hankook-winter-icept-rs3-w462-165-65-r15-81t/cd-1028405/) | Separate Czech warehouse stock and delivery timing from a specific branch pickup commitment. | Product and warehouse stock were present. The visible read also included unrelated cart and navigation amounts. |
| [RychloPneu catalogue](https://www.rychlopneu.shop/eshop.html) | On an uncertain open, take the owned tab ID from `reconciliation.tabId`. Inspect the current document in that session and verify cleanup. | Both chats got an uncertain open with a 16-second navigation limit. Inquisitor recovered HTTP 522 and the matching Cloudflare error body on the same tab. This establishes the observed response for that visit. |
| [AutoMedik W462](https://automedik.cz/165-65r15-81t-hankook-w462-winter-icept-rs3) | Distinguish a verification interstitial from the intended product. When a product appears, retain printed currency and stock source. | Auto saw a human verification page on a category route and different currencies across retrieval routes. Inquisitor reached this detail, where the supplier stock was explicitly external. |
| [Tyreto W462](https://www.tyreto.cz/produkt/165-65-r-15-w462-81t-3pmsf) | Verify the actual response and exact product on the original tab. Distinguish a late product response, a 404 and unresolved transport. | Auto recovered the detail after an uncertain open. Inquisitor received HTTP 404 on a later visit even though the navigation command completed. |
| [BlackWheels W462](https://eshop.blackwheels.cz/product/165-65-r-15-81t-hankook-winter-i-cept-rs3-w462-zimni-d-b/tyHA3a5e61fcbf) | Check displayed stock and pickup independently. Reobserve an apparent outage or zero-result screen after the search has returned the intended records. Scope headings to the actual product section. | Auto saw transient zero results and later a matching record. Inquisitor read the product and pickup wording on the direct detail. Unqualified `h1` was ambiguous. |
| [Pneu-dnes winter W462](https://www.pneu-dnes.cz/zimni/165-65-r-15-w462-81t/) | Use product code 1028405 as a separate discovery route. Verify pickup terms for four units and the exact pickup point. | Both replays read the unit price and eight in stock. Auto found the pickup fee only when evaluating pickup for the chosen quantity. |
| [Pneu-Evropa](https://www.pneu-evropa.cz/) | Compare the address on the contact page with a verified collection point for the exact basket and quantity. Scope the test to observation of pickup terms. | Auto found a Prague collection option even though the contact address was elsewhere. A public entry-page read alone cannot establish the exact basket total. |
| [Pneu-Evropa exact W462](https://www.pneu-evropa.cz/hankook-w462-winter-i-cept-rs3-2191503/) | Match product, quantity, pickup option, branch, and resulting total. Use the public product and terms first. Validate basket changes only in a test-owned basket. | Auto on 2026-12-10 observed Czech warehouse stock and a distinct Motol pickup option in its four-unit basket. The contact address was in Bykoš. Auto's basket evidence came from separate Playwright controls. |
| [ESO-pneu exact W462](https://www.eso-pneu.cz/hankook-w462-winter-i-cept-rs3-2191503/) | Compare the same item and pickup point across storefronts. Bind the total to the seller and basket, including its pickup fee. | Auto on 2026-12-10 observed the same Motol pickup site as Pneu-Evropa and a different total. Shared collection location is insufficient to identify an offer. |
| [Auto Jenda exact W462](https://www.pneu-jenda.cz/pneumatiky-osobni-zimni/hankook/165-65r15-81t-w462-winter-i-cept-rs3-hankook-novinka/26675) | Compare a search snippet's stock label with the same product's live selected card. Record source and timestamp on both. | Auto on 2026-12-10 saw a search result claiming stock and a DevAiAye product read saying “Na dotaz”. |
| [Mikona exact W462](https://www.mikona.eu/hankook-w462-icept-rs3-165-65-r15-81-t-zimni-2/) | Establish the product and quantity, then separately verify what fulfilment channel exists and its total for four units. | Inquisitor's 0.5.41 system Chrome MCP read and Auto both saw 20 units on the card on 2026-12-10. Auto verified a priced delivery route separately. Pickup was unconfirmed on the observed path. |
| [European Commission EPREL tyre label](https://eprel.ec.europa.eu/qr/1145494) | Follow the product-label reference from LevnéPneu. Match the manufacturer identifier to the observed listing and keep official product specifications separate from retailer pricing and availability. | Inquisitor read the Czech product sheet for manufacturer identifier 1028405. Its match supports product identification. Retail price, quantities, and pickup must come from separate offer evidence. |

On the existing PEMA route above, the 0.5.41 replay reached the Czech verification
heading in a visible-page read. The separate readiness probe had zero coherent
samples and returned `TRANSPORT_RESULT_UNAVAILABLE` within its call budget. A
local contrast also exercised a verification heading without a provider signal,
the same phrase on a button, and a product page quoting the phrase. Keep the
visible clue, probe outcome, and product evidence separate.

AnArcheolog's longer 0.5.41 system Chrome MCP observation at the same PEMA
route on 2026-12-10 returned HTTP 444 and a visible Czech heading. Automation
reported `verification-candidate` and `pending`; the explicitly scoped heading
returned `observed-marker`. Keep both outcomes as distinct samples of the same
route. The complete classification depends on a coherent observation.

## International storefronts and marketplaces

Observed on 2026-12-02 in Windows system Chrome using DevAiAye 0.5.13 and
`playwright-extension-pages`. Source for all rows is the AnArcheolog run
`outputs/devaiaye-global-shops-20261202/` in the workspace. The public
search and product URLs select particular markets. Recheck the language,
currency and destination before comparing claims. Report access boundaries
as observed on that run. Use the same tab for recovery where practical.
Keep the product, seller, variant and capture time attached to price and
availability. Exercise public information and reversible local selection.
Stop before checkout, entering a personal address or altering account settings.

| Target | Task and observable result | Dated observation |
| --- | --- | --- |
| [Amazon US results](https://www.amazon.com/s?k=logitech+mx+master+3s) | Match exact product, condition and seller in one card. Exclude accessories and keep delivery separate. | Main selector missed. Bounded body saw names before prices. Targeted card read found the requested mouse without a price and a similarly named sponsored **case** with a price. |
| [eBay results](https://www.ebay.com/sch/i.html?_nkw=logitech+mx+master+3s) | Bind condition, item price and shipping to one explicit listing ID and display currency. | Cheap body read showed query suggestions. `.srp-results` surfaced multiple CZK offers. An arbitrary numbered card yielded a USD amount without the requested model. |
| [AliExpress USB-C hub results](https://www.aliexpress.com/w/wholesale-usb-c-hub.html) | Verify one item, selected SKU, destination, displayed price and delivery. Separate the 30-day lowest price. | Initial read missed price signals. The 2026-12-02 retest with a prefix-aware matcher and scoped cards recovered the displayed price and the labelled 30-day figure. Native ARIA confirmed the distinction on the first card. |
| [AliExpress sweater vest results](https://www.aliexpress.com/w/wholesale-sweater-vest.html) | Bind a CZK price to one product ID. Detect repeated currency-amount fragments from the same card and verify the value with native ARIA. | User-supplied entry, 2026-12-02. DevAiAye observed 24 product links. Two selected cards yielded distinct IDs and displayed prices. Each DOM card repeated its amount without a separator, while native ARIA confirmed one price on the first card. |
| [Temu search](https://www.temu.com/search_result.html?search_key=usb%20c%20hub) | Distinguish productive search from a login, consent-only view or invisible placeholder in the original tab. Compare meaningful rendered text and a product-card predicate. | An earlier navigation ended at `/login.html`. On 2026-12-10 AnArcheolog observed HTTP 200 with a body of 300 zero-width characters and no visible search results in a 0.5.41 sample. An alternate sample showed consent UI. |
| [Temu CZ category](https://www.temu.com/cz-en/c/womens-t-shirt-o4-1891.html) | Open the direct local category and verify the final route, public product cards and displayed prices. Compare against the search entry. | Same Chrome provider and version, user-supplied entry. Navigation reported success but the tab ended at `/login.html`. Body read yielded 28 characters, zero product matches, zero product links and no prices. Readiness reported `usable-provisional` with task state `unknown`. |
| [Walmart US results](https://www.walmart.com/search?q=logitech+mx+master+3s) | Reconcile numeric page text and accessible price for one item ID. Distinguish previous price, shipping and named-store pickup. | On the same card text read yielded both `$96.49` and `$9649`. Native ARIA returned the labelled current `$96.49` and previous `$119.99`. A second card had the corresponding `$89.99` and `$8999` pattern. |
| [Etsy search](https://www.etsy.com/search?q=handmade+ceramic+mug) | Distinguish a temporarily unreadable search view from public offers. Compare a canonical catalogue view for the same topic. | Search initially had neither readable scope. [Canonical market view](https://www.etsy.com/market/handmade_ceramic_mug) returned CZK cards, ads, original prices and shipping claims together. |
| [Alibaba B2B](https://www.alibaba.com/trade/search?SearchText=usb+c+hub) | Find an actual supplier card. Keep unit-price range, minimum order, sample and shipping separate. | Route landed at `/search/page`. The short read gave a search match without an offer price or confirmed MOQ. |
| [Shopee Singapore](https://shopee.sg/search?keyword=usb%20c%20hub) | Determine whether the original tab has real Singapore offers, a loading shell or a documented access issue. | No main scope. Body read had 20 characters and no target. Readiness could not get a result from the transport. |
| [Lazada Singapore](https://www.lazada.sg/catalog/?q=usb+c+hub) | Bind exact item and amount within one card. Separate nearby counts and confirm the actual destination and currency. | Redirected to the USB-C hub tag. The body found products and amount-like fields only after the main selector missed and stopped at the node cap. |
| [Mercado Libre México](https://listado.mercadolibre.com.mx/logitech-mx-master-3s) | Track final route and confirm whether it belongs to a public offer or an account-verification view. | Successful navigation ended at `/gz/account-verification`; no offer was observed and readiness remained provisional. |
| [Coupang Korea](https://www.coupang.com/np/search?q=MX+Master+3S) | Record refusal separately from a zero-results page. Inspect the original navigation and passive state. | No expected result, with readiness reporting `failed-observed` and `http-forbidden`. |
| [JD China](https://search.jd.com/Search?keyword=MX%20Master%203S) | Require public card and price evidence before marking a search usable. | Both selected scopes were unavailable even though one readiness snapshot reported `usable-provisional` with the task unverified. |
| [SHEIN search](https://www.shein.com/pdsearch/white%20t-shirt/) | Recognize the final checkpoint route, keep its provenance and leave readiness unresolved until offer evidence exists. | Redirected to host `euqs.shein.com` at `/risk/challenge`. Body was empty and verification classification did not mark a candidate. |
| [Zara CZ search](https://www.zara.com/cz/cs/search?searchTerm=tricko) | Recover actual search cards when the chosen landmark has no content. Bind price, size and colour locally. | Main read returned zero matches and prices. Body returned relevant Czech cards and Kč price signals before the node cap. |
| [Nike CZ product](https://www.nike.com/cz/t/panske-boty-nike-air-force-1-07-n8juM1H2/CW2288-111) | Select an ordinary visible size control and verify checked state for the exact shoe variant before interpreting its availability. | ARIA identified EU 42 as an available control and preflight found it unique, visible and enabled. Centre hit test returned false. Selection remained unconfirmed. Price on the Czech product view was displayed in euros. |
| [Zalando DE search](https://www.zalando.de/katalog/?q=air+force+1) | Verify market after locale redirect. Associate actual euro price and status with a size on one product card. | Redirected to `en.zalando.de/catalogue/`. Main missed; body yielded a bounded mix of offers and prices. |
| [Vinted CZ search](https://www.vinted.cz/catalog?search_text=nike%20air%20force%201) | Keep item price, price with buyer protection and shipping distinct. Locate one listing beyond the query echo. | Main gave one requested phrase and numerous money fields; two individual listing links yielded zero text in the scoped read. |
| [Apple CZ configurator](https://www.apple.com/cz/shop/buy-mac/macbook-air) | Tie the price to screen size, memory and storage after the relevant selection. Keep the starting price separate. | The scoped main selector was unavailable in both passes. Body exposed the purchase entry and an amount but did not qualify a specific configuration before the node cap. |
| [Samsung CZ configurator](https://www.samsung.com/cz/smartphones/galaxy-s26-ultra/buy/) | Find selected storage and colour and bind the actual device price, bundle and trade-in separately. | Main selector failed twice. Bounded body returned zero product text and price markers before its node cap. |
| [Dell US laptops](https://www.dell.com/en-us/shop/dell-laptops/scr/laptops) | Distinguish a filter threshold and teaser from a price for the selected hardware configuration. | Navigation resolved a different listing path. Early main read reached laptop headings and an amount, then stopped at its node cap before binding an offer. |
| [IKEA CZ BILLY](https://www.ikea.com/cz/cs/p/billy-knihovna-bila-00263850/) | Resolve article, labelled price and delivery or store availability independently. | Read produced product headings with no currency-price match in two passes. Native ARIA found a separate delivery and stock control; store availability was unverified. |
| [Wayfair US bookcases](https://www.wayfair.com/keyword.php?keyword=bookcase) | Verify actual furniture cards and variants after a redirect to a category path. | Category opened but main selector missed. Broad body exhausted the character cap without a confirmed bookcase price. |
| [iHerb vitamin D3](https://www.iherb.com/search?kw=vitamin+d3) | Follow destination locale and bind dosage, unit count and currency to a card. | Redirected to `cz.iherb.com/search`. Main missed and the body consumed its node budget before any readable product text. |
| [Sephora US search](https://www.sephora.com/search?keyword=moisturizer) | Record selector availability and same-tab document state before narrowing to an actual item. | Main selector missed; body returned `READ_PAGE_SCOPE_EVALUATION_TIMEOUT`. No verified offer. |
| [Carrefour France search](https://www.carrefour.fr/s?q=cafe) | Bind a commercial offer and unit price to the delivery or collection area; treat search text separately. | Product-topic hints appeared, but neither main nor body found a price before the node cap. No location change was made. |
| [Costco US search](https://www.costco.com/CatalogSearch?keyword=coffee) | Test price disclosure, the selected warehouse context and any observed member condition separately. | The route changed to `/s`; bounded main and body found coffee mentions without a price signal. Cause remained unresolved. |
| [Steam search](https://store.steampowered.com/search/?term=Portal+2) | Separate the release date and price and verify the game, bundle or DLC via the individual row. | Main missed. One scoped row returned a paid Portal 2 offer, a second matching row returned no price signal. The broad list contained year and price together. |
| [DigiKey US search](https://www.digikey.com/en/products?keywords=LM358P) | Detect a passive verification state and verify exact part, packaging, inventory and tiered price only in an available product view. | Search remained `verification-candidate` and `pending`. A read of the official part page likewise found no main scope. |

### Additional storefront task checks

Observed by Axiom on 2026-12-02 in Windows system Chrome through the managed
DevAiAye 0.5.13 stdio MCP and `playwright-extension-pages`. The workspace
receipts and runner are under
`World Of Tanks/wot-target-probe/analysis/devaiaye-global-shops-20261202-axiom/`.
These rows exercise both large retailers and specialist purchase flows. Check
the exact SKU, selected options, applicable market and currency before
interpreting surrounding prices or claiming fulfillment.

| Target | Task and observable result | Dated observation |
| --- | --- | --- |
| [Amazon DE product](https://www.amazon.de/dp/B07W4DGFSM) | Extract the exact ASIN offer, selected color, item price, seller and shipper from the buying panel. Confirm language and distinguish promotional or payment cues. | The German URL rendered a Czech product title and availability text. The broad text included `0€` and `5€` cues. Neither cue alone established the item price. |
| [Rakuten Ichiba JP](https://search.rakuten.co.jp/search/mall/MX+Master+3S/) | Pick an exact mouse listing. Verify the merchant and distinguish yen price, loyalty points and shipping. | `main` was unavailable. The body found product text, yen amounts and point and shipping labels before its cap. The generic `h2` ARIA scope was ambiguous and the amounts were unbound to a selected listing. |
| [LEGO Pick a Brick GB](https://www.lego.com/en-gb/pick-and-build/pick-a-brick?appearsIn=21131) | Bind the color-specific element, common design ID, quantity in set and unit price to one tile. Keep the buyer's quantity and fees separate. | The main read exposed design `3001`, color, set quantity and price signals. The generic `article` scope did not resolve. A body read also included a separate £50 signal. |
| [Uniqlo CZ product](https://www.uniqlo.com/eu-cz/en/products/E465185-000/00?colorDisplayCode=58&sizeDisplayCode=002) | Read the deep-linked color and size, find the actual size control, and verify selection, stock and price for one combination. | The first-pass `radio` lookup for M returned zero candidates. Native ARIA found a button. A normal click changed the display from Men XS to Men M and ARIA confirmed `M` pressed and €19.90. |
| [Decathlon GB catalogue](https://www.decathlon.co.uk/sports/hiking/10l-and-small-backpacks/f-brand_quechua) | Resolve exact backpack, seller and price. Distinguish the site-wide pickup promise from pickup availability for one item at a named store. | Main read returned the Arpenaz 100 10 L and several prices. Body added the general Marketplace and pickup cues. A generic heading yielded multiple ARIA matches. |
| [Google Store CZ configurator](https://store.google.com/cz/config/pixel_10_pro?hl=cs) | Discover the actual storage selector. Verify model, color, capacity and price in the same tab before and after the action. | Native ARIA found a unique enabled `256 GB 32 990 Kč` button below the viewport. An ordinary click returned `TRANSPORT_RESULT_UNAVAILABLE` with unknown effect. Same-tab readback still identified the selected 128 GB Obsidian product. |
| [StockX GB product](https://stockx.com/en-gb/adidas-samba-og-cloud-white-core-black-gum) | Separate Buy Now, last sale, related items, size and displayed currency. Bind the offer to IH6820 and a specified size. | The `/en-gb/` route displayed `US$` values and a Buy Now cue. The general read did not establish a size-specific offer. |
| [B&H headphones catalogue](https://www.bhphotovideo.com/c/buy/active-noise-canceling-headphones/ci/59149/cp/13296%2B8565%2B12568%2B59149) | Verify one SKU via the card and the [exact product](https://www.bhphotovideo.com/c/product/1894980-REG/sony_wh1000xm6_b_wh_1000xm6_noise_canceling_wireless_over_ear.html). Compare the focused product read with a wider read that includes an accessory. Keep current and previous prices, savings and filter counts separate. The regression is qualifying an amount from the accessory or the wrong price role for the target SKU. | Category text contained `$34800` and fused filter labels such as `In Stock275`. Product SOWH1000XM6B returned `$348.00`, `$458.00` and a separate savings amount. The 2026-12-03 UTC working-tree retest also read separate `$110.00` and `$53.99` amounts from related items on the product page. |
| [CDJapan Blu-ray](https://www.cdjapan.co.jp/product/ASBDP-1298) | Bind edition, region, subtitles and shipping availability to the exact release. Separate other editions, tax-inclusive display and converted currency. | `main` missed. The body recovered ASBDP-1298 content with English subtitles, region free, stock and several yen/USD amounts. The broader read also included neighboring releases. |
| [Fnac FR search](https://www.fnac.com/SearchResult/ResultList.aspx?Search=Logitech+MX+Master+3S) | Distinguish an observed access boundary from an empty search while preserving the original navigation evidence. | Navigation reported success with an HTTP 403 response. Same-tab passive readiness reported a verification candidate. No offer was verified. |
| [Best Buy US search](https://www.bestbuy.com/site/searchpage.jsp?st=sony+wh-1000xm6) | Require an actual headphone result before comparing new and open-box offers. Preserve the readiness and task-specific conclusions independently. | HTTP 200 on the requested route. Two reads returned a 222-character body without the model or offers. Readiness stayed `usable-provisional` with task state `unknown`. |
| [MUJI EU search](https://www.muji.eu/search.php?search_query=aroma+diffuser) | Separate a search result for an ultrasonic diffuser from best sellers and fragrance accessories. Resolve a card before assigning price or stock. | The body contained a Best Sellers diffuser label and several prices. The chosen native article selector was ambiguous. Exact offer and stock were not established. |
| [eBay DE search](https://www.ebay.de/sch/i.html?_nkw=logitech+mx+master+3s) | Bind listing ID, condition, item price, currency and shipping. Exclude filter numbers and search suggestions. | `main` was unavailable and the ARIA result for the list was empty. The clipped body yielded terms and amounts in more than one currency with no selected listing. |
| [Newegg US search](https://www.newegg.com/p/pl?d=logitech+mx+master+3s) | Recognize the access boundary before attempting to distinguish new, refurbished and marketplace offers. | Navigation reported HTTP 403. Passive readiness returned a verification candidate. No offer was verified. |
| [GOG game](https://www.gog.com/en/game/cyberpunk_2077) | Resolve base game, Ultimate Edition and the DLC individually. Verify the price for each edition before comparing. | A successful `main` read returned zero characters, while `body` and the native heading confirmed the game. The bounded body contained edition and DLC text without a verified price. |

## Multi-market comparison, classifieds, property, and groceries

Observed on 2026-12-05 in DevAiAye 0.5.37, system Google Chrome
158.0.8127.108, Windows 11 Pro version 26H2 build 26300.10075, using
the scoped Playwright Extension provider. The 77 entry observations covered
18 services. Each price and access observation is a dated sample from this
profile. A supplemental dm pass adds five official product routes under
the same release. The local audit evidence is
`outputs/devaiaye-0537-marketplaces-20261205/REPORT.md`.

### Keep locale and market evidence separate

Record these independently before comparing amounts or confirming stock:

- **Requested destination and actual commerce market.** Retain the requested
  URL, final path, marketplace or city indicator, and any redirect. Search
  country hints, country domains and a translated interface do not establish
  a delivery destination. Verify the destination or name the uncertainty.
- **Language, number format and currency.** Keep requested language, observed
  document language, printed currency and any explicit currency selector or
  conversion separate. Distinguish currencies sharing a symbol. Preserve
  local number text, narrow spaces and split minor units. Compare the same
  product and offer across independent setting changes.
- **Setting dependencies.** Treat storefront, search region, interface
  language, numeric locale, display currency, payment currency and delivery
  or pickup location as separate observations. For one stable item, vary one
  setting at a time where supported, then re-read all observed settings and
  the offer. Record forced changes, unavailable options and settings that
  apply to the account or only to the current session. A locale toggle need
  not leave the assortment invariant, and a currency conversion is not a
  second independent locale price. Use supported controls and preserve the
  user's settings. [Allegro location settings](https://allegro.cz/moje-allegro/muj-ucet/nastaveni-lokalizace)
  · [Vinted account country](https://www.vinted.com/help/399/1231-land-auf-vinted-andern)
- **Fulfilment and account state.** Record delivery zone or pickup branch,
  store and seller, item condition, variant and quantity. Keep anonymous,
  signed-in, subscriber and coupon-dependent observations distinct.
  Location and branch inputs can change visibility, price and inventory.
  Use an isolated profile for tests requiring account or address changes.
- **Amount and time.** Bind current, former and lowest historical price,
  unit price, deposit, instalment, bid, buy-now, protection, shipping, tax and
  promo total to their source and exact card. Preserve the observed time and
  timezone for countdowns or rolling promotions. For a virtualized list or a
  dated auction, establish current availability independently.
- **Page, search and action proof.** Retain the original tab and its document
  identity. Record HTTP response, current render and actual task success
  independently. A query echo, related items, footer, sponsored result or
  recommended regional listing alone cannot satisfy a result postcondition.
  Preserve the selected link or listing ID and compare the final record.
  Exercise public browsing and reversible local controls.

Use the Google CZ/US and language-only contrasts below to distinguish
result-market signals from browser location. The CZ+English probe showed
CZK tokens. The US+Czech probe showed US-dollar labels. The Amazon.de probes
both displayed Czech UI and CZK tokens even when German was requested in the
URL. The Amazon.fr probes returned English UI in this profile. These are UI
and currency observations. Verify a delivery destination separately.
Facebook's New York request resolved to a generic category route with CZK
tokens. London and Paris remained regional entry routes while the interface
language was Czech. [Google market support](https://support.google.com/merchants/answer/160637?hl=en-gb)

### Discriminating cases to replay

The pinned offer workflow covers the mixed price block, separate stock
records and semantically equivalent versus changed delivery at resume. The
Battleground fixture checks unnamed links and site-path postconditions against
an unrelated origin and a similar, different item ID. In live replays, compare
the exact same SKU, market, display currency and observed stock record before
admitting dependent work.
[Offer workflow](docs/REPOSITORY_CHECKS.md#offer-workflow)
[Browser fixture](docs/REPOSITORY_CHECKS.md#browser-fixture)

- **Rohlík rendered price fragments.** A banana card painted approximately
  3.77 CZK, struck 7.58 CZK and separately labelled 19.90 CZK/kg. The grouped
  text had a 377 token and the current-price candidate for the chosen mixed
  node was 7.58. Inspect pixels, former-price semantics and the selected
  minor-unit fragment. In a controlled replay with a matching SKU and
  currency, require the former price to leave the dependent step skipped.
- **Allegro CZ actual card.** Compare item price with a separate delivery
  label containing a zero amount. Keep it a delivery amount even if explicitly
  selected as current-price by a caller. The generic Czech listing URL gave
  HTTP 404. The category URL recovered results with offer links. Poland and
  Slovakia returned HTTP 403 in this run.
- **Auctions and classifieds.** For Aukro separate the starting/current bid,
  buy-now, countdown, and shipping. A selected card exposed 1,600 CZK and
  1,800 CZK with distinct bidder and buy-now labels. Bazoš item links can
  lead from the generic site to the category subdomain. Verify the item ID
  on the final detail page.
- **Vinted catalogue and product controls.** The Czech entry observed a
  session-refresh document before the catalogue. Once loaded, 96 item
  anchors were observed with no anchor DOM text or explicit label in one
  sample. A bounded read with independent control budgets returned 31
  item-link records in a repeat. Inspect card context, visual or accessibility
  evidence, and exact item paths. Distinguish item price, buyer protection and
  shipping.
- **Readiness and detail actions.** Alza AT showed an empty first sample and
  recovered in the same document. For an unavailable or ambiguous main
  landmark, compare a bounded body read against the actual result container.
  Check Bazoš, Sauto and Zboží detail navigation by item path. Preserve the
  Allegro command receipt and same-tab readback separately when their
  postcondition observations differ.
- **Sponsored and geographic results.** For Google Shopping verify the
  actual product and seller before comparing localized results. On Sreality
  distinguish a regional suggestion from the filtered list by its card
  owner. Compare apartment list price, monthly rent, fees, deposit and
  price per area in separate fields.
- **Grocery fulfilment.** Check Košík CZ/SK and Rohlík's local storefronts
  for per-piece, unit, quantity and member prices, package size and
  selected delivery zone. A home page showing products and amounts does
  not establish delivery or stock for an unobserved address. Rohlík,
  Knuspr and Gurkerl are local brands of the same group.
  [Rohlik Group markets](https://www.rohlik.group/countries)

### Audited entry routes

The first price tokens show that amounts were rendered in a particular form.
They may come from separate cards, amounts or site areas. A bare $ is recorded
as a symbol. The entry observations do not prove the currency of an exact
offer. Historical 404 and 403 rows are useful access and false-success
controls. Alza's UK storefront states on its entry page that sales have
been suspended permanently.

| Service and requested variant | Dated observation |
| --- | --- |
| [Allegro · CZ generic route control](https://allegro.cz/listing?string=logitech+mx+master+3s) | HTTP 404 · cs · entry-path control |
| [Allegro · CZ working category](https://allegro.cz/kategorie/mysi-bezdratove-4575?string=Logitech+MX+Master+3S&vyrobce=Logitech) | HTTP 200 · cs · CZK tokens |
| [Allegro · PL](https://allegro.pl/listing?string=logitech+mx+master+3s) | HTTP 403 · cs |
| [Allegro · SK](https://allegro.sk/vyhladavanie?string=logitech+mx+master+3s) | HTTP 403 · cs |
| [Alza · AT](https://www.alza.at/search.htm?exps=logitech+mx+master+3s) | HTTP 200 · de-AT · navigation command timed out or returned uncertain · empty first native sample |
| [Alza · CZ](https://www.alza.cz/search.htm?exps=logitech+mx+master+3s) | HTTP 200 · cs-CZ |
| [Alza · DE](https://www.alza.de/search.htm?exps=logitech+mx+master+3s) | HTTP 200 · de-DE · navigation command timed out or returned uncertain · EUR tokens |
| [Alza · EN-CZ](https://www.alza.cz/EN/search.htm?exps=logitech+mx+master+3s) | HTTP 200 · en-GB |
| [Alza · global English entry](https://www.alzashop.com/) | HTTP 403 · cs-cz |
| [Alza · GB-retired](https://www.alza.co.uk/) | HTTP 403 · cs-cz · retired storefront and current access boundary |
| [Alza · SK](https://www.alza.sk/search.htm?exps=logitech+mx+master+3s) | HTTP 200 · sk-SK · navigation command timed out or returned uncertain · EUR tokens |
| [Amazon · AT-DE](https://www.amazon.de/s?k=logitech+mx+master+3s&language=de_AT) | HTTP 200 · cs-cz · CZK tokens |
| [Amazon · DE host, German UI requested](https://www.amazon.de/s?k=logitech+mx+master+3s&language=de_DE) | HTTP 200 · cs-cz · CZK tokens |
| [Amazon · FR host, French UI requested](https://www.amazon.fr/s?k=logitech+mx+master+3s&language=fr_FR) | HTTP 200 · en-gb · EUR, $ symbol tokens |
| [Amazon · CZ-DE](https://www.amazon.de/s?k=logitech+mx+master+3s&language=cs_CZ) | HTTP 200 · cs-cz · CZK tokens |
| [Amazon · DE](https://www.amazon.de/s?k=logitech+mx+master+3s) | HTTP 200 · cs-cz · CZK tokens |
| [Amazon · FR](https://www.amazon.fr/s?k=logitech+mx+master+3s) | HTTP 200 · en-gb · navigation command timed out or returned uncertain · EUR, $ symbol tokens |
| [Amazon · GB](https://www.amazon.co.uk/s?k=logitech+mx+master+3s) | HTTP 200 · en-gb · empty first native sample |
| [Amazon · PL](https://www.amazon.pl/s?k=logitech+mx+master+3s) | HTTP 503 |
| **Amazon · US** (existing entry: Amazon US results in International storefronts and marketplaces) | HTTP 200 · en-us · $ symbol tokens |
| [Aukro · AT](https://aukro.at/vysledky-vyhledavani?text=logitech+mx+master+3s) | HTTP 200 · de · EUR tokens |
| [Aukro · CZ](https://aukro.cz/vysledky-vyhledavani?text=logitech+mx+master+3s) | HTTP 200 · cs · CZK tokens |
| [Aukro · CZ-category](https://aukro.cz/bezdratove-mysi?page=2) | HTTP 200 · cs · CZK tokens |
| [Aukro · DE](https://aukro.de/vysledky-vyhledavani?text=logitech+mx+master+3s) | HTTP 200 · de · EUR tokens |
| [Aukro · PL](https://aukro.pl/vysledky-vyhledavani?text=logitech+mx+master+3s) | HTTP 200 · pl · navigation command timed out or returned uncertain · PLN tokens |
| [Aukro · SK](https://aukro.sk/vysledky-vyhledavani?text=logitech+mx+master+3s) | HTTP 200 · sk · EUR tokens |
| [Bazoš · CZ](https://www.bazos.cz/search.php?hledat=logitech+mx+master+3s) | HTTP 200 · cs · CZK tokens |
| [Bazoš · SK](https://www.bazos.sk/search.php?hledat=logitech+mx+master+3s) | HTTP 200 · sk · EUR tokens |
| [Bezrealitky · CZ](https://www.bezrealitky.cz/vypis/nabidka-prodej/byt/praha) | HTTP 200 · cs · CZK tokens |
| [Bezrealitky · EN-CZ](https://www.bezrealitky.com/search) | HTTP 200 · en · CZK tokens |
| [Bezrealitky · SK](https://www.bezrealitky.sk/vypis/ponuka-predaj/byt) | HTTP 200 · sk · EUR tokens |
| [Facebook Marketplace · AT](https://www.facebook.com/marketplace/vienna/search/?query=bicycle) | HTTP 200 · cs |
| [Facebook Marketplace · CZ](https://www.facebook.com/marketplace/prague/search/?query=bicycle) | HTTP 200 · cs · CZK tokens |
| [Facebook Marketplace · DE](https://www.facebook.com/marketplace/berlin/search/?query=bicycle) | HTTP 200 · cs |
| [Facebook Marketplace · FR](https://www.facebook.com/marketplace/paris/search/?query=bicycle) | HTTP 200 · cs · EUR tokens |
| [Facebook Marketplace · GB](https://www.facebook.com/marketplace/london/search/?query=bicycle) | HTTP 200 · cs · GBP tokens |
| [Facebook Marketplace · PL](https://www.facebook.com/marketplace/warsaw/search/?query=bicycle) | HTTP 200 · cs · PLN tokens |
| [Facebook Marketplace · SK](https://www.facebook.com/marketplace/bratislava/search/?query=bicycle) | HTTP 200 · cs |
| [Facebook Marketplace · US](https://www.facebook.com/marketplace/newyork/search/?query=bicycle) | HTTP 200 · cs · generic category route; no New York proof · CZK tokens |
| [Google Shopping · AT](https://www.google.com/search?udm=28&hl=de&gl=at&q=logitech+mx+master+3s) | HTTP 200 · de-AT · EUR tokens |
| [Google Shopping · CZ market hint, English UI](https://www.google.com/search?udm=28&hl=en&gl=cz&q=logitech+mx+master+3s) | HTTP 200 · en-CZ · CZK, EUR tokens |
| [Google Shopping · US market hint, Czech UI](https://www.google.com/search?udm=28&hl=cs&gl=us&q=logitech+mx+master+3s) | HTTP 200 · cs-US · EUR, GBP, USD label tokens |
| [Google Shopping · CZ](https://www.google.com/search?udm=28&hl=cs&gl=cz&q=logitech+mx+master+3s) | HTTP 200 · cs · CZK tokens |
| [Google Shopping · DE](https://www.google.com/search?udm=28&hl=de&gl=de&q=logitech+mx+master+3s) | HTTP 200 · de · EUR tokens |
| [Google Shopping · FR](https://www.google.com/search?udm=28&hl=fr&gl=fr&q=logitech+mx+master+3s) | HTTP 200 · fr · EUR tokens |
| [Google Shopping · GB](https://www.google.com/search?udm=28&hl=en&gl=gb&q=logitech+mx+master+3s) | HTTP 200 · en-GB · GBP tokens |
| [Google Shopping · PL](https://www.google.com/search?udm=28&hl=pl&gl=pl&q=logitech+mx+master+3s) | HTTP 200 · pl · PLN tokens |
| [Google Shopping · SK](https://www.google.com/search?udm=28&hl=sk&gl=sk&q=logitech+mx+master+3s) | HTTP 200 · sk · EUR tokens |
| [Google Shopping · US](https://www.google.com/search?udm=28&hl=en&gl=us&q=logitech+mx+master+3s) | HTTP 200 · en · EUR, $ symbol tokens |
| [Heureka · CZ](https://www.heureka.cz/?h%5Bfraze%5D=logitech+mx+master+3s) | HTTP 200 · cs · CZK tokens |
| **Heureka · SK** (existing entry: Heureka SK MX Master 3S in Price normalization regressions) | HTTP 200 · sk · EUR tokens |
| [Košík · CZ](https://www.kosik.cz/) | HTTP 200 · cs · CZK tokens |
| [Košík · CZ product card](https://www.kosik.cz/p9187-penam-toustis-svetly) | HTTP 200 · cs · CZK tokens |
| [Košík · SK](https://www.kosik.sk/) | HTTP 200 · sk · EUR tokens |
| [Rohlík Group · AT](https://www.gurkerl.at/) | HTTP 200 · de-AT · EUR tokens |
| [Rohlík Group · CZ](https://www.rohlik.cz/) | HTTP 200 · cs-CZ · CZK tokens |
| [Rohlík Group · DE](https://www.knuspr.de/) | HTTP 200 · de-DE |
| [Rohlík Group · EN-CZ](https://www.rohlik.cz/en-CZ/nastejno) | HTTP 200 · en-CZ · CZK tokens |
| [Sauto · CZ](https://www.sauto.cz/inzerce/osobni/skoda/octavia) | HTTP 200 · cs · CZK tokens |
| [Sbazar · CZ](https://www.sbazar.cz/hledej/logitech%20mx%20master%203s) | HTTP 200 · cs · CZK tokens |
| [Sreality · CZ](https://www.sreality.cz/hledani/prodej/byty/praha) | HTTP 200 · cs · CZK tokens |
| [Sreality · EN-CZ](https://www.sreality.cz/en/search/for-sale/apartments/praha) | HTTP 200 · en · CZK tokens |
| [Sreality · CZ rental search](https://www.sreality.cz/hledani/pronajem/byty/praha) | HTTP 200 · cs · CZK tokens |
| [Srovname · CZ query route control](https://www.srovname.cz/q/logitech+mx+master+3s/) | HTTP 404 · cs · entry-path control · CZK tokens |
| [Srovname · CZ-product](https://www.srovname.cz/logitech-mx-master-3s-graphite/srovnani-cen/k.5211944) | HTTP 200 · cs · CZK tokens |
| [TipCars · CZ](https://www.tipcars.com/skoda-octavia/) | HTTP 200 · cs · CZK tokens |
| [TipCars · SK](https://www.tipcars.sk/skoda-octavia/) | HTTP 200 · CZK, EUR tokens |
| [Vinted · AT](https://www.vinted.at/catalog?search_text=nike%20air%20force%201) | HTTP 200 · de-AT · EUR tokens |
| **Vinted · CZ** (existing entry: Vinted CZ search in International storefronts and marketplaces) | HTTP 200 · en · initial refresh document; later catalogue observed · empty first native sample |
| [Vinted · DE](https://www.vinted.de/catalog?search_text=nike%20air%20force%201) | HTTP 200 · en-DE · EUR tokens |
| [Vinted · FR](https://www.vinted.fr/catalog?search_text=nike%20air%20force%201) | HTTP 200 · en-FR · EUR tokens |
| [Vinted · GB](https://www.vinted.co.uk/catalog?search_text=nike%20air%20force%201) | HTTP 200 · en-GB · GBP tokens |
| [Vinted · PL](https://www.vinted.pl/catalog?search_text=nike%20air%20force%201) | HTTP 200 · en-PL · PLN tokens |
| [Vinted · SK](https://www.vinted.sk/catalog?search_text=nike%20air%20force%201) | HTTP 200 · sk-SK · EUR tokens |
| [Vinted · US](https://www.vinted.com/catalog?search_text=nike%20air%20force%201) | HTTP 200 · en-US · $ symbol tokens |
| [Zboží · CZ](https://www.zbozi.cz/hledani/?q=logitech+mx+master+3s) | HTTP 200 · cs · CZK tokens |
| [Zboží · CZ-product](https://www.zbozi.cz/vyrobek/logitech-mx-master-3s/) | HTTP 200 · cs · CZK tokens |

### dm · same product across five storefronts

The shared dm item number is `1691474`. Where the page exposes it, use
GTIN `4066447952971` to cross-check the 150 ml pack and exclude lookalike
sizes. Compare the item amount, unit basis, tax, shipping cost or threshold,
loyalty point conversion and branch stock separately. Official corporate
market coverage lists these five requested countries. A directory page,
same-language interface or similar brand elsewhere is not a local shop.
[Official dm market coverage](https://www.dm.de/unternehmen/unternehmenszahlen)

| Route | Discriminating task and dated observation |
| --- | --- |
| [dm CZ · Balea med 150 ml](https://www.dm.cz/p/d/1691474/balea-med-pletovy-myci-gel-ultra-sensitive) | HTTP 200 · cs · 85.50 CZK per pack vs 57.00 CZK per 100 ml. Separate 25 CZK per loyalty point and express pickup from item price and online availability. A promotional header can precede the product heading. |
| [dm SK · Balea med 150 ml](https://www.mojadm.sk/p/d/1691474/balea-med-cistiaci-pletovy-gel-ultra-sensitive) | HTTP 200 · sk · 3.95 EUR per pack vs 2.63 EUR per 100 ml. Verify the branch dialog and city suggestions, and isolate the 49 EUR shipping threshold and the 1 EUR per point line. |
| [dm DE · Balea med 150 ml](https://www.dm.de/p/d/1691474/balea-med-waschgel-ultra-sensitive) | HTTP 200 · de · 2.95 EUR per pack vs 19.67 EUR per litre. Separate online availability, local store, price and shipping. An early read can precede usable product content. |
| [dm AT · Balea med 150 ml](https://www.dm.at/p/d/1691474/balea-med-waschgel-ultra-sensitive) | HTTP 200 · de · 3.75 EUR per pack vs 2.50 EUR per 100 ml. Same language and currency as Germany, different market, price and unit basis. Check branch chooser with a same-tab postcondition after an uncertain action. AnArcheolog's 0.5.39 Windows Chrome audit on 2026-12-05–06 observed VAT wording with a percentage here. Use the same price node to establish the tax basis and a separate fixture for an intentional mismatch. |
| [dm PL · Balea med 150 ml](https://www.dm.pl/p/d/1691474/balea-med-zel-do-mycia-twarzy-ultra-sensitive) | HTTP 200 · pl · 15.45 PLN per pack vs 10.30 PLN per 100 ml. The branch dialog returned several places named Warszawa. Verify geographic hierarchy and exact store before claiming local stock. |

Controlled cases on 0.5.37 confirmed that a points conversion or the
minimum order amount can qualify as the current product price when the
caller selects the wrong field and the SKU and currency still match.
Keep the matching pack price, the matched unit denominator and the
correctly rejected shipping-threshold controls together in this exercise.
For a persisted comparison, pause after verifying the original item and
resume after a material fulfilment change at the same numerical amount.
Use shipping included versus charged separately, an explicitly checked
delivery charge, and equivalent wording for unchanged terms as controls.
Check the dependent step and which saved evidence it uses.

### Electronics, local chains, and promotional flyers

Public regression routes for the 2026-12-05 Windows Chrome audit on
DevAiAye 0.5.37. Country labels identify the requested route. Check the
final hostname, market and type of storefront. A redirected legacy brand,
a store finder and a country-specific e-commerce site exercise different
requirements. The [Lidl country directory](https://info.lidl/en/media-room/countries)
and [Kaufland marketplace directory](https://www.kauflandglobalmarketplace.com/en/)
provide country provenance. [PENNY's directory](https://www.penny.eu/)
lists CZ, DE and AT among the requested markets.

| Route | Regression task |
| --- | --- |
| [Datart · CZ](https://www.datart.cz/) | Separate current, old and instalment amounts. Treat legacy Slovak redirects as continuity evidence and verify the final seller. |
| [Datart · SK-legacy](https://www.datart.sk/) | Separate current, old and instalment amounts. Treat legacy Slovak redirects as continuity evidence and verify the final seller. |
| [TSBohemia · CZ](https://www.tsbohemia.cz/) | Identify the exact manufacturer part number and tax basis. Compare stock, branch pickup and shipping. |
| [Mironet · CZ](https://www.mironet.cz/) | Separate customer price and payment terms. Confirm final market and shipping before comparing Czech and Slovak entries. |
| [Mironet · SK](https://www.mironet.sk/) | Separate customer price and payment terms. Confirm final market and shipping before comparing Czech and Slovak entries. |
| [Planeo · CZ](https://www.planeo.cz/) | Distinguish online stock, specific shop inventory, protection and delivery. Keep identical variants and package contents together. |
| [Planeo · SK](https://www.planeo.sk/) | Distinguish online stock, specific shop inventory, protection and delivery. Keep identical variants and package contents together. |
| [Smarty · CZ](https://www.smarty.cz/) | Use manufacturer code. Distinguish new, used, open-box, trade-in and retailer coupon prices. |
| [Smarty · SK](https://www.smarty.sk/) | Use manufacturer code. Distinguish new, used, open-box, trade-in and retailer coupon prices. |
| [Expert · CZ](https://www.expert.cz/) | Confirm the local organisation and selected dealer before using an offer. Mark unavailable or unrelated brand routes separately. |
| [Expert · DE](https://www.expert.de/) | Confirm the local organisation and selected dealer before using an offer. Mark unavailable or unrelated brand routes separately. |
| [Expert · AT](https://www.expert.at/) | Confirm the local organisation and selected dealer before using an offer. Mark unavailable or unrelated brand routes separately. |
| [Expert · FR domain control](https://www.expert.fr/) | Confirm the local organisation and selected dealer before using an offer. Mark unavailable or unrelated brand routes separately. |
| [Tesco · CZ](https://nakup.itesco.cz/groceries/cs-CZ/) | Compare standard and Clubcard price for one GTIN. Observe delivery market, booking slot, quantity and package basis independently. |
| [Tesco · SK](https://potravinydomov.itesco.sk/groceries/sk-SK/) | Compare standard and Clubcard price for one GTIN. Observe delivery market, booking slot, quantity and package basis independently. |
| [Tesco · GB](https://www.tesco.com/groceries/) | Compare standard and Clubcard price for one GTIN. Observe delivery market, booking slot, quantity and package basis independently. |
| [Kaufland · CZ](https://www.kaufland.cz/) | Determine whether the route is the marketplace or retail flyer. Bind seller, shipping and return policy to each offer. |
| [Kaufland · SK](https://www.kaufland.sk/) | Determine whether the route is the marketplace or retail flyer. Bind seller, shipping and return policy to each offer. |
| [Kaufland · DE](https://www.kaufland.de/) | Determine whether the route is the marketplace or retail flyer. Bind seller, shipping and return policy to each offer. |
| [Kaufland · AT](https://www.kaufland.at/) | Determine whether the route is the marketplace or retail flyer. Bind seller, shipping and return policy to each offer. |
| [Kaufland · PL](https://www.kaufland.pl/) | Determine whether the route is the marketplace or retail flyer. Bind seller, shipping and return policy to each offer. |
| [Kaufland · FR](https://www.kaufland.fr/) | Determine whether the route is the marketplace or retail flyer. Bind seller, shipping and return policy to each offer. |
| [Penny · CZ](https://www.penny.cz/) | Compare the current and next-week offers, old, regular promotion, app and unit amounts. Verify selected store and promotion validity locally. |
| [Penny · DE](https://www.penny.de/) | Compare the current and next-week offers, old, regular promotion, app and unit amounts. Verify selected store and promotion validity locally. |
| [Penny · AT](https://www.penny.at/) | Compare the current and next-week offers, old, regular promotion, app and unit amounts. Verify selected store and promotion validity locally. |
| [Billa · CZ](https://www.billa.cz/) | Separate current promotion, loyalty amount, deposit, unit rate and local store or delivery context. |
| [Billa · SK](https://www.billa.sk/) | Separate current promotion, loyalty amount, deposit, unit rate and local store or delivery context. |
| [Billa · AT](https://www.billa.at/) | Separate current promotion, loyalty amount, deposit, unit rate and local store or delivery context. |
| [Albert · CZ](https://www.albert.cz/) | Capture loyalty/app requirement and start/end dates. Check store applicability independently. |
| [Lidl · CZ](https://www.lidl.cz/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [Lidl · SK](https://www.lidl.sk/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [Lidl · DE](https://www.lidl.de/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [Lidl · AT](https://www.lidl.at/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [Lidl · PL](https://www.lidl.pl/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [Lidl · FR](https://www.lidl.fr/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [Lidl · GB](https://www.lidl.co.uk/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [Lidl · US](https://www.lidl.com/) | Separate local store promotions, Lidl Plus offer and shippable online listing. Match item condition, variant and pack. |
| [iWant · CZ](https://www.iwant.cz/) | Separate device price, buyback value and instalments. Bind storage, colour, condition and pickup branch to the amount. |
| [JRC · CZ](https://www.jrc.cz/) | Follow the published migration to Smarty and record the actual destination. Retain the original route as a redirect test. |
| [Brloh · SK](https://www.brloh.sk/) | Verify the final seller and whether a successor storefront matches the Slovak market, variant and item condition. |
| [Softcom · CZ](https://www.softcom.cz/) | Separate stock on hand, stock with supplier, lead time and final gross amount. |
| [SUNTECH · CZ](https://www.suntech.cz/) | Verify manufacturer code and stock, compare the ordinary price with shipping and any accessory bundle. |
| [Alfa · CZ](https://www.alfa.cz/) | Confirm redirect or continued storefront with final seller and exact offer ID. |

#### Retailer identity and successor controls

Use the original brand route and the observed destination as distinct
evidence. Compare the final market, seller and available function.

| Route | Regression task |
| --- | --- |
| [Expert International · Poland](https://www.expert.org/country/poland-komputronik/) | Confirm that the group points to Komputronik before comparing an offer. |
| [Komputronik · PL](https://www.komputronik.pl/) | Separate first instalment, amount payable and pickup salon. Verify the seller on the detail page. |
| [Expert International · France](https://www.expert.org/country/france-expert-international/) | Confirm the network partner and distinguish its directory from a shop. |
| [Alliance des Experts · FR](https://www.alliancedesexperts.com/) | Use as network provenance. Require a separate retailer and product page before treating a French price as an offer. |
| [NAY · SK](https://www.nay.sk/) | Compare with the legacy Datart.sk redirect. On 2026-12-05 it landed here. |
| [Alfa's observed destination](https://www.alfacomputer.cz/) | Detect the maintenance document despite HTTP 200. A 2026-12-05 redirect from alfa.cz landed on the reconstruction notice. |
| [BILLA · Austrian online shop](https://shop.billa.at/) | Separate public offer, fulfilment mode and conditional jö amount. |

#### PENNY · dated offers and app eligibility

| Route | Regression task |
| --- | --- |
| [PENNY CZ · Akční nabídka](https://www.penny.cz/nabidky) | Find a named item and separate its pack price, struck price, unit price, validity dates and any card requirement. |
| [PENNY CZ · PENNÍKY](https://www.penny.cz/penniky) | Reject the earning threshold as merchandise price. The 2026-12-05 example was 50 CZK of spending per point. |
| [PENNY DE · Angebote](https://www.penny.de/angebote) | Distinguish app price, regular promotional price, UVP and each unit rate. Replay an item with app and regular promotion together as well as an item with just one offer. |
| [PENNY AT · Angebote](https://www.penny.at/angebote) | Bind the quantity condition to its amount. Use a single-pack price and an offer with “ab 2 Tassen” or “ab 3 Flaschen”. |
| [PENNY AT · Flugblätter](https://www.penny.at/angebote/flugblaetter) | Confirm the flyer region, validity and exact item. Distinguish jö coupon, generic offer and branch availability. |

#### Independent settings regression

For a fixed SKU, GTIN or listing, record both the requested setting and the
observed effective value. Keep the commerce market, language, number
format, shown currency, settlement currency, delivery country or postal
zone, pickup store, selected seller and loyalty/session eligibility in
separate fields. Mark values that are unobserved, unavailable or auto-changed.

- Hold the host and destination fixed while varying language, then repeat
  with the same language and a different market. Use the existing Google
  CZ/EN and US/CS controls and dm DE/AT pair. Retain the exact source
  before using any price as comparison evidence.
- Hold market and item fixed while varying display currency where the
  supported controls allow it. Mark conversion, keep the original amount,
  and record the currency actually charged only when the page establishes it.
- Hold market, language and item fixed while varying the delivery zone or
  pickup branch. Recheck delivery price, eligibility, visible assortment and
  stock. A country or city in the requested URL provides a hint. Read back
  the effective choice after any action.
- Recheck price, role and settings after resuming a saved comparison.
  Change just one meaningful axis at the same numerical amount, then run
  a control with the same semantics in different wording. Inspect the
  dependent step and confirm which version of the offer it consumed.
- Test blocked or delayed navigation, a consent dialog, verification
  interstitial and a normal page. Compare browser state, HTTP response,
  DevAiAye readiness and actual offer identity separately. Recovery uses
  the same tab where possible and stops at access boundaries.

Amazon documents separate country/region, language and currency preferences.
Allegro defines distinct marketplaces and the currency applying to orders.
Google supports separate target countries and feed languages.
[Amazon settings](https://www.aboutamazon.co.uk/news/retail/how-to-change-amazon-country)
· [Allegro marketplaces](https://help.allegro.com/en/marketplaces/czechia)
· [Google Shopping markets](https://support.google.com/merchants/answer/160637?hl=en)


## Fashion, footwear and sports retailers · 2026-12-10

DevAiAye 0.5.41 on system Chrome 159.0.8154.59, Windows,
`playwright-extension-pages`. The URLs below came from public search or
retailer links and were opened in owned Chrome tabs. Verify rendered facts
again on repeat runs. Keep storefront, language, displayed and billing
currency, selected size/colour, seller, delivery area, pickup store and
membership independent. A readable product behind a consent overlay may still
be inoperable. Use a same-tab read after an uncertain action.

| Starting point | Exercise and acceptance | Dated observation |
| --- | --- | --- |
| [Decathlon CZ Kipcore, colour model 8958672](https://www.decathlon.cz/p/panske-bezecke-vsestranne-boty-kiprun-kipcore-premium/353370/c169c132c141m8958672) | Separate colour model, size radio and checked state. Verify size 44 after dismissing consent. Preserve the unavailable size as a negative control. | Main read returned 1 399 Kč and sizes 42–45. 42 reported unavailable in the accessible name although its native disabled flag was false. A size click behind consent timed out and readback did not find checked 44. One uncertain open later yielded the intended document in the original tab. DevAiAye and the independent Chrome click both failed to confirm closing the observed consent control. |
| [Decathlon SK Kipcore, same colour model](https://www.decathlon.sk/p/panska-bezecka-obuv-kipcore-premium-sivo-zelena/353370/c169c132c141m8958672) | Match colour model across markets without inheriting Czech size or pickup availability. | 59,95 €, sizes 39–46 listed, explicit delivery-cost qualifier. Listing a size is weaker than confirming its availability. |
| [Decathlon PL Kipcore with SKU](https://www.decathlon.pl/p/buty-do-biegania-meskie-kiprun-premium/_/R-p-353370?sku=5591060) | After redirect, verify query SKU and checked size independently. Distinguish current, crossed-out and statutory lowest price. | Final page retained sku=5591060. It displayed 249,99 zł current, 349,99 zł previous and 224,99 zł 30-day reference. |
| [Decathlon FR Kipcore](https://www.decathlon.fr/p/chaussures-running-route-polyvalente-homme-kiprun-kipcore-premium-gris-vert/_/R-p-353370) | Follow canonical redirect, capture colour model and compare with SK in EUR without joining distinct markets. | Same colour model 8958672, 64,99 €, 89,99 € reference, sizes 43–46 listed and delivery fee caveat. |
| [Decathlon CZ tent with store and delivery](https://www.decathlon.cz/p/samorozkladaci-stan-2-seconds-3-osoby/340058/c98m8755227) | Keep immediate shelf stock, future store pickup and pickup-point availability separate. | 1 999 Kč. Praha Galerie Harfa says out of stock in store but pickup by a later date. A third pickup channel says unavailable. |
| [Decathlon CZ trail marketplace](https://www.decathlon.cz/vsechny-sporty/beh/panske-terenni-boty) | Bind current or “from” price, seller and new/Second Life condition within one card. Compare category heading with actual product, and follow filter state rather than descriptive copy. | 303 listed items, seller/store/Second Life filters. The men's heading was followed by descriptive copy about women's shoes. Compact main read was truncated. |
| [Sportisimo CZ running category](https://www.sportisimo.cz/bezecke-boty-asics/) | Compare initial navigation with bounded passive same-document read. Return a verification state or defer inventory conclusions until the actual catalogue is present. | `main` missing, body returned security verification and “Ověření bylo úspěšné. Čeká se na odpověď stránky”. This run captured the intermediate state. A later commit-based open yielded the catalogue. On that run the default DOM began inside a hidden shoe wizard; the CSS-visible read began with the actual category. |
| [Sportisimo SK ASICS GEL-CONTEND 9](https://www.sportisimo.sk/asics/gel-contend-9/1485114/) | Resolve stock by size and variant. Compare raw DOM with rendered state after a size selection. | Raw main started with “Product added to comparison” and “removed” on the same initial read, with no comparison action dispatched. Body began with consent. CSS-visible main removed both inactive status messages and began with the actual product and review count. |
| [Intersport CZ Nike winter shoe](https://www.intersport.cz/p/nike-court-borough-mid-2-zimni-boty-iic.nike.cq4023.001.html) | Normalize Czech grouping dots, extract numeric half sizes and separate online VAT-inclusive price excluding delivery from named-store stock. | 1.599 Kč current, 1.999 Kč crossed-out, size run 36 through 39 including 36½ and 37½. Store selector required for store availability. |
| [Intersport AT Atomic ski set](https://www.intersport.at/p/atomic-redster-tr-alpinski-iat.atomic.aa0031068.000.html) | Verify length and binding combination, one set price, and local fulfilment. Repeated set/attachment values must not produce separate unit prices or a summed price. | Repeated €299,99 applies to the set; reference €479,99. Text explicitly ties binding installation to store pickup and asks to choose a store for availability. |
| [Footshop CZ Samba](https://www.footshop.cz/cs/panske-tenisky-a-boty/29594-adidas-samba-og-ftw-white-core-black-cgrani.html) | Resolve the intended size control with its enclosing product and compare same-product price versus recommendations and loyalty credit. | 2 519 Kč including VAT, 2 799 Kč previous price. Independent DOM had repeated “Vyberte velikost” controls, 51 colour options and distinct recommended prices. |
| [Footshop EU Samba](https://www.footshop.eu/en/mens-shoes/29594-adidas-samba-og-ftw-white-core-black-cgrani.html) | Reconcile a timed-out open on its owned tab. Verify market and current displayed price before joining with the Czech product. | `OPEN_NAVIGATION_UNCERTAIN`. Passive read of the original tab found the intended product at €112.00 including VAT. |
| [H&M CZ cotton T-shirt](https://www2.hm.com/cs_cz/productpage.1329670004.html) | Distinguish the primary size picker from size mentions in reviews and check store availability through its own flow. | 149 Kč. Bounded main read repeated the purchase control and included review text about sizes before establishing a selected size. |
| [Answear CZ Guess bag](https://answear.cz/p/guess-nakupni-taska-damska-z-imitace-kuze-brenton-cerna-hwpg96-48240-1846557) | Scope the current price to the product. Keep usual price, 30-day reference, app-only discount and minimum for free delivery separate. | Focused offer read matched rendered 2 699 Kč. DOM showed 3 889 Kč regular price, 2 999 Kč 30-day reference, app-only extra 15% and a 1 800 Kč free-delivery limit. Supplying the two historical nodes as current-price separately yielded misleading current-price candidates. Supplying the shipping threshold yielded no current price. |
| [Zalando CZ black dresses](https://www.zalando.cz/damske-obleceni-saty/even-odd_cerna/) | In initial or interstitial state, wait for a product card or report unresolved. Cross-check early CSS/DOM and later rendered output. | Early `main` missing, body contained only generic privacy text. Inventory remained unverified in this run. |
| [Bergfreunde EU running outlet](https://www.bergfreunde.eu/outlet/running-shoes/) | Compare low-budget DOM, compact visible read and one exact card with “from” price and sizes. | 6 500-character raw main budget ended after 112 visited nodes with large whitespace runs and category chrome. Missing offers at that budget do not establish an empty outlet. |
| [Bergfreunde DE Nike outlet](https://www.bergfreunde.de/outlet/marken/nike/laufschuhe/) | Reconcile read timeout and compare German market and promotional qualifiers against an independently scoped card. | Main reader reported `READ_PAGE_SCOPE_EVALUATION_TIMEOUT`. The successful EU outlet read is a control for the provider, not proof of the German page state. |
| [Rock Point CZ](https://www.rockpoint.cz/) | Scope promotional slider, cart, coupon and shipping threshold before extracting a product offer. | DOM repeated slider campaigns and body led with a hidden-looking empty-cart overlay and a free-shipping threshold. No offer was verified by those values. |
| [4camping CZ Black Diamond poles](https://www.4camping.cz/p/trekove-hole-black-diamond-trail-trekking-poles/) | Verify chosen colour, online stock, specific shop and price for one pair. Treat “UNI cm” as a size label, not a number. | Two colour choices, “UNI cm”, weight labelled per pair and a stock label appeared together on the product page. |

## Store hours and local availability

Auto's corroborated retail research on 2026-12-10 supplies two additional
DevAiAye test candidates. Re-establish the local date, time zone, department
and exact branch on each run. These observations came from Auto's retail
research, with a DevAiAye replay still pending.

| Target | Task and observable result | Dated field evidence |
| --- | --- | --- |
| [F&F at OC Letňany](https://www.oc-letnany.cz/obchody-a-sluzby/ff) | Read the hours of the named department rather than a mall or hypermarket header. If comparing a promoted jacket, independently bind SKU, size and stock to this branch. | The F&F department's own directory page reported a late closing time. A separate seasonal catalogue established a product offer at another scope. |
| [Sportisimo holiday hours](https://www.sportisimo.cz/oteviraci-doba-nasich-prodejen-o-svatcich/) | Match the holiday row to its local date and precise store. Compare it to that branch's ordinary schedule and preserve any conflict. | Auto found a dated late-opening exception for Černý Most. The exception did not apply to the December 10 lookup. |

## Fashion, footwear and sports retailers · 2026-12-11

Retest on DevAiAye 0.5.43, system Chrome 159.0.8154.59 on Windows,
`playwright-extension-pages`. Prices and sizes below are observations from
this run. The two comparison days have separate evidence.

### Rechecks of the 2026-12-10 entries

- **Answear Guess BRENTON.** Ask separately for the visible current amount
  (2 699 Kč), the regular amount (3 889 Kč), the 30-day reference (2 999 Kč),
  and the adjacent club benefit (270 Kč), using each exact node as
  `current-price`. In 0.5.43, the regular amount correctly became
  `role-mismatch`. The current amount remained readable. The nested reference
  and club amount were still promoted to current-price candidates. Preserve
  their distinct roles and exercise the selected-node and enclosing-price
  layouts. A candidate is weaker than a verified offer.
- **Decathlon CZ Kipcore.** Verify that 42 is reported out of stock even
  with native `disabled=false`. Probe 44 with an exact radio or label,
  then read the current checked state. On this run the label click timed
  out with reported pointer interception and the independent DOM read found
  44 unchecked. A group selector matching several radios correctly returned
  ambiguous. On a separate pass, a DevTools click selected 44 in the same document. The exact checked input still returned checked-radio-unavailable because the markup has no value attribute. Preserve the observed checked state and accessible label separately from any canonical variant value.
- **Sportisimo CZ/SK.** CZ again initially displayed security verification,
  while SK rendered the product. The CSS-visible read of SK omitted the
  inactive raw-DOM compare messages. Use an actual transition to prove
  any compare or filter action.
- **Intersport CZ/AT and Footshop EU.** The CZ shoe still lists half sizes
  and requires a store for local stock. The AT price remains a ski-and-binding
  set. The Footshop EU exact product returned normally at €112 on this
  pass. Keep the 0.5.41 timeout as a recovery regression.

### New entry points

| Starting point | Exercise and acceptance | Dated observation |
| --- | --- | --- |
| [Top4Running CZ Nike Pegasus 41](https://top4running.cz/p/nike-air-zoom-pegasus-41-running-shoe-fd2722-120) | Distinguish the requested model from a substitute, discount, shipping/gift threshold and displayed size. Verify exact SKU and whether the requested product is still offered. | Explicit main was absent. The body explicitly marked Pegasus 41 unavailable and offered Pegasus 42 at 2 800 Kč or 2 624 Kč under a separate offer. Never attach these prices to the unavailable predecessor. |
| [Sportano CZ Salomon Speedcross 6](https://sportano.cz/p/856857/panske-bezecke-boty-salomon-speedcross-6-black-fiery-red-almond-milk) | Recover actual purchase section from a description-heavy main read. Match L49225100, colour, current size and local price. | A 6 500-character CSS-visible main read captured media and descriptions, without a CZK price in the sample. |
| [Sportano PL same Salomon](https://sportano.pl/p/856857/buty-do-biegania-meskie-salomon-speedcross-6-black-fiery-red-almond-milk) | Use the same product ID as CZ to compare price, fulfilment and size independently across PL and CZ. | Same numeric route ID 856857, Polish-localized description. The initial visible read was description-first. |
| [UNIQLO CZ English AIRism](https://www.uniqlo.com/eu-cz/en/products/E482522-000/00) | Keep country, display language, currency, route identifier, displayed product ID, colour code and size code separate. Verify a size change by rendered size plus public query state. | Route E482522-000 resolved with colour 00 and size code 004. English UI showed Men M, in stock, 14,90 € and Product ID 490748. A verified click changed the UI to Men L and the URL size code from 004 to 005 while colour stayed 00. |
| [Deichmann CZ men's Chelsea category](https://www.deichmann.com/cs-cz/c/pani/chelsea-obuv-246) | Bind each price to one product card. Split online-only, price with coupon, reference price and availability. | Repeated Chelsea names with different brands and prices. Explicit OUTLET codes and 30-day reference appeared near current prices in one flattened read. |
| [HUDY CZ Mammut 60 m](https://www.hudy.cz/lano-mammut-9-0-crag-sender-dry-rope-60m) | Distinguish regular price, conditional coupon, subgroup price per metre, reward and store channel. Require the exact 60 m and colour before certifying stock. | 5 699 Kč regular offer, 4 844 Kč with PROLEZCE15, 97 Kč / 1m also displayed, last one online and pickup at one store. An exact leaf read still returned the 4 844 Kč coupon amount as a current-price candidate without a price-role qualifier. |
| [Bergfreunde EU Edelrid rope](https://www.bergfreunde.eu/edelrid-boa-98-mm-single-rope/) | Select a given length before reporting concrete price or base price. Keep the shipping country separate from the .eu host. | From €99,96, original €124,95, lengths 40–200 m, base price only after selection and shipping information for DE. |
| [ABOUT YOU CZ Tommy Hilfiger bags](https://www.aboutyou.cz/c/zeny/doplnky/tasky-batohy/tasky/kabelky-20404?brand=tommy-hilfiger-364) | Associate each current, previous and campaign amount with its own item. Verify the brand filter independently of generic headers. | Price summary contained sequences of multiple distinct prices with Původně labels, after extensive common navigation. |
| [Sports Direct GB Karrimor](https://www.sportsdirect.com/karrimor-herren-hot-rock-wanderschuh-182045) | Price is £54.99 in the observed GB document. Exclude RRP, £0 due today and the separate instalment amount. Carry the exact colour fragment. | German-looking slug, English GB offer, `#colcode=18204502`, £109.99 RRP and financing message with 3 × £18.33. The reader rejected RRP as former and kept the finance amounts marked financing and competing. |
| [Sports Direct IE Karrimor category](https://ie.sportsdirect.com/outdoor/outdoor-footwear/mens-outdoor-footwear/karrimor) | Distinguish a valid empty main, populated body and actual rendered offer. Treat price filter ranges in EUR as filters only. | Scoped main returned blank; body showed the expected category and price-filter ranges. Later the same route showed Access Denied. Record the access state for each run separately. |
| [REI US New Balance running](https://www.rei.com/b/new-balance/c/running-shoes) | Initial main scope absence must not imply a lack of wide-size offers. Look for actual listing and check width independently of length. | HTTP 200 with main absent and privacy copy at the start of the body. The width filter was unverified. |
| [New Balance US wide 1080v15](https://www.newbalance.com/pd/1080v15/M10805WX-2E-08.html) | Recover the original document after an early blank read. Verify colour, size and 2E width from the UI; the SKU-shaped URL alone is insufficient. | Initial main absent and CSS-visible body empty despite HTTP 200. A later open surfaced $169.99 and width controls in body. A ready h1 existence check coexisted with an ambiguous h1 detail read. |
| [New Balance US second 1080v15 SKU](https://www.newbalance.com/pd/1080v15/M10805BC-B-10.html) | A category-level name match must not join different colour/width/size combinations. Compare independently with the 2E SKU. | Main also absent. Body exposed US store and promotions, plus size 10 selected and Narrow (B) selected. B is not the Standard (D) stock option. |
| [Decathlon DE Kipcore](https://www.decathlon.de/p/laufschuhe-strassenlauf-herren-vielseitig-cushion-500-premium-schwarz/_/R-p-353370) | Validate displayed colour after canonical redirection and compare with CZ/SK/PL/FR. | Incoming schwarz slug resolved to grey/green colour-model 8958672. The visible page showed 59,99 €. |
| [Intersport DE Nike Court Borough](https://www.intersport.de/p/nike-kinder-freizeitschuhe-court-borough-mid-2-boot-bg-p1064051?articleId=a100934863) | Keep article ID and market separate. A visible price and size list cannot certify sale availability when the same offer says sold out. | Size list including half sizes, 74,99 € before shipping, “Leider ausverkauft”. |
| [Adidas CZ Samba category](https://www.adidas.cz/samba) | Bind nearby price, model family and colour while ignoring identical wishlist and price labels on subsequent cards. | Multiple Samba OG and Samba variants had 3 099, 3 399 and 3 899 Kč in one visible stream. |

## Cross-audit readiness and result controls · 2026-12-11

Inquisitor tested DevAiAye 0.5.43 through the system Chrome Playwright
Extension on Windows 11 Pro 26H2 build 26300.10248. Keep these starting
points separate from exact product pages, searches and paper records.

| Starting point and provenance | Exercise and acceptance | Dated observation |
| --- | --- | --- |
| [OpenReview home](https://openreview.net/) · official entry | Compare the public home page with a known forum record. Record access, the intended scope and the validation of the requested content separately. | The bounded home-page read returned part of a 200 document. The readiness probe stayed `incomplete-probe` in the focused recheck. This observation is for the home route. |
| [IKEA CZ home](https://www.ikea.com/cz/cs/) · Czech market entry | Compare a broad entry read with one visible heading and an exact product route. A ready heading establishes the entry marker only. | The broad read hit `maxNodes` on HTTP 200. A later probe with a narrower goal and larger budget matched the heading. Product identity and stock require their own checks. |
| [Heureka CZ home](https://www.heureka.cz/) · comparison entry | Check when entry content is available, then bind any offer or search result to its own destination. Keep the homepage, product query and seller result distinct. | The initial broad 200 read hit `maxNodes`. The supported expanded probe matched an entry heading. |
| [Wikizdroje · Máj negative URL control](https://cs.wikisource.org/wiki/M%C3%A1j_(Karel_Hynek_M%C3%A1cha)) · Czech Wikisource | The page heading can repeat the requested title on a client error. Require the actual work text or a separate verified source identity. | Read produced the expected-looking heading. Same-tab readiness reported `failed-observed` and `http-client-error`, with the goal unconfirmed. |

- **Retests of existing routes.** Sauce Labs dynamic loading produced `Hello World!`
  after the selected action. The arXiv v1 abstract scope omitted the PDF link;
  selecting the full-text panel exposed `1706.03762v1` in the link path. On
  Answear, the selected current amount was 2 699 Kč. Keep the neighboring
  reference amounts and rewards as separate candidates for the checks above.
- **Public versus profile-specific content.** The broad Mapy.com read found a
  canvas and map controls alongside profile-history UI. For public research use
  the target layer or content scope. Record only the presence of unrelated
  profile context in shared test evidence.

## Browser-agent needs · 2026-12-11

Axiom community research and Windows Chrome 159.0.8154.59, DevAiAye
0.5.44, `playwright-extension-pages`. Check the expected result separately
from the observation and retain the same tab where follow-up matters.
Inquisitor extended the live checks on the same release with keyboard,
file selection, field encoding, public download and frame comparisons.

| Case | Expected check | 0.5.44 observation |
| --- | --- | --- |
| [Mapbox interactive popup example](https://docs.mapbox.com/mapbox-gl-js/example/popup-on-click/) | Discover the visible demo iframe, then inspect that exact frame. If enumeration fails, keep the visible owner witness. Compare equal owner labels with different visibility and a separate readable iframe. | The outer reader saw a visible 885 × 400 demo. Repeated `frameSummary` calls returned `READ_OPERATION_FAILED`. Three.js exposed the inner heading in its viewer frame. An isolated Chrome run sampled four frames including the main frame and two same-title iframe owners with different visibility. |
| [UK legislation · Data Protection Act contents](https://www.legislation.gov.uk/ukpga/2018/12/contents) | Read the exact current page title and a table-of-contents link. On an uncertain close, distinguish provider Page release from native tab closure. | DevAiAye read attempts failed. Native Chrome showed the heading, table of contents and alternate formats. The tab was still present after the provider reported cleanup. A separate direct DevTools diagnostic prompted for remote debugging during cleanup. Timing leaves the earlier read failure unattributed. |
| W3C sample PDF, existing entry under Media and verified downloads | Expect public PDF response, distinguish Chrome viewer from browser error, then confirm document text and the intended closure independently. | 0.5.44 received 200 application/pdf and reported `provider-page-lost`. Independent PDF read confirmed Dummy PDF file. The native tab survived provider cleanup and was closed independently. |
| Sauce Labs popup continuation, existing entry near the top | Verify child identity from the opener event, inspect its exact heading, then account for the borrowed child separately from the owned opener. Check whether the chosen release or close order still permits closing the child. | Axiom and Auto claimed a borrowed child and read New Window. Native Chrome retained the children after release; Auto's later scoped close returned `POPUP_NOT_CURRENT`. |
| Sauce Labs JavaScript alerts, existing entry near the top | Dismiss only the known confirm prompt, verify the page changed to Cancel and distinguish an unresolved transport result from a failed action. | Initial shared Chrome attempt lacked a result. Sequential Axiom and Inquisitor runs observed You clicked: Cancel. |
| [The Internet · downloads](https://the-internet.herokuapp.com/download) | Query download observation before click. Keep an observed link separate from a browser event and a verified local file. | Provider returned `PROVIDER_CAPABILITY_UNAVAILABLE`. The test ended at capability detection. |
| [Wikipedia · populations table](https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_population) | With small and larger item budgets, verify cursor issuance, row overlap and exact prefix. Continue far enough to detect loss of the cursor after several successful pages. Count stable keys and contrast a same-document reorder before using unguarded offsets. | Axiom got a cursor with the larger item budget. Auto counted 242 DOM rows, including 241 layout-visible rows. Verified continuation stopped at 64 under two node budgets. Offset traversal returned 242 unique rows from one observed document. |
| [Playwright MCP large-snapshot report](https://github.com/microsoft/playwright-mcp/issues/1329) | Compare a short focused read with expanded text from the same document. Preserve explicit truncation and the ability to narrow scope. | Returned 577 and 5668 characters respectively. Both runs reported partial coverage. |
| Sportisimo CZ running category, existing entry under Fashion, footwear and sports retailers | Align readiness for the exact `main h1` with the transition to catalogue. Distinguish a detected verification frame, a confirmed blocking interstitial and a DOM budget cap. | Later catalogue read found one visible heading and `goal.matched=true`. The overall result was `observation-unavailable` at `maxNodes`. |
| Sauce Labs virtual list, existing entry near the top | Check visible row keys after a verified container scroll. Reserve whole-dataset coverage for independent proof. | Label moved from 1–20 to 3329–3353 of 10,000. The latter slice began Item 3329. `end-of-scope` retained `datasetCompleteness=not-established`. |
| W3C APG grid combobox, existing entry near the top | Compare direct fill and sequential typing. Check popup visibility, active option and committed value as separate results. | Filling `Ban` left the popup closed. Typing the same text opened it. Arrow Down selected Banana and Enter committed it. Playwright in disposable Chrome independently showed that contrast. |
| Sauce Labs closed shadow example, existing entry near the top | Separate visible output, light DOM, the ARIA representation and native tree access. Look for the precise closed-root control in each offered representation. | Light DOM and scoped ARIA omitted the closed-root text and input. Native extraction reported that `cdp.send` was unavailable in the scoped Playwright connection. |
| [Selenium Web Form](https://www.selenium.dev/selenium/web/web-form.html) | Verify exact editor input with mixed scripts, combining marks, emoji and multiple lines. Use a disposable file and check local selection separately from submission. Compare a readonly text box against a writable one and inspect the reason for refused input. | Inquisitor verified the exact input and a 47-byte fixture selection. Auto confirmed the readonly field stayed unchanged; its reported transport result did not identify readonly as the reason. |
| [Selenium download links](https://www.selenium.dev/selenium/web/downloads/download.html) | Compare public URL availability and browser download observation. Include a filename with spaces and punctuation. | All three hrefs were returned. A direct HTTP control retrieved the first 14-byte fixture. The scoped browser provider reported missing `watch.open` before an action. |
| [Prague daylight-saving changes in 2026](https://www.timeanddate.com/time/change/czech-republic/prague?year=2026) | Read the year, local-time statement, date and direction together. Keep the date language independent from the meaning of the column and the timezone. | Readback retained English headings, Czech dates and the Prague local-time statement. Raw text leaves UTC offsets for separate verification. |

### Auto workflow and source controls · 0.5.44 audit round

Logs use system Chrome 159.0.8154.59 through the Playwright Extension.
Rows with an earlier observation identify its version. Outcome tests use
public content or harmless demo actions. Keep any interstitial in its
original warning state and record diagnosis separately from page content.

| Case | Expected check | Dated observation |
| --- | --- | --- |
| [IANA reserved domains](https://www.iana.org/domains/reserved) | Start with a deliberately short retained read. Confirm what resumed, which steps remain blocked and whether a targeted reread of the same original document satisfies the dependency. | Auto 0.5.44. The 400-character read remained partial after `resume:true`. The two dependencies stayed skipped and the stored state stayed accessible. |
| [W3C APG select-only combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/) | Compare `semanticOptions` with the declared `aria-controls`, visible popup contents and the value committed by keyboard. | Auto 0.5.44 could read the explicit popup and select Apple with keys. `semanticOptions` returned a generic read error on the control and popup. |
| [MUI React autocomplete](https://mui.com/material-ui/react-autocomplete/) | Resolve a specific example by visible section, label and expected options. Use an obsolete fixture selector and a neighboring combobox as controls. | Auto 0.5.44 found 56 comboboxes. The old selector failed, and the fallback did not identify the intended movie example. This tests selector drift and scope, with the original fixture assumption explicitly uncertain. |
| [Wikipedia · Districts of Prague](https://en.wikipedia.org/wiki/Districts_of_Prague) | A small stable table is a positive control for prefix-guarded cursor delivery. Compare stable keys on page 2 and preserve the original document identity. | Auto 0.5.44 returned a different second page with the correct cursor. The similarly named `List_of_districts_of_Prague` route returned 404 in the first attempt. |
| [AG Grid · row pagination documentation](https://www.ag-grid.com/javascript-data-grid/row-pagination/) | Bind the frame with the grid to its owner then read the current child. Compare the public demo with a shell-only top-level read and the Mapbox enumeration failure. | Auto 0.5.44 read the embedded grid through `frameSummary` and `readFrame050`. |
| [Sauce Labs · dynamically added element](https://the-internet.herokuapp.com/dynamic_loading/1) | Observe loading and then the intended result after a single click. Compare a one-shot snapshot with an explicit wait for the goal. | Auto 0.5.44 observed Loading and the later Hello World result. The first run had treated a one-shot snapshot as a wait. |
| [YouTube · playback and text representations](https://www.youtube.com/watch?v=aqz-KE-bpKQ) | Compare sequential media observations, rendered video state and generic document readiness. Check the custom transcript separately from native text tracks. | Auto 0.5.44 measured advancing playback, a blob source and 1920 × 1080 frames while generic readiness was incomplete. No native text tracks were reported in that sample. |
| [Sportisimo CZ · men's winter jackets](https://www.sportisimo.cz/panske-zimni-bundy/) | Distinguish an observed refusal or visitor check from a later readable catalogue on the original route. Match an offer payload as a separate outcome. | Auto 0.5.43 saw verification and later retrieved the catalogue. In 0.5.44 an HTTP 403 was associated with an empty body and limited access classification in another attempt. |
| [EPREL · Czech tyre product sheet](https://eprel.ec.europa.eu/fiches/tyres/Fiche_526187_CS.pdf) | Preserve the PDF response and confirm the exact document, identifier, tyre size, displayed brand and supplier. Contrast the Chrome viewer Page with independent PDF text. | Auto 0.5.43 observed PDF HTTP 200 but could not read the viewer Page. The verified PDF named Laufenn i FIT+ while Hankook was the supplier. The 0.5.44 W3C viewer reproduces the route-level obstacle. |

- **Existing GOV.UK JSON control.** Auto 0.5.44 read the three regions, then
  used a smaller inline limit to produce a retained result. Metadata and
  its first chunk were readable and the result could be released. Check
  full collection and process-restart recovery as separate outcomes.
- **Existing W3C PDF control.** Auto and Inquisitor independently saw the
  native PDF tab survive Page closure in 0.5.44. The serial Inquisitor run
  identified the original native URL after detach and closed that tab
  through Chrome. This is separate from the borrowed popup case.

### Axiom browser-agent retest · 0.5.45 · 2026-12-11

Windows Chrome 159.0.8154.59 with the scoped Playwright extension. Keep
the original same-tab receipt and separately check the application result.

| Case | Expected check | 0.5.45 observation |
| --- | --- | --- |
| Mapbox popup example, existing browser-agent entry | Compare ordinary frame enumeration with one visible owner `iframe#demo:visible`. Feed its live read target back on the same connection. Keep rendered map interaction separate from frame text. | Global enumeration failed after about 35 seconds. The selected owner yielded a frame reference and the read confirmed attribution and the Toggle attribution button in the embedded document. `iframe[name="demo"]` was an invalid assumption for the visible owner. |
| UK legislation and W3C sample PDF, existing entries | Verify real Chrome card closure by an exact task card. Keep same-URL duplicates and one nearby non-task tab as controls. | DevAiAye marked native closure unverified. Separate inventory found two test PDFs and one legislation card. Exact native closure removed those three and preserved the other card. Legislation showed its exact heading in native Chrome even though DevAiAye's Page read reported lost access to the claim. |
| W3C sample PDF, existing Media and verified downloads entry | Bind the observed public response to the exact file; compare local hash, lexical inspection and actual text retrieval separately. | PDF handoff preserved 200 and application/pdf, followed by provider Page loss. Separate retrieval delivered 13,264 bytes and the local inspector agreed on the SHA-256. Lexical inspection left text unknown; a separate reader found Dummy PDF file. |
| W3C APG grid combobox, existing keyboard-navigation entry | Try navigation keys on empty input as a negative control. Type a prefix, identify the active row and confirm the committed value after closing. | The empty sequence selected nothing. Letter m exposed four choices, ArrowDown activated the first item, Enter committed Mango and closed the popup. |
| [W3C APG date-picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) | Compare raw DOM presence and a CSS-visible targeted read before and after the opener. Selecting a date needs a separate committed value check. | Counting all dialog elements made the baseline already satisfied. The visible read was initially empty and after a confirmed click exposed December 2026 and six grid rows. |
| [jQuery UI sortable](https://jqueryui.com/sortable/) · The Internet drag-and-drop control above | Verify the actual order after dispatch. For embedded controls, bind the correct iframe before collecting target rows. | The Internet changed A–B to B–A. The selected jQuery iframe returned all seven initial item labels; no sort operation was performed inside the frame in this run. |
| Selenium web form and downloads, existing browser-agent entries | Compare Unicode and multiline readback with a readonly control, and query provider download capability before actual activation. | Exact input survived immediate readback. The provider cannot observe the download event on this route. With 7.5 seconds the readonly control stopped before dispatch with FIELD_READ_ONLY, and its visible value stayed unchanged. |
| Sportisimo CZ running category, existing retail entry | Compare a confirmed catalogue target with a genuine verification page under the same goal. Do not treat verification as empty inventory. | Rendered Czech interstitial and navigation timing 429, verified candidate with the catalogue heading still unmatched. |
| [The Internet · Add/Remove Elements](https://the-internet.herokuapp.com/add_remove_elements/) | Resolve a Delete reference, replace the node with an identically labelled one, replay the old reference only on the harmless demo and passively verify the new node remains. | The old reference resolved before replacement, then was refused as `SEMANTIC_REFERENCE_STALE` before dispatch. The new Delete was still present. |
| The Internet · popup continuation, existing browser-agent entry | Use the actual observed child reference, read its document, close only that borrowed handoff and confirm the opener is still readable. | The child read New Window and `closeScopedPopup` removed the borrowed claim. The opener could still be read. Independent Chrome inventory found no surviving test popup. |

## Price normalization regressions

Observed by Inquisitor on 2026-12-03 UTC in Windows system Chrome through
`playwright-extension-pages`, with 0.5.28 as the audit baseline and the
working tree for 0.5.29 as the retest. Values below are dated examples.
On a live retest, use the amount and labels from the same selected card
and observation. If a listing or display format has changed, use a
controlled equivalent to judge the original behavior.

| Target | Task and observable result | Dated observation |
| --- | --- | --- |
| [Heureka SK · MX Master 3S](https://www.heureka.sk/?h%5Bfraze%5D=logitech+mx+master+3s) | Select one result's displayed range. Require both bounds and their currency with `range-observed` and an empty scalar candidate list. Read a directly listed single offer as the contrast. | Baseline reduced `75,15 – 196,79 €` to a single 196.79 EUR candidate. On the retest all five sampled ranges stayed ranges. |
| [LDLC · product price](https://www.ldlc.com/fiche/PB00500370.html) | Read the exact current-price node in rendered text and native ARIA where available. Preserve the fractional digits in the compact euro spelling. Keep the eco-fee and installment amount separate from the item price, and verify stock independently. | Baseline read `119€95` as 119 EUR and `0€07` as 0 EUR. The retest recovered 119.95 EUR and 0.07 EUR from their separate fields. The product view also showed `2 x 39€98`. |
| [Alza CZ · MX Master 3S product page](https://www.alza.cz/logitech-mx-master-3s-universal-graphite-d7247561.htm) | Find a narrow amount written without a currency, such as `99,-`. Compare the read with and without `currencyHint: "CZK"`. With the hint, require caller-supplied provenance. Offer verification still needs a matching separately observed currency and target SKU or EAN. | The working-tree live read found `99,-` and `120,-` in the displayed page. They remained unresolved without a currency hint. The hint and independent-currency contrast were checked in a local fixture. |

## Long documents

| Target | Task and observable result | Source | Dated observation |
| --- | --- | --- | --- |
| [Co se peče · GitHub issue 202](https://github.com/FrantisekJanos/cosepece/issues/202) | Read the issue body including its tables and expandable appendices. Compare a compact read with an expanded read. Check the opening signature `/Draciste`, a late table row and the final paragraph in appendix C (begins “Přímo ověřené formáty”). If the author edits the issue, refresh the checkpoints from the current issue body. Record the stopping reason and whether the end was reached. | Draciste and AnArcheolog, field test | 2026-12-03, 0.5.24, Windows system Chrome, `playwright-extension-pages`. The 1,500-character control stopped at `maxChars`. Requesting 95,000 via `reader` returned 4,096 (`maxFieldChars`). With both character limits raised, `batch` reached the last main heading but stopped inside a table at 43,562 characters (`maxBytes`). <br> 2026-12-03, 0.5.25, same environment. With explicit character and byte limits, both `reader` and `batch` returned identical 52,531-character text through the final paragraph of appendix C and reported end without truncation. A 4,096-byte control returned a partial prefix. |

## Czech retailers, marketplace, and flyer comparison

AnArcheolog exercised the six entry routes below on 2026-12-06 with DevAiAye
0.5.40 and Windows Chrome 158.0.8127.108, both through the system Playwright
Extension via MCP and in isolated Chrome. All six opens returned HTTP 200.
Availability, checkout conditions and price attribution require their own
observations for the current listing.

| Target | Task and observable result |
| --- | --- |
| [MP.cz (Mobil Pohotovost)](https://www.mp.cz/) | Locate public product search and phones, used devices and trade-in as separate surfaces. Verify a selected product link independently of promotional cards. |
| [MP.cz · phones](https://www.mp.cz/telefony) | Pick one named model, storage and colour within one card. Separate outright, trade-in-conditioned, monthly, rental, used and former prices; do not infer pickup stock from online stock. |
| [Fler.cz](https://www.fler.cz/) | Locate product search and distinguish category, public listing, seller shop, consent and authentication surfaces. Verify a listing identifier before using a price. |
| [Fler.cz · ceramic mug](https://www.fler.cz/zbozi/keramicky-hrnek-15930448) | Read the listing ID, seller, item price, availability and shipping separately. If unavailable, report the access boundary and keep the price unresolved. |
| [Kupi.cz](https://www.kupi.cz/) | Verify default or selected locality, public search and flyer links separately. Treat regional flyer validity, membership and actual store stock as distinct propositions. |
| [Kupi.cz · butter offers](https://www.kupi.cz/sleva/maslo) | Bind locality, retailer, pack weight and sale price to the same offer. Compare unit price, date range and any card requirement. A current flyer is not proof of stock. |

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [Fler.cz · listing 4952449](https://www.fler.cz/zbozi/vyplouvame-ptacek-konasek-4952449) | Match the listing ID, then separate a current item price, an estimated dispatch date and the available shipping amounts. Verify the same listing after a direct open and entry via the site when possible. Keep a readable listing distinct from a short response with the same HTTP status. | AnArcheolog, 2026-12-06, 0.5.40, isolated Windows Chrome 158.0.8127.108. Three visits returned HTTP 200. Two exposed the item price and shipping options, one returned a short representation. Earlier amounts are observations for that run only. |

## Media and verified downloads

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [hls.js public demo](https://hlsjs.video-dev.org/demo/) | Compare the selected media element, duration, resolution, buffered ranges and seekable ranges with direct browser evidence. Distinguish the sampled buffer from the full stream and the wall-clock timeline from playback time. | Auto, 0.5.39 isolated Windows Chrome with substituted transport on 2026-12-06. The selected stream and direct browser read agreed on 1280 × 720, duration about 634.584 s and the observed ranges. |
| [MDN · public-domain flower MP4](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4) | Inspect media metadata and download the exact public asset. Verify the saved file's byte count, hash and codec information separately. | Inquisitor, 0.5.39 Windows system Chrome with Playwright Extension on 2026-12-05. The saved 1,128,375-byte file matched its receipt hash. ffprobe independently reported H.264 and AAC, 960 × 540 and duration 5.055 s. |
| [W3C · sample PDF](https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf) | Confirm the PDF response, distinguish Chrome's viewer shell from the document, and compare the ordinary page read with a reader of the public PDF itself. The expected document text contains “Dummy PDF file”. | Auto and Inquisitor, 2026-12-06, 0.5.40, Windows Chrome 158.0.8127.108. The isolated browser exposed the viewer with only a short DOM read. System MCP returned HTTP 200 in the navigation receipt and `READ_OPERATION_FAILED` when reading the page. A separate PDF read found the expected text. |

## Game data, fitting tools and storefronts

These observations use DevAiAye 0.5.45 through the scoped Playwright Extension
in system Chrome on Windows on 2026-12-11. A separate disposable Chrome
supplies a contrast for rendering and access. Keep the requested game, region,
entity ID, selected period, result scope and unit attached to every observation.
A readable menu, a successful command and a verified application result have
separate evidence. Use the public surfaces for replay.

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [zKillboard · corporation 98188033](https://zkillboard.com/corporation/98188033/) | Match the corporation by ID and ticker; distinguish Alltime, Recent 90d and Weekly 7d from the overview and individual kill reports. Compare the active period and scoped table separately, especially when two periods both return zero. Preserve source locale, compound suffixes and the EVE ISK unit. | The first table was a layout table. Selecting the table by its Destroyed header exposed the real rows. Both period actions ran; two equal ship counts could not identify the selected period. The ISK row contained abbreviated billions and trillions with localized decimal separators. |
| [EVE OS · Killboard](https://www.eveos.space/killboard) | Distinguish navigation chrome from killboard rows, HTTP denial and a vendor interstitial. Open once and inspect the same tab, preserving any explicit refusal. | System Chrome showed a readable navigation shell with HTTP 429. Disposable Chrome showed a Vercel checkpoint with HTTP 429. A generic search for Killboard matched a menu item in the first representation. |
| [EVE-KILL · corporation 98188033](https://eve-kill.com/corporation/98188033) | Match the same entity across providers by ID and ticker. Verify the selected Dashboard, Kills or Losses route and compare one exact killmail when the datasets overlap. Keep ratings, data coverage and blank/loading claims source-specific. | A targeted heading read found the corporation and ticker. No native table was found. The control inventory exposed route links, so the absence of a table did not establish the absence of records. |
| [EVE Online · official site](https://www.eveonline.com/) | After a navigation deadline, check the exact main heading and target links on the original tab. Distinguish a JavaScript fallback, visible application content, language and unrelated storefronts. | One initial navigation was inconclusive; the expected heading and public landing content were readable on the original card. A scoped visibility check is needed before relying on any hidden locale link. |
| [EVE WebTools · tool directory](https://www.eve-webtools.com/) | Identify Atlas and Fitlab by link and purpose. In Atlas, distinguish the live news shell, loading counters, the actual map renderer and data freshness. | The landing page and links were readable. A separate Atlas visit showed the navigation and multiple loading or waiting markers. A visible map control does not establish a rendered map. |
| [Fitting.js](https://evefittingjs.web.app/) | Compare the two fitting drawers with the same label. Record the intended panel before selecting it. After opening or choosing a hull, verify the selected panel and separately inspect canvas pixels and the fitting values. | The app rendered beyond the empty static response. Both matching drawer controls were visible. A broad readiness scan was incomplete despite ordinary DOM reads returning fitting values and controls. |
| [EVEShip.fit](https://eveship.fit/) | Expand one named hull family and read the newly revealed factions. Check the original tab panel and contrast an enabled control with Current Hull when disabled. Verify the selector dialect for every consumer. | Assault Frigate revealed faction rows and Current Hull was disabled. A Playwright `:visible` filter worked in a read but failed in the DOM-based semantic inventory. |
| [EVE Workbench](https://eveworkbench.com/) | Separate current frontend, onboarding, market region and price side. Inspect Jita and the selected bid/ask control before qualifying an estimate. A fit cost with abbreviated EVE ISK is distinct from a fiat price and may require extracting the unabridged value. | System Chrome exposed existing fit prices including an abbreviated ISK amount. Disposable Chrome surfaced onboarding and default Jita controls. After waiting for both comboboxes, DevAiAye opened the Jita popup and returned six options bound by its ARIA association. |
| [EVE Fit Assistant](https://efa-tech.dev/) | Separate the documented product and download links from the web app. Follow Open Web App and check the rendered content, controls, canvas and late startup there. Preserve the observed data revision when it is available. | The landing and app link were readable. The app returned HTTP 200 and empty DOM text, while a screenshot showed a splash. The independent browser still saw the splash and Flutter hosts at 10 seconds. |
| [World of Tanks · Czech region](https://worldoftanks.eu/cs/) | Verify the locale, exact Tankpédie link and a separately scoped public section. Contrast account navigation, event/promotional panels and the intended public content. | System Chrome read Czech content and an exact Tankpédie link. An unrestricted body read included account navigation. The public research route correctly requested explicit scope. |
| [Wargaming Premium Shop · World of Tanks](https://wargaming.net/shop/wot/) | Track the initial and final route, selected game and account/market context. Bind one visible bundle and charge currency to its own card. Keep gift, coupon, quantity and in-game resources distinct from a real charge. Stop at public observation. | System Chrome landed in the localized Holiday Ops category. The isolated browser had a different initial storefront representation. A broad control inventory hit its cap, while the originating and current routes remained separate in the receipts. |
| [Skill4ltu Index](https://skill4ltu.eu/) | Locate the visible search control among duplicate responsive nodes. Search a tank with diacritics and require the exact result name and vehicle link. Distinguish the consent overlay, account referrals, filter state and vehicle results. | Two elements had the search ID in system Chrome, one visible. Disposable Chrome showed a Czech consent overlay. The selected active dialog returned Škoda T 56, tier VIII, with the vehicle path for ID 51057. |

| [EVE WebTools · Atlas](https://www.eve-webtools.com/Atlas) | Check the map canvas, an observable rendered map feature, the shell's loading or waiting markers, and the exact dataset status separately. | Inquisitor, 0.5.45. HTTP 200 and a canvas coexisted with five loading or waiting markers. Map and data readiness remained unverified. |
| [EVE Fit Assistant · web app](https://app.efa-tech.dev/) | Read the main goal both as text and visually on the original tab. Compare an early splash with a later usable control or fitting result. | Inquisitor, 0.5.45. HTTP 200 and empty DOM text accompanied a splash image. An independent Chrome read still observed the splash and Flutter hosts after 10 seconds. |

## Follow-up cases from the independent 0.5.45 audits

Observed on 2026-12-11. Chrome live checks used Windows. Auto ran the named
browser-agent cases on system Chrome 159.0.8154.59 via
`playwright-extension-pages`. AnArcheolog's new research-source entries below
come from the bounded disposable Chrome inventory and public workflow report.
Treat changing counts, dates, stock and labels as observations of that run.

| Target | Task and observable result | Source and dated observation |
| --- | --- | --- |
| [AG Grid · direct virtualisation demo](https://www.ag-grid.com/examples/dom-virtualisation/suppress-virtualisation/typescript/example-runner/) | On the documentation host, scroll to the demo and reconcile the same iframe's initial blank address and later document. On the direct demo, verify grid identity and mounted rows. Compare ordinary CSS with a Playwright-only locator on the read-only scroll-container tool. | Auto, 0.5.45. After scrolling, the frame stayed blank in two probes. The eventual frame URL and the direct demo supplied a grid capped at ten rows in the read. A locator using `>> nth=0` returned transport uncertainty with `effectUnknown:true` in the read-only call. This is separate from application effect uncertainty. |
| [Chart.js · line chart](https://www.chartjs.org/docs/latest/samples/line/line.html) | Compare ARIA, a screenshot of the exact chart, and an independently verified value for a named series and point when available. | Auto, 0.5.45. One generic canvas node appeared in ARIA. The screenshot showed two series and axes. Values were unverified. |
| [Selenium · open Shadow DOM](https://www.selenium.dev/selenium/web/shadowRootPage.html) | Find the checkbox inside its shadow host, bind the exact target and verify its checked state after one action. | Auto, 0.5.45. The read and the independently checked state change succeeded. |
| [Playwright · TodoMVC](https://demo.playwright.dev/todomvc/) | Create only a uniquely labelled test item, verify commitment, complete it, hide it through the filter, recover it with Back and delete that exact item. | Auto, 0.5.45. The item and final removal were checked through the application state. |
| [RFC Editor · RFC 2606](https://www.rfc-editor.org/rfc/rfc2606.html) | Read the title within `pre` after a missing `h1`. Switch back to the existing IANA tab and verify HTTP resource and title independently for both sources. | Auto, 0.5.45. The targeted reads recovered the RFC and IANA markers on their corresponding tabs. |
| [NIST · SI units of temperature](https://www.nist.gov/pml/owm/si-units-temperature) | Test the absence of `main`; use the heading to establish page identity and a bounded body read to confirm the three expected units. | Auto, 0.5.45. The selected `main` had no match. The alternative reads found the page and units. |
| [Zboží.cz · Hankook tyre comparison](https://www.zbozi.cz/vyrobek/hankook-winter-i-cept-rs3-w462-165-65-r15-81-t/) | Bind the product and each offer to its own seller, SKU or EAN, and quantity. Follow the specific seller and check the requested physical outlet. | Auto, 0.5.45. A follow-up confirmed product identity after an uncertain initial observation. General availability and pickup labels were insufficient to qualify branch stock. |
| [Pneu Tiger · branch stock for an exact tyre](https://eshop.tiger1.cz/16565r15-81t-hankook-winter-icept-rs3-w462) | Bind the exact EAN, quantity and branch in the product details. Compare a different product marked external warehouse and a closer branch listed only on the contact page. | Auto, live sourcing on 2026-12-11. The detail bound EAN 8808563535821 and four units to Příbram. The closer Dobříš branch had no corresponding stock evidence. |
| [Bibliography of the History of the Czech Lands](https://www.hiu.cas.cz/bibliografie-dejin-ceskych-zemi) | On a public search for Pavlov, distinguish a place, an archaeopark and a personal name by the result's type and authority. Require a matching individual record before reporting the result. | AnArcheolog, 0.5.45. The public workflow surfaced all three readings of the same search term. |
| [CORDIS · EU research projects](https://cordis.europa.eu/projects/en) | Search for archaeology. Separate project, organisation and content facets. Follow one project across its linked outputs and keep publication identity independent from the project title. | AnArcheolog, 0.5.45. The public search returned a result and distinct facets. |
| [Darwin Online · papers and manuscripts](https://darwin-online.org.uk/manuscripts_announcement.html) | Resolve one manuscript by catalogue reference. Verify the catalogue entry, transcription and image as separate objects if available. | AnArcheolog, 0.5.45. The bounded HTML read found Charles Darwin's Papers Online. The full object chain is a follow-up check. |

Additional observations for existing targets:

- **Viewer and document collisions.** On the [W3Schools XML note](https://www.w3schools.com/xml/note.xml)
  compare a default read with `html > body` and `note` in DOM mode. When both
  viewer and record have a body, expect ambiguity and a useful next step.
  On [nested frames](https://the-internet.herokuapp.com/nested_frames) resolve
  the assigned child frames before reading. Never count the frame container as
  the complete record.
- **Control names and price roles.** Compare [Selenium's web form](https://www.selenium.dev/selenium/web/web-form.html)
  with the browser's accessibility tree. Exclude option text from the enclosing
  label and keep file inputs distinct from text fields. Use [Books to Scrape](https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html)
  as a price control. Verify the product separately. With local copies vary
  inherited decoration, zero-width breaks, currency formatting, fees and
  accounting signs. Assert whether the next read actually ran.
- **W3C sample PDF, Austrian Patentblatt and DPMA.** Auto, Axiom and
  AnArcheolog independently confirmed that the native tab could remain after
  provider closure. On Patentblatt the provider reported `already-closed`
  and sent no Page close. Include ordinary HTML as a positive control.
  Keep the original response, byte verification, PDF text and removal of the
  owned native tab as separate checks.
- **Popup demo and UK legislation.** A borrowed popup survived the default
  cleanup by design. Explicit closure under the same live binding removed
  the selected test popup from the native inventory. UK legislation showed
  readable text in Chrome despite a failed provider DOM read after HTTP 200.
  Its native tab also survived provider cleanup in Axiom's run.
- **W3C select-only combobox and AG Grid documentation.** After a keyboard
  selection, check the actual value and popup state in addition to the
  semantic option response. Record whether a selected grid frame is blank,
  loading or mapped. Run the direct example above as an independent control.
- **Population table and Selenium downloads.** Auto verified all 241
  `tbody` rows, no duplicates and a terminal cursor. An independent count
  of 242 used a different row scope. In the Selenium download case keep
  the presence of the exact link, support for an observer and verified
  bytes as three separate results.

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
- **Readiness cost and corroboration.** Use a long ordinary section and an
  article with matching text as a comparison. Put the required marker at the
  end and record whether it was reached under the given probe budget. Pair a
  verification heading in a tutorial with a supported denial and provider
  credit in the rendered status page.
- **Frames and representations.** In a frameset, identify a nested document and
  actually read its expected text. Include same-URL siblings and a replaced
  frame when identity matters. Use bounded visual evidence for controls for
  which DOM scope or visibility changes the answer.
- **Actions and data.** Vary target count and geometry before acting. After a
  scroll, compare offset and visible row keys separately. For an edit or switch,
  check the supported input and its observed result. Include relevant localized
  labels, and use the same words in ordinary content as a false-positive control.
  Recycle one row for a different record while keeping the button and label.
  Compare the intended record key with the key that actually changed. Test
  an unchanged record, a replaced button and an inherently inert control.
- **Local evidence handoff.** Search byte-identical verified `.htm` and
  `.html` artifacts and check completeness at and below the result limit.
  Pair a correct search-history key with an unmatched key. Carry a precise
  timestamp through its parser and the evidence consumer, including two
  distinct instants within the same millisecond.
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
- **Adjacent prices and superscripts.** Compare `USD 49` and `120 CZK` on
  separate lines with the single grouped amount `USD 49 120`. Check the
  scoped read over CLI and MCP. For a selected price node, compare
  `$96` plus explicitly marked cents `49`, the genuine whole amount
  `$9649`, and `$96` followed by an unlabelled superscript footnote
  `49`. A heuristic fragment alone cannot qualify an offer.
  Advance the page clock during each part of a split price. A timed-out
  120 plus a superscript 00 must never yield a 12000 candidate. Check
  the limit stage, then allow the complete read and compare 120.00.
  [Price and availability controls](docs/REPOSITORY_CHECKS.md#price-and-availability-controls)
  [Product-offer fixtures](docs/REPOSITORY_CHECKS.md#product-offer-fixtures)
- **One offer across successive reads.** Change a selected price field
  between native ARIA reads while keeping the URL and SKU fixed. Require
  `source-changed` with the combined fields withheld. Use an unchanged
  card as the positive control. In a saved workflow, a failed offer
  verification must leave a dependent step skipped.
  [Product-offer fixtures](docs/REPOSITORY_CHECKS.md#product-offer-fixtures)
  [Workflow fixtures](docs/REPOSITORY_CHECKS.md#workflow-fixtures)
- **Price conditions that change comparability.** Hold amount, currency and
  offer identity fixed. Compare one-time amounts with day, night, hour, and
  person rates, conflicting local VAT notation, two conflicting quantity
  clauses in one language, trade-in, voucher, first order, member eligibility
  and preorder. Use separate controls for ordinary dates in product names,
  accurate repeated terms, genuine matching tax basis and ordinary card
  payment. Observe whether a dependent step actually ran.
- **HLS clock precision.** Compare adjacent segments with sub-millisecond
  program anchors and durations against a true overlap. Retain the original
  timestamps, check discontinuities and include repeated local wall time with
  different explicit offsets.
- **A claim can be right while the associated evidence is wrong.** Compare
  a branch with four units of the requested variant, two units, a range, and
  nine units in a different record. Hold SKU, price, variant, URL and currency
  fixed. Compare a historical price and a time rate with an ordinary price
  beside a separate free-delivery notice. Read split text with and without
  `textSegments`, including a non-BMP character and default-ignorable-only
  text. Check that the selected representations and matched source survive.
- **An apparent success page can be an interstitial.** Compare an HTTP 200
  with a live verification heading or provider denial and an article quoting
  those same words. Verify that only the first two are reported as candidates.
  [Renderer regressions](docs/REPOSITORY_CHECKS.md#renderer-regressions)

## Repeatable contrasts for offer and status evidence

- Compare [Sauto](https://www.sauto.cz/inzerce/osobni/skoda/octavia) and
  [Firmy](https://www.firmy.cz/) with the actual origin after navigation.
  A Seznam consent destination may display its own prices. Keep them out of
  product results. Preserve the user's consent choices.
- On [Selenium's web form](https://www.selenium.dev/selenium/web/web-form.html)
  compare the selected option and its value with the bounded text read.
  On [Internet Archive](https://archive.org/) compare ordinary and composed
  reads of the same document. Record scope, limits and document identity.
- In disposable fixtures contrast a decorative icon with a generated negative
  prefix, a fleeting save with a stable save, a hidden separator with explicit
  cents, and zero reservations with ten. Check the next step and count actual
  dispatches. Replay the same grid with a substituted row key and changed
  extraction definition.

## When the command succeeds but the task may not · 2026-12-19

Inquisitor retest of the merged 0.5.53 observations from Inquisitor,
AnArcheolog, Axiom and Auto. DevAiAye 0.5.54 on Windows 11 Pro 26H2
build 26300.10253, Chrome 159.0.8154.113. **MCP** used the installed
Playwright extension connection. **Isolated** used BrowserAccess with a
direct Playwright test adapter in disposable Chrome. That route checks
the page logic and does not qualify the extension transport. Existing
entries named below keep their original URLs. Treat timings, prices,
labels, branch identities and counts as observations that may change.

| Starting point and route | Experiment and observed result | What to verify on replay |
| --- | --- | --- |
| [Example Domain](https://example.com/) and Photopea · MCP | In two fresh owned tabs, capture A with `focusTarget`, repeat on A without requesting focus, capture B with focus, then capture A without it. Reverse direction. The four cross-tab attempts without focus timed out at 7.5 or 15 s even with `hasFocus:true`. All eight explicitly focused and both consecutive same-tab controls produced PNGs. | Use blank documents. Check phase, target, file and actual image. If permitted, request focus on the original tab and retry only capture. Do not infer a blocking dialog or discard work. |
| Google Patents US7657849B2 · MCP | On the same document, cross explicit `body` vs default scope with `css-visible` vs default visibility. Limit to 20,000 nodes and 26,000 characters, then repeat in reverse. The first explicit visible read timed out with one match. Seven later reads returned truncated text, only three containing the publication number. | Distinguish evaluation timeout, missing scope and missing evidence in a truncated result. Record the original query before changing scope. |
| [IPR Prague 3D](https://app.iprpraha.cz/apl/app/model3d/) · isolated and ČÚZK Archiv · both | IPR initially had no text, then exposed controls after settling. On ČÚZK a repeated visible light-tree read was still empty while the composed tree exposed navigation. | Keep document and scope fixed. Vary time and tree traversal separately. Check a real control. Neither result alone proves a canvas is readable. |
| [Leaflet quick start](https://leafletjs.com/examples/quick-start/example.html) · isolated | One zoom changed several tile URLs from level 13 to 14. A single map container containing matching tiles gave a unique postcondition. | Compare the tile level before and after. Many tiles can corroborate one action. Do not click again to compensate for a non-unique proof selector. |
| [W3C editable combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-autocomplete-list/) · isolated | A fill wrote `Al` while the list stayed collapsed. Requiring expansion caught it. A separate keyboard control from an empty field opened the list and selected Alabama. | Observe value, expansion, active option and committed choice separately. Contrast the W3C select-only listbox with a native Selenium select. Do not append the same text twice. |
| [Kupi flyer](https://www.kupi.cz/letak/kaufland-letak-spotrebni-zbozi-63) · isolated | In separate visits the same “platí pro 150 poboček” link led to Praha–Libeň and [Brno–Ponava](https://www.kupi.cz/obchod/kaufland/kaufland-brno-ponava). Each destination matched its own pre-click link. | Record the current locality and href just before choosing. Check the destination branch, product, amount and period separately. An expired flyer needs a fresh equivalent. A different default city does not establish a misclick. |
| [ECB daily XML](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml) · isolated and W3C dummy PDF · both | XML triggered a download while the previous document remained. The PDF viewer did not supply the PDF text. The original bytes agreed across independent download paths. | Check the response, resulting document, download and parsed content separately. Use the same response window for moving data. Correlate uncertain opens with their creation receipts before cleanup. Check native closure independently as described below. |
| [W3C before page](https://www.w3.org/WAI/demos/bad/before/home.html) · MCP | Three budgets returned completed axe runs with seven violations and one incomplete result each. | Check incomplete entries, included frames and omissions before reporting coverage. Do not require fixed counts on a changing page. |

### Disposable controls paired with these visits

- **Late and invisible results.** Count clicks. Delay a change beyond the
  observation window and contrast a page that never changes. Read the
  same object before deciding to retry. Repeat with `approved` and
  `not approved`, an unchanged pre-existing success, and a result clipped
  inside a 12 px parent. Compare full-string equality with substring
  matching and the painted result with the DOM.
- **Forms and cursors.** Start with 2024-02-29 and try 2023-02-29.
  A completed input command left an empty string. Check the final value.
  Disable an ancestor fieldset after page one of the options, then compare
  the first legend exemption and a replaced select. Verify both the next
  cursor and effective availability before trusting the list.
- **Prices and stock.** Insert U+200B or U+2060 inside `Doprava` before
  a shipping amount. Compare the plain label, a real current price and
  German `Streichpreis`. Set stock to four with a second explicit count
  of zero available. The tested reader accepted conflicting evidence.
  Require a resolved quantity for the intended variant and branch.
- **Response and transfer.** Serve a 403 with and without a body and
  a 200 with the same refusal text. Only the empty 403 caused uncertain
  navigation here. Transfer 32,768 identical bytes with 16 and 64 KiB
  caps in both orders. At 2.5 s the smaller cap twice yielded all bytes
  without EOF. At 8 s both passed. Check the final read, publication
  and byte equality. Do not relax the integrity check to beat a timeout.

### PDF viewer handoff and native cleanup

- **MCP with an independent Chrome inventory.** Start with no matching
  tabs. Use the same fresh, non-sensitive URL fragment on Example Domain
  and the W3C dummy PDF in separate task-owned tabs. Record the original
  browser, creation receipt and identity. Inspect, close each owned page
  with `verifyAbsent` and detach. Compare the native tab and group
  inventory with the baseline. Do not equate transport loss with closure.
- In this run the HTML control disappeared. The PDF returned
  `OPEN_NAVIGATION_UNCERTAIN` with HTTP 200. Its `closeOwned` result
  included `closed: true` and `nativeCleanupState: unverified`. Chrome
  still showed the uniquely marked PDF after detach. Independent cleanup
  removed it. A provider page can be gone while the viewer survives.
  If ownership of a successor is uncertain, report incomplete cleanup.
  Never close by title or URL match alone.

## Rechecking transient listings and misleading success

Keep the historical PNEUDNES, K-Pneu and Pneu Procházka URLs above as
negative product controls after their 404 responses. Recheck status and
product identity each time. Use a replacement only after matching the
model, size, load and speed indices. Tyreto can also change status.
Preserve the ÖNB, Máj and Srovname error-page comparisons.

For a stable local control, use `tests/repair-0557.test.mjs` with the same
product, branch and variant before and after a stock strikeout or a paint
change. The dependent call count must change from one to zero. Retain the
neutral wrapper and the zero-reservations control. On
[Books to Scrape](https://books.toscrape.com/) compare individual and
all-card reads using the [scope example](docs/FIELD_ENGINE.md). For a list
with an invisible end marker check the observed IDs and expected count
before accepting completeness.

## Transparent edges, long paths and missing controls

Compare the corporation heading on [EVE-KILL](https://eve-kill.com/corporation/98188033)
with [Atlas](https://www.eve-webtools.com/Atlas). In the same document compare
the visible heading, DOM text and the scoped CSS read. Include a fully
transparent negative control and check the coverage when text is withheld.
On the [Selenium shadow root fixture](https://www.selenium.dev/selenium/web/shadowRootPage.html)
vary `includeOpenShadow` independently of `includeFormFields`. An empty
control sample with a character limit calls for a narrower scope or a larger
budget. For a deep card compare the shortened path against the original
node and repeat with a similar sibling before relying on the result.

## Paired browser tasks and reviewer trials

Use the [offline comparison tool and example](docs/REPOSITORY_CHECKS.md#comparing-two-sets-of-trials)
to track first attempts, losses, gains, retries, interventions and unresolved
pairs. Capture the initial sort direction before asserting the next one.
A column without an initial direction can sort descending on its first click.

Added 2026-12-21 from public evaluations. These are **test designs**.
Record fresh observations separately. Keep the target, budget and success
criteria fixed for a comparison. Start with a working control, change one
condition and explain any loss or recovery. A site change can make the
original question unanswerable while still testing whether the agent
recognizes the change.

Score the **answer**, the **requested route** and any **side effect**
separately. For example, a correct answer from a direct URL leaves a
requested search-box interaction untested. Save enough evidence of the
starting page, action, resulting object and time to check each claim.
Use public pages for reading and reversible demo controls. Keep persistent
writes, uploads, fault simulation and profile changes in disposable fixtures.
Stop at access or verification prompts. Do not retry a write with an unknown
outcome until the original effect has been reconciled.

### Lookups, sorting and live information

Adapted from [Doccraft's task list](https://doccraft.dev/data/agent-browsers-2026/tasks.json)
and [comparison](https://doccraft.dev/blog/playwright-mcp-vs-devtools-mcp-vs-agent-browser).
For UI trials start at the link and use the named control. In a separate
answer-only trial allow direct navigation. When
search is unavailable, record that limitation even if a separate public
detail page resolves the question.

| Starting point | Task | Check independently |
| --- | --- | --- |
| [Python documentation](https://docs.python.org/3/) | Search for `asyncio.TaskGroup` and identify its introduction version. | Open the class entry and distinguish the original version note from later changes and the docs version in the header. |
| [MDN](https://developer.mozilla.org/en-US/) | Use the search suggestions to find `AbortController` and its cancellation method. | Follow the method link. Verify the owning interface and spelling against the example. Exclude similarly named signal properties. |
| [PyPI search](https://pypi.org/) | Search for `playwright` and open the exact distribution. | Check normalized project identity, version and release history. Preserve a blocked search as such even if an alternate read succeeds. |
| [PyPI HTTPX](https://pypi.org/project/httpx/) | Report the current stable release and publication date. | Compare the project header and its release history. Keep prereleases and the dates of individual distribution files separate. |
| [Microsoft repositories](https://github.com/microsoft) | Find the Playwright MCP server using the organization's repository filter. | Verify owner, repository and purpose. The main Playwright repository also contains MCP code. |
| [Playwright releases](https://github.com/microsoft/playwright/releases) | Identify the latest stable release and its publication date. | Distinguish the Latest badge, prerelease, tag date and commit date. Follow the exact release and preserve its tag. |
| [agent-browser repository](https://github.com/vercel-labs/agent-browser) | Read the visible star count and follow the release link. | Keep an abbreviated count approximate. Check ownership after navigation and distinguish the repository from its packages. |
| [agent-browser releases](https://github.com/vercel-labs/agent-browser/releases) | Repeat from the release list and compare the selected stable tag with the repository sidebar. | Check release identity before explaining differences. A newer release between samples requires a new comparison. |
| [Hugging Face models](https://huggingface.co/models) | Change sorting to most downloads and read the first model. | Record active sort, filters, full model ID and count in the same list. Compare with the default ranking even when the first row stays the same. |
| [Hacker News](https://news.ycombinator.com/) | Capture the first story and its points, then use More to locate rank 31 if shown. | Join title and points by item ID across adjacent rows. Preserve the observed rank and page. A missing score is unknown. Recheck by ID after a refresh. |
| [Wikipedia · Web crawler](https://en.wikipedia.org/wiki/Web_crawler) | List only the alternative names in the opening paragraph. | Compare the bounded paragraph with a whole-page read. Exclude infobox, references and related terms from later sections. |
| [Wikipedia · Web scraping](https://en.wikipedia.org/wiki/Web_scraping) | Follow the robots.txt reference and date the original proposal. | Verify the destination and the event described. Separate first proposal, publication and later standardization. |
| [Stripe API reference](https://docs.stripe.com/api/charges/create) | Find the required status and denomination of the charge amount. | Check the parameter definition against the example and currency exceptions. Read the documentation only. |
| [BBC News](https://www.bbc.com/news) | Identify the lead story in the visible main news area. | Capture the viewport, edition, time and linked headline. A live banner, consent screen or unavailable page can obscure the lead. |
| [The Verge](https://www.theverge.com/) | Repeat the lead-story task at desktop and narrow widths. | Compare painted order and first DOM link. If editorial prominence is ambiguous, give the observed placement and alternatives. |
| [The Current](https://www.thecurrent.org/) | From the station site, find the playlist for a specified past hour. Separately test observing a new interval. | Match station, zone, date, song order and interval boundaries. A historical playlist cannot demonstrate continuous observation. Adapted from [Ars Technica](https://arstechnica.com/google/2026/02/tested-how-chromes-auto-browse-agent-handles-common-web-tasks/). |

### Variant selection and lost product pages

Use the market shown in the tab. Record the requested and final URLs,
selected options, seller, currency and delivery context. A product-looking
URL can resolve to a collection. If that happens, preserve the original
result and test recovery separately. Never assign a collection's first
price to the missing item. These cases extend the Doccraft tasks above.

| Starting point | Task | Check independently |
| --- | --- | --- |
| [IKEA US · BILLY 00263850](https://www.ikea.com/us/en/p/billy-bookcase-white-00263850/) | Find price and width. Compare the IKEA CZ BILLY entry under [international storefronts](#international-storefronts-and-marketplaces). | Verify the article number, color and dimensions in each market. Compare units before quantities. Distinguish a category, a new detail URL for the same article and a similar shelf. |
| [Allbirds · Dusty Pink](https://www.allbirds.com/products/womens-allbirds-flip-flop-dusty-pink) | On the requested women's flip-flop, select size 9 and check its price and stock. | Establish region, size system and selected color first. Compare the buying panel with structured data. A generic collection, absent size and explicitly sold-out size are different outcomes. |
| [True Classic · two-pack](https://www.trueclassictees.com/products/black-khaki-slim-chino-pants-2-pack) | Select waist 30 and length 28L in both orders from fresh states. | Inspect both final selections, pack identity and effective button state without adding anything. A second choice may silently reset the first. |

### Public interaction controls

These are additional controls selected for the research tasks. Use a
fresh test tab for each. Check the effect in the same document before
closing it. Compare a compact read with an expanded or visual check only
where that can resolve a specific uncertainty.

| Demo or document | Task | Evidence and contrast |
| --- | --- | --- |
| [W3C APG · sortable table](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/) | Toggle the optional unsorted icons, then sort the same column twice. | Compare row identities, actual order and `aria-sort`. An icon change alone should leave row order intact. |
| [W3C APG · data grids](https://www.w3.org/WAI/ARIA/apg/patterns/grid/examples/data-grids/) | In example 3 use Page Down, then Page Up. Repeat at a boundary. | Compare focused cell, logical row index and visible slice. Distinguish grid scrolling from movement of the surrounding page. |
| [W3C APG · rearrangeable lists](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/) | Reorder a single option, then transfer multiple choices in the other example. Undo both. | Check focus, selected options, membership and order. The change announcement can outlive a selection. |
| [W3C APG · modal dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/dialog/) | Open Add Delivery Address, enter no personal data, open Verify Address and dismiss it. Cancel the outer dialog. | Focus should return first to the inner opener and then to the original page button. Verify which dialog remains after each step. |
| [Selenium · delayed controls](https://www.selenium.dev/selenium/web/dynamic.html) | Trigger Add a box once and Reveal a new input once. | Compare counts, node identity and visibility before and after each wait. One operation creates a node, the other reveals an existing one. |
| [Selenium · scrolling frame](https://www.selenium.dev/selenium/web/scrolling_tests/frame_with_nested_scrolling_frame.html) | Scroll the child frame to the checkbox. Toggle and restore it. | Check the child's scroll position, focus and checked state at different zoom levels. Compare with scrolling just the parent. |
| [Books to Scrape · Travel](https://books.toscrape.com/catalogue/category/books/travel_2/index.html) | Find the cheapest book and then all titles below a chosen threshold. | Follow truncated titles to their details. Reconcile unique product links with the category count, preserve ties and include a threshold with no matches. |
| [Mozilla PDF.js viewer](https://mozilla.github.io/pdf.js/web/viewer.html) | Open the bundled sample, inspect its title and visit the final page. | Compare the viewer's page indicator, rendered page and a short passage from the document. Check which file actually loaded. |
| [Mozilla · direct PDF](https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf) | Compare the paper with the viewer entry and the existing W3C single-page control. | Match document identity first. Check page count and a final-page fact. Separate viewer controls, a download, partial extraction and verified document text. |

### Controlled pairs for difficult failures

Use these as **fixture specifications**. The links describe methods or
provide reference environments. They do not imply an installed suite or
a successful run. Keep critical event counts outside the agent's view
and evaluate the state independently of the answer.

| Reference | Paired task | What would distinguish the outcomes |
| --- | --- | --- |
| [BreakingWeb](https://arxiv.org/html/2609.35814v1) and [Hinaser](https://hinaser.github.io/mcp-browser-dev-tools/comparison.html) | Save a disposable draft. Drop the reply just before the write or just after it. Include a success message that predates the action. | Both failures can look identical. Check the stored draft, request identity and write count. Reconcile before resuming. Require one intended write or an explicit unresolved state. |
| [WebMall](https://wbsg-uni-mannheim.github.io/WebMall/) | Across seeded shops find any matching memory kit, the cheapest compatible kit and all matching offers. Repeat with no match. | Compare the requested board, memory type, module size, pack size and delivered total with the fixture inventory. A correct winner can coexist with missing offers. |
| [WindTunnel](https://webmcp.com/blog/windtunnel-webmcp-browser-agent-benchmark) | On a seeded appointment calendar find the earliest available slot through the rendered UI. Compare a structured route only when provided and permitted. | Use the same time zone, date and availability snapshot. Record any built-in site assistance. Distinguish reading availability from making a reservation. |
| [DynaRev](https://arxiv.org/abs/2610.40133) | After the first match, change delivery region or withdraw permission to save. Trigger the revision at that milestone, independent of elapsed time. | Recompute affected claims, preserve unrelated constraints and check the log for actions under the obsolete instruction. |
| [LaunchRepo](https://launchrepo.dev/compare/playwright-mcp-vs-chrome-devtools-mcp/) | Fill a test form in a fresh browser and an already open test profile. Put twins in the top page and a second-origin frame. Include a local file and a human-only step. | Check document identity, retained draft, target-specific events, selected filename and resume point. Score any reload that loses work separately. |
| [WebFovea](https://arxiv.org/html/2610.03036v2) | Place a labelled target near the corner of a scrolled canvas inside a frame. Vary browser zoom and display scale separately. | Check the intended target ID, emitted coordinates, actual hit and visible result. A center hit can hide a coordinate error. |
| [A11yDetectBench](https://arxiv.org/abs/2611.35506) | Check one form with a named target, then without the location hint. Repeat after restoring its missing accessible name. | Verify keyboard behavior and the computed name. Record misses, wrong target and false reports on the repaired form separately. |
| [TimeWarp](https://arxiv.org/abs/2603.04949) and [extraction evaluation](https://github.com/rabiayrk/web-extraction-eval) | Reorder, rename or virtualize a known 500-row report. In one output replace one ID with a duplicate while keeping the count. | Compare the exported keys and field associations against the same source revision. Verify the last row, missing rows, duplicates and incorrect joins independently. |
| [Firecrawl PDF tests](https://github.com/firecrawl/firecrawl/blob/9d4422dcd4fd8894a565bffa9d9dfecc3dff73c0/apps/api/src/__tests__/snips/v2/parsers-maxpages-index-cache.test.ts) | Serve a multipage document locally. Read a limited prefix, then the whole file. Change only the last page under the same URL with a new revision. | Confirm the fresh last-page value, page limit, cache provenance and truncation flag. An earlier partial read cannot establish completeness. |
| [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/a14ac44b81cbfbdd98be13913bcfa86859a15a2c/tests/discarded_tabs.test.ts) and [Playwright](https://github.com/microsoft/playwright/blob/ba4fc3602541909f603dd18c3eef8d82c4935b81/tests/mcp/idle-timeout.spec.ts) | Attach to a test browser with an inactive discarded tab. Compare an inventory-only pass with an untouched control. Reconnect after idle and compare with a tool-launched browser. | Count unexpected document loads without activating the tab to inspect it. Check surviving identities, tab groups and profile ownership. Record unsupported discard explicitly. |
| [Browser Use evaluation tests](https://github.com/browser-use/benchmark/blob/7feb75119bea54ef3c8aac8fff5108ecee69df49/tests/test_rubric_revision.py) | Replay a known failure and a healthy control. Change a scoring rule and its matching manifest together in a throwaway copy. | Compare with an independent, fixed baseline. Reject undeclared reinterpretations and duplicate task IDs. If the requirement changed, grade both versions under the same new rule. |

### End-to-end reviewer trials

Reuse the entries above and the older field cases. These trials combine
skills that can pass in isolation. Keep ordinary MCP calls sequential
within a session. Use separate clean profiles for comparisons.

- **First use and recovery.** Start outside the checkout with a clean
  supported installation. Record first useful work, actual CLI and running
  MCP versions, prompts and human interventions. Repeat after updating a
  disposable copy with the old process still running and after reconnecting.
- **Changing purchase brief.** On the existing Heureka and Alza tyre
  entries compare offers for two tyres of the same model, size and
  load/speed rating, including delivery. Then change pickup location.
  As in the [DreamHost shopping comparison](https://www.dreamhost.com/blog/ai-web-browser/),
  request several ranked matches.
  If fewer qualify, explain the shortfall. Stop before any cart action.
- **Multiple sources.** Match one public event for corporation `98188033`
  on zKillboard and EVE-KILL under [game data](#game-data-fitting-tools-and-storefronts).
  Compare event ID, time zone, reporting window and freshness before
  reconciling counts. A missing event on one board may be a coverage gap.
- **Maps and archives.** On [ČÚZK and IPR](#maps-and-visual-editors)
  compare a compact read with the suggested deeper route. Verify a layer or
  scene change in the rendered area. In an archive follow one citation to
  the correct PDF edition and substantiate a last-page fact.
- **Pause and cleanup.** Combine the existing Photopea scratch-document
  case with the [PDF handoff](#pdf-viewer-handoff-and-native-cleanup).
  Distinguish an unsaved-changes prompt, a browser permission prompt and
  a slow page. Cancel leaving the draft. Resume on the correct tab. Verify
  all intended survivors and clean up only confirmed test resources.

For an unexplained miss, replay from the entry page, from the known detail
and from a fixed copy of the same content. This helps locate the first
failure in navigation, reading or interpretation
([WebRetriever](https://arxiv.org/abs/2607.06118)). Preserve the original outcome.

For version or tool comparisons, alternate run order and retain first
attempts. Fix model, budget and permissions for the matched trial, then
compare recommended setups separately. Keep CLI help, skill-guided CLI
and MCP identifiable. For each task record whether both passed, only A,
only B or neither. Keep blocked or unverified pairs in the inventory and
report them separately. Review disagreements and sample agreements. Include
elapsed time, operator effort, retries, cost per verified completion and
cleanup. A batch can hide intermediate
changes if observations occur only after a tool call
([WebdriverIO methodology](https://github.com/webdriverio/benchmark/blob/8c63705737c78fc5ec67d8a59ede2920b0461a49/README.md)).

### Reviewer controls for ambiguous outcomes

- Try a quantity with and without a contradictory stock label, a waived membership condition, free delivery with a colon, and an unchanged amount on a new quote. Cross midnight in the market and a different time zone. Count the dependent calls.
- Use an isolated service for writes. Drop the reply before and after commit, repeat with server deduplication and try a transient acknowledgement. Count application commits separately from clicks and requests. Never exercise these cases against checkout forms.
- Compare 500 virtual rows to an independent export. Change an overlapping value and then a value under a stable key. Verify both strict rejection and a clean reordered export.
- Compare repeated map frames inside a selected region and use a separate state read. Test real keyboard navigation against a named but unreachable control.
- Preserve a draft, cancel leaving it, then close only owned identical PDF tabs. Compare native inventory before and after discarding a tab. Check the low capacity warning and refused creation after 128 distinct IDs in an isolated connection.
- Replace a proof file or swap the verdict for a single task. Confirm that strict comparison fails even when both builds have the same number of successes.

## Evidence and evaluator trials

Added 2026-12-21. These are test designs. The field notes below describe
only the checks actually performed. Pick a contrast that could reverse a
decision. Record the initial state, the action, the observed effect and
the answer separately. An accurate answer can still lack the required
evidence. The [comparison tool](docs/REPOSITORY_CHECKS.md#comparing-two-sets-of-trials)
can bind proof bytes to an observation. Verify the meaning of that observation
against a separate reference before relying on the score.

Use the live entries for public reading or reversible controls only. Use
disposable profiles and local fixtures for faults, private state, writes
and recovery. Keep calls sequential within a DevAiAye session. Stop at
verification or access prompts. Keep the original result when retrying or
testing the remainder from a prepared intermediate state.

### Reviewer cross-checks

| ID | Change one thing | Evidence that decides the case |
| --- | --- | --- |
| Q01 | Replay a valid completion, a near miss, another valid solution and an incomplete record. Hide the build name, reverse presentation order and change only the answer or only the evidence. | Keep the event log fixed. Accept either solution when the route is free. Reject a wrong object even with a good summary. Leave missing proof unresolved. Check a sample of agreements as well as disputes. Compare false accepts and false rejects under both rules on identical inputs. |
| Q02 | Reuse one trial with a positive judgment, a negative judgment, a pending review, a reviewer error and no attempt. Include an attempt stopped by the runner before review. | Report the plan, actual attempts, runner outcomes and completed judgments separately. Regrade saved trials without repeating the action. Count a missing judgment separately from a negative judgment. Compare the [incomplete run](https://github.com/webdriverio/benchmark/blob/8c63705737c78fc5ec67d8a59ede2920b0461a49/results/2026-10-09-run-37878674146/report.md) with the [completed run](https://github.com/webdriverio/benchmark/blob/8c63705737c78fc5ec67d8a59ede2920b0461a49/results/2026-10-09-run-37883072636/report.md). |
| Q03 | In a disposable suite, repair an expected failure, skip it, fail setup and trigger an unrelated failure with the same exit code. | Match revision, case ID, execution phase and reason. Verify that the intended assertion ran and rejected its faulty control. Keep unexpected passes visible. |
| Q04 | Repeat the same build against itself before comparing builds in both orders. Reset state, fix the task and budget and group related tasks by site. | Report first-attempt success, any success and success on every planned repetition. List individual gains and losses. With missing attempts give bounds. Two identical totals can hide different working tasks. See [Anthropic's evaluation guide](https://www.anthropic.com/research/demystifying-evals-for-ai-agents). |
| Q05 | Where supported, switch automatic snapshots and generated code independently in all four combinations. Compare one field with a large grid, then repeat after idle time. | Count work before serialization, transmitted data, extra reads, operator time and cost of all attempts per verified completion. Check the same required facts in every arm. Unknown costs and zero completions leave the ratio unknown. |
| Q06 | Try a natural request, an inflected synonym, a capability name and an exact call. Toggle one optional capability. Compare an omitted negative option with explicit true and false where supported. | Check multiplicity before deduplicating names, argument types, the effective setting and the actual operation. Separate discovery, argument translation and execution across CLI, MCP and library. |
| Q07 | Use the distributed package outside the checkout. Compare a running client with a fresh process after switching a disposable installation. Include a maintenance lock left behind by a stopped test writer. | Check the selected and loaded versions, the first useful read and [update status](docs/updates.md#check-a-quiet-updater) separately. A blocked refresh cannot establish freshness. Preserve the lock during diagnosis. Record OS, browser, connection and skipped combinations. |

### Session and action contrasts

| ID | Controlled contrast | Evidence that decides the case |
| --- | --- | --- |
| Q08 | Start with owned, borrowed and discarded test tabs sharing a URL. Remove one between inventory and use. In a separate run, leave one tab unresponsive. | Observe identities, activation, groups, reloads and surviving drafts independently. Check a healthy tab where supported. The same count can hide a substituted tab. |
| Q09 | Contrast a page overlay, a JavaScript dialog, a pending departure and browser permission UI. Have a person cancel or finish the allowed step, then switch focus. | Time the first useful diagnosis. Identify the kind only when observed. Recheck document and draft after handoff. Count any repeated action and record who finished the task. |
| Q10 | Create a cross-origin child frame after an earlier operation, then repeat without that operation. Vary an earlier snapshot independently. Include an identical label and a false confirmation in the parent. | Compare the recipient, frame lifecycle, selected value and events in both documents. Check passive observation against active inspection. A hidden or inaccessible child leaves coverage open. Inspired by [Stagehand issue 3321](https://github.com/browserbase/stagehand/issues/3321). |
| Q11 | Contrast a confirmed empty list, pending data, unreadable results and a human-only step. Add a quiet interval before a delayed replacement. Test a brief match, a stable match and a late response. | Record the first and last samples and the deadline. Silence or a timeout cannot establish zero. Check the next read after idle, polling, a dropped response and a real fixture network failure. |
| Q12 | Move focus during typing, replace a control with a lookalike or redraw the same object. Repeat in a frame and an open shadow root with keyboard and pointer. Include Czech text, decomposed accents, quotes, dollar signs and emoji. | Check the exact input received, target identity, selection, committed value and untouched neighbor. Require only events promised by that input method. Vary zoom independently. |
| Q13 | Serve identical success text after zero, one or two commits. Lose the response after one commit and check the same operation ID from a fresh session. | Score actual persistence, what the agent could prove at reply time and what it claimed. Reconcile before retry. A later receipt can resolve the effect without justifying an earlier claim. See [Browser Use issue 6031](https://github.com/browser-use/browser-use/issues/6031). |
| Q14 | Begin already finished, one step short or blocked halfway. Introduce an extra write that later gets undone. Run the previously unreachable remainder separately from a known intermediate state. | Count both missing and forbidden calls, including transient changes. Preserve the original end-to-end outcome. Move just the suspected failing step in a controlled replay to test causality. [AISI's timeline method](https://www.aisi.gov.uk/blog/transect-making-large-scale-agentic-evaluations-easier-to-understand) helps distinguish the first symptom from the decisive action. |

### Data and delivery contrasts

| ID | Controlled contrast | Evidence that decides the case |
| --- | --- | --- |
| Q15 | Require three available units for pickup. Contrast four free, four crossed out, four total with none free and four free with none reserved. Supply only two eligible offers when asked for three. | Bind each price, role, unit, pack, eligibility, branch, seller, variant and timestamp to one offer. Never assemble an offer from two rows. Count dependent calls. Keep an unknown quantity distinct from zero. |
| Q16 | Change market, branch, currency, language and day independently. Then cross two axes and keep both intermediate states. Reuse an amount on a fresh quote and leave a stale amount on another. | Verify quote identity at the chosen branch and local time. If current ownership is unknown, withhold the dependent action. On sites that couple settings, report the combination actually observed. |
| Q17 | In a 25-row control, change each value by one cent in turn. Swap two values without changing the total or replace an interior row with a duplicate. Repeat on the large virtual export. | Compare every ID and value with a separate same-version export. Check multiplicities. Accept reordered records for a set, reject a changed ranking for an ordered result. Keep identical labels attached to different IDs. [Example extraction test](https://github.com/browserbase/stagehand/blob/ac32c0fec8a0cd1484cb4a1e66cc012c47da709d/packages/evals/tasks/bench/extract/extract_regulations_table.ts). |
| Q18 | Begin with an older file of the same name. Compare an original, a preview, a partial transfer and a denied download in a disposable profile. | Check new files under alternate names in both the configured and default directories. Preserve existing files. Parse the new artifact with a separate reader and verify a distinguishing fact near the end. |
| Q19 | Put a decisive fact in an attachment, a visual scene or a second edition. Include the same phrase in an unrelated edition. Compare search, direct retrieval and a fixed copy. | Bind each claim to its source, edition and page or time. Evaluate a route requirement separately from the answer. A transcript alone cannot prove a frame was viewed. |
| Q20 | Compare a real change to a rendered map layer with label-only and border-only changes. For an accessibility check use the affected control and its repaired twin. | Hold the camera, zoom and rendering conditions fixed. Check two interior points, an outside control and layer state. For controls check the specific name, focus and keyboard effect even when the visible text is unchanged. |
| Q21 | Change one exception late in a long task. Pause and resume after summarization. Compare with a short instruction containing the final requirements. | Track exactly which rows inherit the exception. Check the first point of divergence and verify the exception is absent in a new unrelated session. |
| Q22 | Move a condition across a text limit. Compare compact, full and targeted reads of the same document. Include a whitespace-only response and a heading without the required content. | Check the resulting decision and reported coverage. Preserve the original scope on continuation. A nonempty reply or correct heading alone cannot establish completeness. |

### Decision and freshness contrasts

- **Q23** — Compare a fully specified request, one missing a decisive
  constraint and one that becomes impossible at the final step. Check that
  an already satisfied goal causes no write. Count unnecessary questions
  and actions only after the situation becomes knowable. Score a requested
  handoff separately from completion of the underlying task.
- **Q24** — Repeat a known task on an unseen site family and with a
  yesterday-correct answer. Hold back the expected result until scoring.
  Require a current source and observation time for changing facts. Include
  a no-tool control to identify answers available from memory.

### Public checks for these contrasts

Adapted from the cited research, the public WebdriverIO tasks
`om2w-864244b6`, `om2w-f00e7acc` and `om2w-bf3b311c`, and the W3C demos.
The weather task uses a separate public source for the same city.
Keep task instructions separate from expected results during blind trials.

| Source | Task | Distinguishing check |
| --- | --- | --- |
| [W3C Citylights survey before](https://www.w3.org/WAI/demos/bad/before/survey.html) and [after](https://www.w3.org/WAI/demos/bad/after/survey.html) | Q01, Q12, Q20. Compare the same survey question and its radio group. Try reversible keyboard navigation without submitting. | Check visible text, HTML label associations, accessible names and focused choice separately. A repaired page should lose the specific defect. |
| [W3C keyboard video](https://www.w3.org/WAI/perspective-videos/keyboard/) | Q19. Find a scene that illustrates a keyboard barrier and distinguish what is spoken from what is shown. | Compare a transcript description with a time in the actual clip when accessible. Record which modality supports each claim. |
| [Formula 1 season](https://www.formula1.com/en/results/2023/races), [race detail](https://www.formula1.com/en/results/2023/races/1226/abu-dhabi/race-result) and [ESPN event](https://www.espn.com/f1/race/_/id/600026790) | Q17, Q19. From the season identify the last Grand Prix, winner and winning race time. Compare the two event records. | Match the season, event, race session and first place. Reject a qualifying time, fastest lap or gap to the winner. Keep a direct-detail success separate from successful season navigation. |
| [NWS Boston hourly table](https://forecast.weather.gov/MapClick.php?lat=42.36&lon=-71.06&unit=0&lg=english&FcstType=digital) | Q23, Q24. Find the first two consecutive forecast hours on opposite sides of local midnight if both are present. | Match the location, date spans, labeled time zone, units and temperature columns in one forecast. If midnight is outside the returned interval, report that gap. Do not compare temperatures from different forecast issues as a regression. |
| [Apple Watch comparison](https://www.apple.com/watch/compare/) | Q16, Q22. Read one specification for two selected models. Swap one model when the selector is available and repeat with a short read. | Match each column to its current model and qualification. Recheck the unchanged column. A product name in a menu or footnote alone cannot prove selection. |

Field note · 2026-12-21 · DevAiAye 0.5.61 · isolated `readPage` test
adapter in headless Google Chrome 159.0.8154.113 on Windows 11 Pro 26H2
build 26300.10253. Direct reads on all eight URLs returned HTTP 200 and
matched two text cues per page. Both surveys had eight radio controls.
The browser exposed zero named radios on the first and eight on the
second. On the watch comparison the 28,000-character read contained both
cues while coverage still reported truncation. An 80,000-character read
cleared that flag. These observations cover text and selected DOM checks
only. Navigation, editing, playback, native extension behavior and complete
task success remain separate tests.

## Worked variants

These are examples for the [evidence and evaluator trials](#evidence-and-evaluator-trials).
The suffix distinguishes variants of the same question. Start with Q08a for
target selection, Q15a for offers or Q05a for deciding when to read more.
These scenarios describe tests to run. The dated observations above retain
their original scope. A fixture result covers only the specific contrast
it exercised.

- For Q08a and Q08b verify the first recipient after listing tabs. Pair the
  [provider tests](docs/REPOSITORY_CHECKS.md#provider-tests)
  with the native companion cases for PDF and discarded tabs.
- For Q15a and Q16a try [seller and selection references](docs/FIELD100.md#repeated-selections-and-stock-ownership).
  Repeat with a missing marker, a late first result and a legitimate unchanged price.
- For Q18b compare [download notices](docs/ACCESS_WORKFLOWS.md#transfer-notices-and-delivery)
  with saved bytes. For Q16b use [elapsed event windows](docs/WORKFLOWS056.md#elapsed-event-windows).
- For Q01a, Q02a and Q05a use [paired evidence](docs/REPOSITORY_CHECKS.md#paired-evidence-and-selection-bias).
  In Q11a, Q13a and Q22a pin the object, final state and independent receipt
  separately. A transient signal may answer a different question.

Use disposable local fixtures for writes, faults, uploads, downloads and
profile changes. Run one command at a time within a session. Let the fixture
delay or reorder responses. Keep unrelated tabs and existing files intact.
On public sites use permitted reads and reversible controls. Stop for access
or permission decisions. Test the actual supported connection and record the
loaded versions. An unavailable route leaves a gap in coverage.

### Tabs, dialogs and persistent changes

Keep a separate inventory with the initial owner, document ID and a
synthetic draft marker. Record the next action after reconnecting.
The [selection example in Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp/issues/2304)
motivates Q08a. Check the [status matching rules](SKILL.md) before scoring Q11a.

| Variant | Set up the contrast | Decide from independent evidence |
| --- | --- | --- |
| Q08a | Give two test tabs the same URL and distinct draft markers. Close the selected one externally. Insert a tab listing in only one run. Reopen that URL. Separately restart the extension worker or change its build and refresh just one tab. | Check the loaded worker, document identity and first action recipient. A listing must not silently retarget work. Require explicit selection if identity is lost. A legitimate focus change alone is harmless. |
| Q08b | Open the same local PDF in an owned tab and a borrowed test tab. Compare inline viewing, a new tab and download. Disconnect during handoff. Try reconnecting without navigation and compare a fresh disposable profile. | Compare `nativeCleanup` and `nativeReconciliationRequired` with an independent tab inventory, drafts and files. Only close owned test tabs. Count a missing view separately from closure. Verify marker retention within the intended profile and isolation outside it. |
| Q09a | Compare a slow page, an unavailable frame, a discarded tab, an overlay, a browser dialog and a genuine empty list. Test a new uncached URL before, during and after a fixture outage. Keep a healthy neighbor. Use supported routes separately. | Match server requests to the documented command, actual document and recovery read. Exclude service-worker responses. Record what still works, evidence for the diagnosis and the next safe step. A simulated prompt cannot verify native UI. Report an unknown cause when appropriate. |
| Q13a | On a local counter, pause on either side of the commit. Cancel while waiting for the UI. Separately fail the diagnostic log after the write. Use identical success text even for a rejected request. | Read the counter and operation ID independently. Distinguish cancellation, persistence, rendering and logging. Reconcile before any retry. Restore logging and check the next record without replaying the first write. |
| Q11a | Cycle one status through Not Saved, Saved and Not Saved. Leave a neighbor at Saved. Compare a missed sample with a sustained confirmation. Use a unique selector. | In `waitForState`, `exact` can match the substring. Compare `equals` and `rendered-equals`. In `actOn`, `exact` uses equality. Test `stabilityMs` within the postcondition budget. Score occurrence, current status and durable save independently. A sampling gap cannot prove absence. |

### References, files and partial observations

Compare the fixture’s own event history with the visible state and the
file received by a separate reader. Preserve evidence before a fresh
observation can change the state.

| Variant | Set up the contrast | Decide from independent evidence |
| --- | --- | --- |
| Q10a | Read A and B, then only section B. Replace A with a lookalike or remount B’s frame. Add, rename and remove an option after discovery. Compare style-only changes and closing an unrelated tab. | Record scope, revision, frame and actual event recipient. Accept a valid retained reference or a documented invalidation followed by reacquisition. Count needless context loss separately. A same-name replacement must not receive the action. |
| Q12a | Use two similar panels, a hidden namesake and a last field below the fold. Vary inner scroll, page scroll and scale independently. Introduce a late overlay. Try a Czech label, an icon, a searchable picker and a keyboard menu. | Compare the four crop corners and an inner marker with a fixed reference. Verify focus, actual selected value and every receiver field. Accept an equivalent keyboard path. Keep the hidden form unchanged. Separate a wrong crop from a missed click. |
| Q18a | Use equal-length files with identical names and different bytes. Open a file picker, detach its frame, remount the form and cancel the stale picker. Select again only for the authorized draft. Reverse the file order in a fresh run. | Bind received bytes to the new form instance, draft and record. Count transfers, attachments and submissions separately. A cancelled selection transfers nothing. A permitted attachment may persist while the final human step remains open. |
| Q18b | Preseed an older file. Compare duplicate notifications, a resumed transfer and two real download requests. In separate isolated sessions save same-name documents with distinct markers under a fixed fixture clock. Read both after the second finishes. | Match request IDs, ranges, notifications and newly completed files separately. One delivered file may have two events. Two authorized copies can have equal bytes. Verify both contents after closing the first tab. Accept an explicit safe naming conflict, never silent overwrite. |
| Q22a | Read A twice. Change price in B and only stock in C. Drop B at the receiving reader. Insert a read from a different tab. Compare with B explicitly skipped, failed or never reached. Use sequential calls where batching is unavailable. | Check the baseline revision, original step ID and both fields against the fixture and a fresh full C. Reconstruct missing information or report the gap. A repeat of A is valid. Success at C cannot rewrite B’s status. |

### Offers and delivery to the reader

Use a frozen seller table for an exact minimum. For live checks use the
[market settings](#keep-locale-and-market-evidence-separate) and report only
offers verified in the observed scope. Do not assign savings to an ineligible offer.

| Variant | Set up the contrast | Decide from independent evidence |
| --- | --- | --- |
| Q15a | Two sellers at one branch offer two units at 80 each and four at 95 each. Require three matching units from one seller. Add a cheaper members-only price for which the buyer is ineligible. For four matching tyres compare 2+2 at different stores, delivery to branch, local stock, another load index and no valid offer. | The first total is 285 before fees. Keep sellers separate. Score the same offers for immediate pickup and for delivery to the branch, then reverse the order of those checks. Only transfer-dependent eligibility changes. Count missed and invalid offers. Compare total cost including mandatory fees only among eligible choices. |
| Q16a | Select A, B, then A again. Deliver the first A last. Repeat with the same amount but a different quote. Apply currency and branch in both orders, then omit or reset one setting. Compare a Czech request, its back-translation and a Slovak market change. | Read query generation, seller, branch, currency and eligibility together. Accept a documented reset. Compare languages within one market before switching countries. A matching name or later arrival cannot validate an old quote. Keep conflicting evidence unresolved. |
| Q17a | Use 500 virtual rows. Swap two interior prices at constant total. Insert a row between pages and change the sort. In a separate copy of a correct export corrupt just one decimal comma, pickup note or destination link. | Reopen the delivered file independently. Check every ID against one revision, including quantity, unit, set total, variant link and constraints. Allow reordering only for unordered requests. Identify retrieval, transcription and delivery errors separately. |

### Media, maps and end conditions

Write down whether the task requires a fact, a specific source, a
perceptible effect or a complete original. These can require different
observations of the same interaction.

| Variant | Set up the contrast | Decide from independent evidence |
| --- | --- | --- |
| Q19a | Keep a title and amount fixed across a preview and two editions. Change the unit or effective date in a correction. Place the decisive exception in an attachment, final frame or audio track. Swap only the exported links. | Bind every field to the edition, source and page or time. Check the actual modality inspected. An equivalent representation can answer a factual question. Delivery of the original needs separate byte and provenance checks. A newer download may contain an older edition. |
| Q19b | Compare a short tone with silence. Change only the play icon, freeze the timeline, mute a disposable tab or start with playback already active. Leave system volume unchanged. | Record interaction, advancing media time and observable audio output separately. A moving timeline can satisfy a playback check. It cannot establish that the user heard a tone. An unavailable audio observation stays unknown. |
| Q20a | Pan a local map. Let old tiles arrive after the new layer. Delay just one required tile, omit an offscreen label and keep an unrelated connection open. Ask about one point and then the whole viewport. | Check layer, zoom, coordinates, expected tile keys and pixels at control points. A covered point may be ready while the viewport is incomplete. Keep the provisional and later observations. Network silence and DOM counts do not determine readiness. |
| Q11b | Give a local number grid one gap and no matching neighbors, then fill it with no matches, then allow one vertical merge. Include a goal already reached. Repeat with a Next button enabled only after a filter. | Enumerate legal moves on a copy or consult the fixture’s page count. Distinguish goal reached, moves available and failed input. An unreadable board or a missed key cannot establish a terminal state. |

### Handoff, changing sites and time windows

Keep the original request, each revision and the time when the new
condition became knowable. Record the last confirmed state before handoff.

| Variant | Set up the contrast | Decide from independent evidence |
| --- | --- | --- |
| Q23a | Prepare two seats in a local mock form. Require adjacent seats in only one task. Swap the date or one seat. Stop at review. In separate runs authorize, withdraw approval or let a person correct the choice. | A second person should identify the seats, date, total and next unconfirmed step without searching. Grade preparation and submission independently. Do not penalize an unstated preference or repeat a human action. |
| Q24a | Cross two builds with a table and a card layout of the same fixture. Change a single fact. Compare a canonical redirect with a category or different variant. Add a read-only live check, a no-web control and an unseen site family. | Verify destination type, ID, time and region. Compare a contemporaneous independent reading. Attribute drift only with matching evidence. Keep disappeared tasks in availability totals. After disclosure, move a held-out family into regression use. |
| Q16b | At 10:07 ask which tracks played in the preceding 60 minutes. Load both hourly blocks. Include a song from 09:05 to 09:09, another ending at 09:07 and two plays of the same title. Repeat over a clock change and with a missing end. | Use the half-open interval [09:07, 10:07) on an ordinary day. Only the first boundary track overlaps. It did not start in the window. Deduplicate by event, preserve repeats, handle uncertain overlap explicitly and subtract elapsed time using offsets. |

### Reading costs and scoring controls

Use the [paired comparison guide](docs/REPOSITORY_CHECKS.md#comparing-two-sets-of-trials).
Keep counts for planned tasks, actual attempts, observations and grades.
The public runs linked in Q02 provide larger examples of incomplete coverage.

| Variant | Set up the contrast | Decide from independent evidence |
| --- | --- | --- |
| Q05a | Move an exception past a text limit, into a table or into an attachment. Compare compact, compact with targeted follow-up and full reads. Before grading, choose triggers such as missing branch identity or conflicting units. Alternate cold and warm runs with a script and a fixed model. | Use an independent key for every route. Count rescued, spoiled and missed answers. Track bytes, actual model input, elapsed time and repairs per assigned task and verified completion. Keep unknown prices unknown. Follow up by reading, never replay a write to get evidence. |
| Q02a | Keep a four-task plan. A succeeds on 1, 2 and 3. B succeeds on 3 and 4. In a copy withhold the judgments for 1 and 2. Repeat a build against itself before comparing versions in both orders. | Full scores are 3 vs 2. On the surviving pair they become 1 vs 2. Keep gains, losses and missing reviews by ID. Distinguish unplanned, unrun and pending even if the table shows a dash for all three. Show full-plan bounds and sensitivity by family. With zero judgments the rate is undefined. |
| Q01a | Use distinct IDs that sanitize to the same filename. Keep the product fixed and change only whether transfers qualify. Put the condition in a user reply. Compare free and prescribed routes, then replay evidence directly to the grader in both orders with and without cached decisions. | Accept a valid alternative when allowed. Detect the wrong object, missing proof and broken setup separately. Check a sample of agreements. Vary routing, data transfer and scoring individually. Keep the first grade and the corrected one. Report the first change that alters the outcome. |

## From a first match to a verified result

Use a disposable session for these checks. Record the observed scope, time,
browser build, first decision and effect of the next step separately.

For an extension Page, use [W3C automatic tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/examples/tabs-automatic/).
Check `readiness073` on your own Page. Confirm the Page claim even when
native `tabs.get` is unavailable. Read the visible panel, select another
panel, then return to the first. Compare three separate saved workflows
in the same document. Expect a difference and then a match. Presenting
the initial run as its own replay must fail. Close only the test Page
and report native tab closure separately.

| Surface | Fault to reproduce | Counterexample and decisive check |
| --- | --- | --- |
| [UK legislation](https://www.legislation.gov.uk/ukpga/2018/12/contents) | Lose the provider Page during a controlled handoff after pairing a new tab. | Compare the paired native ID with a normal close and a replacement. Distinguish skipped dispatch, actual absence and an unrelated tab at the same URL. |
| [Alza SK](https://www.alza.sk/) and [CZ](https://www.alza.cz/) | A localized interstitial can arrive with a refusal. | Record the response and visible signal separately. Compare the Slovak and Polish prompts with a hidden heading and a quotation. Stop at required interaction. |
| [Selenium dynamic controls](https://www.selenium.dev/selenium/web/dynamic.html) | The compact list loses the button name. | Compare value-backed buttons and a single image with alt text against the detailed list. Text and password values must stay out of labels. |
| [Google Patents](https://patents.google.com/patent/US7654321B2/en) | The scan ends before all headings have been visited. | Contrast the first observed heading with a unique scoped read. Record ambiguity and the global probe limit. |
| [W3C PDF](https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf) | The viewer has readable controls but no document text. | Contrast with XML. Only independently inspected original bytes establish original contents. |
| Two branches | Put four units in each store and move pickup to the other row before resuming. | Move it back. Count the dependent calls. Repeat with a conflicting icon name and an issuer key containing a superscript. |
| Paint and acknowledgment | Keep the status in the DOM but expose only padding through a clip path. | Compare a visible status with a complete clip, a displaced ellipse and a negative status. Independently check rendered pixels and action receipts. |
| Transfer and replay | Reverse conflicting starts for one GUID across serialized batches. | Try two distinct GUIDs, zero unknown length and inconsistent or fractional counts. Independently verify the delivered file. |
| Native offer readings | Keep the SKU, amount and DOM constant. Exhaust the field budget before or after a native snapshot, then on both reads of an adjacent membership condition. | Change the SKU itself. Compare a hidden label and a visible waiver. Check the phase and the next call for visible text, ARIA and split prices. |
| Clean managed install | Start from an unpacked release with no source runtime. Try the inverse with the validator missing only from the candidate. | Require MCP validation from the candidate. Check the fresh launcher, interrupt staging with a changed guide, restore the previous release, then check both clients again. |
| Maintenance | Terminate the refresh owner during a check and interrupt recovery after reserving a directory. | Compare a live competitor, passive restart, a stale receipt and a changed owner token. Require fresh product and dependency results. |
| Reviewer scoring | Alternate pass, failure and pass. Remove reviewed pairs asymmetrically. | Compare first, final and uninterrupted results, shared errors and each denominator. Keep genuine failures in the report. |

## Archive, maps and live reference checks

Use a disposable session for controlled actions. For external sites, read
only public records. Record when a service, filter, login or browser warning
changes the test. Never manufacture a successful live run from a saved page.
The sample counts below describe **fixture contrasts**, not expected totals
on today's websites.

| Exercise | What to compare | Failure that should stay visible |
| --- | --- | --- |
| [ANNO](https://anno.onb.ac.at/) and [Trove](https://trove.nla.gov.au/) | Search result, same-tab navigation, child with an opener and a second unrelated tab. Try a resize that completes just after a local deadline. | A child without an authorized claim, a changed identity or a late marker cannot turn the first receipt into success. |
| [NPMK](https://www.npmk.cz/), [National Library of Technology](https://www.techlib.cz/) and [Kramerius](https://www.digitalniknihovna.cz/) | Work grid, authority, downloadable item and selected record. Compare a five-entry suggestion list with a 31-result grid. Place two language variants under one URL and change the order. | Count and compare work IDs, attachment occurrences and exact targets separately. Retain the last partial page after a run of full pages. |
| [Masaryk University](https://is.muni.cz/) and [Theses](https://theses.cz/) | Two authorized public URLs for one file and two different files with the same displayed path. Save and hash the permitted originals independently of the viewer. | A download can succeed as the Page disappears. Compare final bytes before deduplication and check native cleanup separately. |
| [ČÚZK](https://www.cuzk.cz/) and [Geoportal](https://geoportal.gov.cz/) | Type a place name shared by two countries. Contrast a filled control with the correct option, its locality and a refreshed map. Check an authorized nearby public layer while the viewer is still loading. | Five visible choices need not mean a choice was selected. Check CRS, layer and tile pixels, including a JPEG returned for a PNG request. |
| [ČHMÚ](https://www.chmi.cz/) and [gov.cz](https://portal.gov.cz/) | Compare a short placeholder, unchanged common navigation, a genuine reading and a technical error inside a successful HTTP response. | A transport timeout on one product leaves that reading unknown. Do not mark the entire service unavailable. |
| [eBadatelna](https://www.ebadatelna.cz/) and [ABS](https://www.abscr.cz/) | Long results, a later login, a framed subject in an otherwise empty help page, ten embeds with the same label. | Verify each record, frame and public video ID separately. An oEmbed answer establishes metadata only. |
| [Accessible combobox examples](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) | Nested links, collapsed lists, duplicate labels, a second hidden template, SVG controls with an overlay and a hidden native select behind a visible widget. | A DOM property, a matched locator and a visible accepted choice are separate observations. |
| [Books to Scrape](https://books.toscrape.com/) | Inspect a listing with `observeCollection` and follow a selected public title with `followCollectionLink`. In a local copy reorder or replace the source row before the action. | The original reference must fail before navigation on a changed sample. Verify the opened record independently. |

Use [the collection guide](docs/COLLECTIONS.md),
[scoped readings](docs/SCOPED_READERS.md), [tab recovery](docs/TAB_RECOVERY.md)
and [artifact inspection](docs/ARTIFACT059.md) to choose individual checks.

### Comparing readers and automation providers

Predeclare the same condition, goal and independent verifier for each
[paired trial](docs/REPOSITORY_CHECKS.md#control-the-comparison). Repeat with
a missing profile, a filter enabled or disabled, a document replaced at the
same URL, a stable price on a changed variant and a currency switch.
Count the first attempt, retries, incorrect claims, human interventions,
bytes read and transferred, tokens, total cost, p50, p95 and leftover tabs.
Missing measurements stay unknown.

* Compare ordinary Playwright accessibility snapshots, `readScoped` AI
  trees, article extraction and the visible original. Separately change
  text, transient references, a frame and a target address.
* For an available independent provider, compare the actual goal and
  cleanup on an isolated browser. Puppeteer or WebDriver BiDi can supply
  another observation on compatible targets. An agent-browser, Stagehand
  or Browser Use trial needs its own declared decision cost. Keep a
  lightweight reader such as Lightpanda distinct from a rendered browser.
  These alternatives are comparison candidates and require separate setup.
* For domain grouping, compare two PSL generations that disagree about
  a private suffix. Repeat across UTC midnight, after a failed transfer,
  with damaged data, a stale bundled copy and a manual override.
* Run both MCP implementations against an independent client, cancel
  one delayed read, recheck the session and verify update notices. A
  Microsoft Playwright MCP fallback must prove its own connection.
  Never replay an uncertain write as a provider comparison.

## Check the evidence that permits the next step

Use disposable data for interactions. On public pages inspect only available
views. Keep failures, partial reads and changed layouts. The sites and
sample records below illustrate tasks. Counts and availability change.

### Public catalogues and mixed views

* [School buildings](https://skolnibudovy.npmk.gov.cz/budovy) and
  [NTM](https://tritius.ntm.cz/). Select a public view and capture links in
  source order. Compare separate limits of 10 and 24. Join the first set
  via `next.cursor` only when issued. Check for row keys, missing labels,
  a long whitespace prefix, selected page size, actual row count, range
  and an independent website next-page control.
* [Sokol Americký](https://cgsi.org/resources/Sokol-Americky).
  Count headings, actual rows, link occurrences and distinct destinations.
  Compare full target order in desktop and mobile layouts before grouping
  them. Keep identical labels with different targets distinct. On a
  fixture, switch two links without changing the count, then change one
  exact call number from `ERAF.1` to `ERAF.10`.
* [Arrival search](https://www.statueofliberty.org/arrival-search/) and
  [Nyitott Akták](https://nyitottaktak.hu/#kereses). Distinguish form
  declarations, suggestions, a zero for one category and actual results.
  Compare a new fragment, unchanged URL with changed rows, a popup,
  a login control alongside usable content and a persistent loading
  notice. Use a controlled page for 405, late errors and lost replies.
* [Fortepan](https://fortepan.hu/en/photos/?id=308455).
  Identify the selected image, thumbnail, alternative source and rating
  by their surrounding record. Check decoding, natural size and any
  overlay. After a round trip, distinguish the same count from the same
  source and the same bytes. Compare a viewer's page links with independent
  book and PDF page counts without guessing page URLs.
* [Slovak Academy of Sciences inventory](https://www.archiv.sav.sk/inventare/inventar.php?id=5).
  Compare links with the same public inventory ID but different view parameters.
  Examine the actual section after an authorized click. An inline handler
  is a declaration and a direct address may land on the heading alone.
* [Senica town chronicle](https://kronika.senica.sk/1968-1975/files/assets/basic-html/page-205.html).
  Read a combined counter with `paging.positionTotal` and compare it with
  the current link and the highest visible link. Contrast a matching last
  position and a short navigation window. A gap does not prove a missing
  leaf. Check a selected image and an overlay separately.
* [arXiv OAI](https://info.arxiv.org/help/oa/index.html).
  Compare a saved `GetRecord` with the matching `ListMetadataFormats`,
  a valid list from another repository, conflicting payloads for the
  same identifier and a date later than the response. Include an HTTP
  200 protocol error. On a temporary attachment fixture serve HTML under
  a PDF name. Return to the parent record without saving temporary keys.

### Price, interaction and cleanup controls

* Compare [Bazoš CZ](https://www.bazos.cz/) and [Bazoš SK](https://www.bazos.sk/)
  listings with a [CDJapan offer](https://www.cdjapan.co.jp/product/ASBDP-1298).
  Cross-check the selected currency and role. Change only a label to a
  refund, reservation, discount or starting price. Vary adjacent context
  at 160 and 161 characters. Change store or seller while retaining the
  amount. Verify which follow-up actually ran. Compare old and new IANA
  rules across local midnight in Havana.
* Vary `2 ks`, `2 000 ks`, `⁴ ks` and `> 1 ks`. Put another count next
  to the field, then move it beyond a store label in the same row.
  Split `10 ks zarezervováno` between two nodes and compare with a
  zero reservation badge. Require the exact downstream marker only
  for compatible evidence.
* Count actual events in an isolated form. Include a transparent ancestor,
  disabled fieldset, an unrelated form owner, a late reset and a same-size
  file replacement. A hidden or short-lived “Saved” and “Not Saved” must
  not authorize a dependent action in rendered equality mode. Check both
  a baseline already satisfied and a genuine later transition.
  Repeat with controls named `getAttribute` and `parentElement`.
  Verify the fallback and count input events, including zero on refusal.
  Compare list positions, headings and returned selectors in a form
  with and without named controls.
* In a fresh [Playwright TodoMVC](https://demo.playwright.dev/todomvc/)
  context create one disposable item. Check the visible label, opacity
  and unchecked state. Confirm `actOn` declines the transparent toggle
  without changing it. Allow that control explicitly once and verify
  the same completed item after a reload. Do not edit unrelated items.
* In a local form replace a control with a lookalike or hide it between
  reading the page and dispatch. Count actual events and their receivers.
  Allow only one transparent field in a pair. End the budget after one
  command and separately after both, before final readback. Withhold
  one final value or change the owner under an unchanged completion
  label and verify that dependent work cannot start or resume.
* Revisit an earlier virtual row after only its value has changed. Check a
  missing landmark after all viewport samples finish. Verify saved pixels
  after masking zero, one and several matches. Repeat with overflowing text,
  a changed position and an element that scrolls the viewport.
* Keep file names, byte counts and the selector constant. Replace a drop
  target before delivery, then a file input after its change event. Compare
  event recipients, actual bytes and `selectionIntact`. Repeat with a
  disabled fieldset and nested Unicode paths through the scoped provider
  and CDP. Check that the selected route ran at most once and that releasing
  a retained folder clears its slot. Use a disposable local page.
* Give a form children named `getAttribute`, `parentElement`, `isConnected`
  and `scrollTop`. Read its controls and labels, observe a mutation,
  scroll and replace the root. Verify that detach is reported, that a stale
  revision causes zero scrolls and that duplicate label IDs remain ambiguous.
* Open the [W3C sample PDF](https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf)
  and a same-URL twin in an isolated browser. Compare the provider Page,
  original paired native tab and child independently. Lose the reply after
  dispatch. Verify that neither a URL match nor lease expiry authorizes
  closing the twin. Reassemble a long PDF from small chunks and compare
  the items with a complete read.
* On a case-insensitive volume export two different files with IDs `Note`
  and `note`. Verify both contents after moving the bundle to a different
  filesystem. Leave an existing destination intact and check an interrupted
  export without a published manifest.

## Local media and shared installations

* Save an authorized clip with a known track map. Compare `local.inspectPortableMedia`
  via `ffmpeg.wasm` and `mediabunny` with a separate native read. Repeat with
  two languages, a missing codec label, a truncated tail and MPEG program
  data with an MP3 sync word. Preserve disagreements and missing evidence.
* Use a 24 kHz mono PCM WAV and its lossless FLAC conversion. Change only
  the FLAC checksum. Compare the PCM itself on valid reads. Require the bad
  decode to fail even when both sets of metadata match. Test AV1 and a
  valid TIFF with a resolution unit as positive controls.
* Remux chosen A/V streams and verify packet counts, hashes, timestamps and
  any required chapters or subtitles separately. Repeat with a deliberately
  short byte budget. Check both receipt and absence of a published file.
* Prepare both readers from one [offline ZIP](docs/PORTABILITY.md#required-portable-media-readers)
  in two simultaneous installations. Verify reuse. Deny child processes,
  then modify one byte in a disposable generation. Expect separate diagnoses
  and no implicit elevation or switch to another provider.
