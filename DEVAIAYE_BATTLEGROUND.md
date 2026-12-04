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
| [Temu search](https://www.temu.com/search_result.html?search_key=usb%20c%20hub) | Distinguish a productive search result from a sign-in route in the original tab. | Successful navigation ended at `/login.html`. The available DOM contained no requested offer. Readiness stayed provisional. |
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
- **Adjacent prices and superscripts.** Compare `USD 49` and `120 CZK` on
  separate lines with the single grouped amount `USD 49 120`. Check the
  scoped read over CLI and MCP. For a selected price node, compare
  `$96` plus explicitly marked cents `49`, the genuine whole amount
  `$9649`, and `$96` followed by an unlabelled superscript footnote
  `49`. A heuristic fragment alone cannot qualify an offer.
  [Product-offer fixtures](tests/product-offer.test.mjs)
- **One offer across successive reads.** Change a selected price field
  between native ARIA reads while keeping the URL and SKU fixed. Require
  `source-changed` with the combined fields withheld. Use an unchanged
  card as the positive control. In a saved workflow, a failed offer
  verification must leave a dependent step skipped.
  [Product-offer fixtures](tests/product-offer.test.mjs)
  [Workflow fixtures](tests/workflow-recovery0514.test.mjs)
