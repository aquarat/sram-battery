# Barcode fixture provenance

## `axs-battery-3814104729.jpg` (included)

A phone photo of a real SRAM AXS battery, taken and contributed by the project
author for testing. Its laser-etched, light-on-dark Data Matrix encodes
`3814104729` (week 14, likely 2021), matching the printed serial. All metadata
was removed and the image was rotated upright losslessly
(`jpegtran -copy none -rotate 90 -trim`). It is used by the photo-decoding,
save/export and live-camera browser tests.

## `sram-regulatory-battery.jpg` (not included)

One more test uses a battery photograph from SRAM's public model 25402 UN38.3
test report. It is not included in this repository because the copyright belongs
to SRAM. It is an unmodified photograph on page 4 of:
https://www.sram.com/globalassets/document-hierarchy/customer-guidelines-and-regulations/regulatory-compliance/batteries/25402/mn25402_un38.3-test-report.pdf

Its Data Matrix payload is `3802602871` (week 2, 2016 or 2026). To run that
test, extract the photo and save it here under that name (it is ignored by git).
With poppler-utils:

```sh
pdfimages -j -f 4 -l 4 mn25402_un38.3-test-report.pdf page4
mv page4-026.jpg test/fixtures/sram-regulatory-battery.jpg
```

The expected file is 973×559 pixels, SHA-256
`acf714020ba3b2cfc4aa892a7e2badd79e32204a7efbcffaff1a530e0f43aa32`. Without the
file, that one test is skipped.
