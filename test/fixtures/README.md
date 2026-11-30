# Barcode fixture provenance

The browser tests can use one real photograph, `sram-regulatory-battery.jpg`. It is
not included in this repository because the copyright belongs to SRAM. It is an
unmodified photograph on page 4 of SRAM's public model 25402 UN38.3 test report:
https://www.sram.com/globalassets/document-hierarchy/customer-guidelines-and-regulations/regulatory-compliance/batteries/25402/mn25402_un38.3-test-report.pdf

Its Data Matrix payload is `3802602871`.

To run the real-photo test, extract the photo from that page and save it here
under that name (it is ignored by git). One way to do it, with poppler-utils:

```sh
pdfimages -j -f 4 -l 4 mn25402_un38.3-test-report.pdf page4
mv page4-026.jpg test/fixtures/sram-regulatory-battery.jpg
```

The expected file is 973×559 pixels, SHA-256
`acf714020ba3b2cfc4aa892a7e2badd79e32204a7efbcffaff1a530e0f43aa32`. Without the file,
the real-photo test is skipped and the live-camera test uses a generated
Data Matrix with the same payload.
