import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';

// A real AXS battery photographed on a phone (metadata stripped); see test/fixtures/README.md.
const battery = new URL('../fixtures/axs-battery-3814104729.jpg', import.meta.url);
// SRAM's regulatory photograph is not redistributed with the source; the test using it is
// skipped unless it has been added locally.
const sramPhoto = new URL('../fixtures/sram-regulatory-battery.jpg', import.meta.url);
prepareZXingModule({
  overrides: { wasmBinary: await readFile(new URL('../../node_modules/zxing-wasm/dist/writer/zxing_writer.wasm', import.meta.url)) },
});

test('real AXS battery photo decodes entirely on-device, saves and exports', async ({ page }) => {
  const errors = [], external = [];
  const origin = new URL(process.env.DEPLOYMENT_URL || 'http://127.0.0.1:4187').origin;
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (!request.url().startsWith(`${origin}/`) && !request.url().startsWith('blob:')) external.push(request.url());
  });
  await page.clock.setFixedTime(new Date('2026-11-28T12:00:00Z'));
  await page.goto('/');
  await page.locator('#photo').setInputFiles(battery.pathname);
  await expect(page.locator('#raw')).toHaveText('3814104729');
  await expect(page.locator('#format')).toHaveText('DataMatrix');
  await expect(page.locator('#date')).toHaveText('Week 14 · likely 2021');
  await page.locator('#nickname').fill('Blue dot');
  await page.locator('#condition').fill('Short runtime');
  await page.locator('#save').click();
  await page.reload();
  await expect(page.locator('#saved')).toContainText('Blue dot');
  await expect(page.locator('#saved')).toContainText('Short runtime');
  await page.getByRole('button', { name: 'View / edit' }).click();
  await expect(page.locator('#raw')).toHaveText('3814104729');
  const download = page.waitForEvent('download');
  await page.locator('#export').click();
  expect((await download).suggestedFilename()).toContain('sram-batteries-');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('SRAM regulatory photo keeps the 2016 / 2026 ambiguity', async ({ page }) => {
  test.skip(!existsSync(sramPhoto), 'SRAM photo fixture not present (see test/fixtures/README.md)');
  await page.clock.setFixedTime(new Date('2026-11-28T12:00:00Z'));
  await page.goto('/');
  await page.locator('#photo').setInputFiles(sramPhoto.pathname);
  await expect(page.locator('#raw')).toHaveText('3802602871');
  await expect(page.locator('#format')).toHaveText('DataMatrix');
  await expect(page.locator('#date')).toHaveText('Week 2 · 2016 or 2026');
});

test('QR and inverted Data Matrix fixtures both decode', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T12:00:00Z'));
  await page.goto('/');
  for (const format of ['QRCode', 'DataMatrix']) {
    const output = await writeBarcode('3849300001', { format, scale: 12, invert: true });
    expect(output.image).toBeTruthy();
    await page.locator('#photo').setInputFiles({
      name: 'battery.png', mimeType: 'image/png',
      buffer: Buffer.from(await output.image.arrayBuffer()),
    });
    await expect(page.locator('#raw')).toHaveText('3849300001');
    await expect(page.locator('#format')).toHaveText(format);
    await expect(page.locator('#date')).toHaveText('Week 49 · likely 2023');
  }
});

test('live camera frames decode and release the camera on success', async ({ page }) => {
  const dataURL = `data:image/jpeg;base64,${(await readFile(battery)).toString('base64')}`;
  await page.addInitScript(dataURL => {
    navigator.mediaDevices.getUserMedia = async () => {
      const image = new Image();
      image.src = dataURL;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const stream = canvas.captureStream(5);
      window.testTrack = stream.getVideoTracks()[0];
      const redraw = setInterval(() => {
        if (window.testTrack.readyState === 'ended') clearInterval(redraw);
        else context.drawImage(image, 0, 0);
      }, 100);
      return stream;
    };
    navigator.mediaDevices.enumerateDevices = async () => [];
  }, dataURL);
  await page.goto('/');
  await page.locator('#start').click();
  await expect(page.locator('#raw')).toHaveText('3814104729');
  expect(await page.evaluate(() => window.testTrack.readyState)).toBe('ended');
  await expect(page.locator('#stop')).toBeHidden();
  await expect(page.locator('#start')).toBeVisible();
});

test('camera denial has a useful fallback and raw input is inert', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError'); };
  });
  await page.goto('/');
  await page.locator('#start').click();
  await expect(page.locator('#status')).toContainText('permission was denied');
  await page.locator('.manual summary').click();
  const raw = '<img src=x onerror="window.bad=true">';
  await page.locator('#manual-code').fill(raw);
  await page.getByRole('button', { name: 'Read code' }).click();
  await expect(page.locator('#raw')).toHaveText(raw);
  await expect(page.locator('#date')).toHaveText('Date not recognised');
  expect(await page.evaluate(() => window.bad)).toBeUndefined();
});
