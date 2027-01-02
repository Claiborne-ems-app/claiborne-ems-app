// Reconstruct the versioned PDF from its lossless source and fail closed if its bytes changed.
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const info = JSON.parse(await readFile(path.join(root, 'data/official-flowchart-manual.json'), 'utf8'));
const data = gunzipSync(Buffer.from(await readFile(path.join(root, 'data/official-flowchart-manual.pdf.gz.b64'), 'utf8'), 'base64'));
if (data.length !== info.bytes || data.subarray(0,5).toString() !== '%PDF-' ||
    createHash('sha256').update(data).digest('hex') !== info.sha256) {
  throw new Error('Official flowchart manual failed its integrity check.');
}
const dest = path.join(root, 'public', info.path);
await mkdir(path.dirname(dest), { recursive: true });
await writeFile(dest, data);
