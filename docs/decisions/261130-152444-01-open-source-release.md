# Open-source release under MIT

- Date: 2026-11-30
- Decided by: the project owner

The source is published at https://github.com/aquarat/sram-battery under the MIT
licence, and the public site is allowed into search engines (the
`X-Robots-Tag: noindex` header was removed from `public/_headers`).

MIT was chosen as the simplest permissive licence for a small public-good tool;
the bundled zxing-wasm/ZXing-C++ decoder (MIT and Apache-2.0) is compatible and
keeps its own notices in `public/third-party.txt`.

Before publishing:

- SRAM's battery photograph (the real-photo test fixture) is not redistributed.
  It is git-ignored; the test that needs it is skipped when it is absent, and the
  live-camera test falls back to a generated Data Matrix with the same payload.
- Example serials in docs and tests are synthetic (`3849300001`) rather than taken
  from a real battery.
