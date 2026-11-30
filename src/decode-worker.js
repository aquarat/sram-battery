import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmURL from 'zxing-wasm/reader/zxing_reader.wasm?url';

prepareZXingModule({ overrides: { locateFile: () => wasmURL } });

self.onmessage = async ({ data: { id, image } }) => {
  try {
    const results = await readBarcodes(image, {
      formats: ['DataMatrix', 'QRCode'],
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
      maxNumberOfSymbols: 8,
      textMode: 'Plain',
    });
    self.postMessage({
      id,
      results: results.filter(result => result.isValid).map(({ text, format }) => ({ text, format })),
    });
  } catch (error) {
    self.postMessage({ id, error: error.message || 'Barcode decoder failed.' });
  }
};
