# A real AXS battery photo as the main test fixture

- Date: 2026-11-30
- Decided by: the project owner

The project author contributed a phone photo of a real AXS battery
(`test/fixtures/axs-battery-3814104729.jpg`, Data Matrix `3814104729`, week 14,
likely 2021). Before committing, all metadata was removed (including the colour
profile) and the image was rotated upright losslessly.

It replaces the generated Data Matrix in the live-camera test and takes over the
full photo, save and export test, so CI now exercises a real etched code on every
push. This supersedes the last point of `261130-153800-01-ci-deploy.md`. SRAM's
regulatory photo stays out of the repository; its test now only checks the
2016 / 2026 ambiguity and still runs only when the file is added locally.
