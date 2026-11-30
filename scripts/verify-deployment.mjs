// Check that a deployed site serves exactly the files in dist/ with the expected headers.
// Usage: node scripts/verify-deployment.mjs https://example.com
// Retries for a while, because a new deployment takes a moment to reach every edge.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const base = (process.argv[2] || process.env.DEPLOYMENT_URL || '').replace(/\/$/, '');
if (!base) throw new Error('Usage: verify-deployment.mjs <site URL>');
const attempts = Number(process.env.VERIFY_ATTEMPTS || 12), delayMs = 10_000;

async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await files(path));
    else out.push(path);
  }
  return out;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const expected = [];
for (const path of await files('dist')) {
  const name = relative('dist', path).split(sep).join('/');
  if (name === '_headers') continue; // configuration, not served
  expected.push({ url: name === 'index.html' ? '/' : `/${name}`, hash: sha256(await readFile(path)) });
}

async function check() {
  const problems = [];
  for (const { url, hash } of expected) {
    const response = await fetch(base + url, { cache: 'no-store' });
    const body = Buffer.from(await response.arrayBuffer());
    if (!response.ok) problems.push(`${url}: HTTP ${response.status}`);
    else if (sha256(body) !== hash) problems.push(`${url}: content differs from this build`);
    if (url.endsWith('.wasm') && response.headers.get('content-type') !== 'application/wasm') {
      problems.push(`${url}: content-type ${response.headers.get('content-type')}`);
    }
    if (url === '/') {
      const headers = response.headers;
      if (!(headers.get('cache-control') || '').includes('no-transform')) problems.push('/: Cache-Control lacks no-transform');
      if (!headers.get('content-security-policy')) problems.push('/: no Content-Security-Policy');
      if (headers.get('x-robots-tag')) problems.push(`/: unexpected X-Robots-Tag ${headers.get('x-robots-tag')}`);
    }
  }
  return problems;
}

for (let attempt = 1; ; attempt++) {
  const problems = await check();
  if (!problems.length) {
    console.log(`${base}: all ${expected.length} files match this build; headers as expected.`);
    break;
  }
  console.log(`Attempt ${attempt}/${attempts}:\n  ${problems.join('\n  ')}`);
  if (attempt === attempts) process.exit(1);
  await new Promise(resolve => setTimeout(resolve, delayMs));
}
