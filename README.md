# SRAM battery reader

Scan the code on your SRAM AXS batteries to get the date of manufacture and other
data so you can use them confidently.

**Use it: https://sram-battery.aquarat.co.uk**

A small, browser-only scanner for SRAM eTap/AXS batteries. Point your phone's
camera at the little square code on the battery label (or choose a photo) and it
reads the serial number and works out the manufacturing week and year. Everything
runs on your device: there is no backend, no upload and no analytics.

## Features

- Live rear-camera scanning with camera selection, optional hardware zoom/light.
- Photo-library decoding, including large-photo tiled retry.
- Data Matrix and QR; light-on-dark labels supported.
- Full decoded text plus SRAM serial fields and inferred manufacturing week/year.
- Manual serial entry, clipboard copy, browser-local battery names/notes, JSON export.
- No backend, database, photo upload, external font, analytics or runtime CDN.
- Decoder: pinned `zxing-wasm` (ZXing-C++), self-hosted WebAssembly in a Web Worker.
- Camera stops on detection, explicit stop, navigation or hiding the page.

## What the date means

SRAM's official guide documents **VVWWYZZZZZ** for AXS batteries:

| Positions | Meaning |
|---|---|
| 1–2 | Vendor code (vendor identity unknown) |
| 3–4 | Week |
| 5 | Last digit of year |
| 6–10 | Sequential number |

Only a complete 10-digit numeric serial with week 01–53 is interpreted.
Surrounding whitespace is ignored for parsing, but the raw input is preserved.
Unknown payloads/URLs are displayed as text without extracting speculative dates.

**No exact day or decade is encoded.** Candidate years run from 2015 (commercial
eTap introduction) to the device's current year. A single candidate is explicitly
labelled “likely”; multiple candidates are displayed together. No assumption
about ISO versus another week-numbering convention is made.

Example `3814104729` → `38 · 14 · 1 · 04729` → week 14, likely 2021
when read in 2026 (2011 predates eTap and 2031 is in the future). This is a real
AXS battery; its photo is a test fixture
([test/fixtures/axs-battery-3814104729.jpg](test/fixtures/axs-battery-3814104729.jpg)).

Example `3802602871` → week 2, 2016 **or** 2026 when read in 2026.
This is the real Data Matrix on a battery photographed in an SRAM regulatory
report (see Sources).

### Sources

- [SRAM Component Serial Number Locator](https://www.sram.com/globalassets/document-hierarchy/service-manuals/component-serial-number-locator.pdf):
  page 31 illustrates the battery format, page 5 defines the field names.
- [SRAM model 25402 UN38.3 test report](https://www.sram.com/globalassets/document-hierarchy/customer-guidelines-and-regulations/regulatory-compliance/batteries/25402/mn25402_un38.3-test-report.pdf):
  page 4 contains a real battery photograph with printed and encoded `3802602871`.
- [SRAM history](https://www.sram.com/en/company/about/history):
  eTap announced August 2015. This supplies the commercial-era inference,
  not a guarantee about pre-production units.

The matching serial format is not an authenticity check. Age does not measure
capacity or health. Reported year ambiguity is intentional. This is an
independent tool, not affiliated with or endorsed by SRAM.

## Development and checks

Node 22.12+.

```sh
npm ci
npm run dev            # local dev server
npm test               # parser unit tests
npm run test:browser   # production build + Playwright (Chromium, phone viewport)
```

`npm run test:browser` builds and serves production assets with the same CSP and
other response headers as deployment. Install the browser once with
`npx playwright install chromium`.

The parser tests cover a real battery's serial, a typical and a 2018 serial,
decade ambiguity and rollover, unknown text, invalid weeks and raw-input
preservation. The browser tests decode a phone photo of a real AXS battery (as a
chosen photo and as live-camera frames, checking the camera is released), and
cover synthetic QR/Data Matrix images, camera denial with manual fallback, inert
raw input, persistence/export, mobile overflow, the CSP, and that no third-party
requests are made. One more test decodes SRAM's own battery photograph; that
image is not redistributed here, so the test is skipped unless you add it
(see [test/fixtures/README.md](test/fixtures/README.md)).

Chromium's mobile emulation is not iOS WebKit. The app uses iOS-compatible
`getUserMedia`, user-triggered video playback with `playsinline`/`muted`, a
regular canvas, and a WASM decoder rather than relying on `BarcodeDetector`.
Some iPhone camera tracks do not expose zoom/torch; those controls stay hidden.

## Deployment

The site is a static-assets-only [Cloudflare Worker](https://developers.cloudflare.com/workers/static-assets/):
`npm run build` produces `dist/`, which is served as-is, with response headers
from `public/_headers`. `wrangler.jsonc` attaches the custom domain for the
public instance; to run your own copy, change `name` and `routes` and run
`npm run deploy` with your own Cloudflare credentials.

The public instance deploys from Forgejo Actions
(`.forgejo/workflows/deploy.yml`): every push runs the parser and browser tests,
and a push to `main` then deploys and checks the live site
(`npm run verify:deployment -- <url>` compares every served file with the build
and checks the headers, then the browser tests run against the live URL). The
workflow needs a repository secret `CLOUDFLARE_API_TOKEN` and a variable
`CLOUDFLARE_ACCOUNT_ID`. Any static host works too,
as long as it serves the headers in `public/_headers` and `.wasm` files as
`application/wasm`.

Keep `Cache-Control: no-transform` in `public/_headers`: it stops Cloudflare from
injecting its Web Analytics script into the page.

## Data

Saved batteries use the localStorage key `sram-batteries-v1`, scoped to the
browser and origin. Clearing site data removes them. JSON exports are local
downloads; there is no sync or import feature.

## Contributing

Bug reports, results from real batteries (especially ones whose dates the tool
gets wrong or can't read) and pull requests are welcome, AI-assisted work
included. Please review and test what you submit, say what you tested on
(phone, browser), and name the AI tool if you used one.

## Licence

MIT, see [LICENSE](LICENSE). Third-party licence notices for the bundled decoder
are in `public/third-party.txt` and are distributed with the app.
