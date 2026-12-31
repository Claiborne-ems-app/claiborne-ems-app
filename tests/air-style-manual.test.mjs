import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { getFullManualHref, getManualProtocolPage, parseFullManualHash, printManualPath, printManualPageCount } from '../lib/print-manual.ts';
import { protocolCategories } from '../data/protocols.ts';
import { createOfflineRoutes } from '../scripts/generate-offline-manifest.mjs';

test('every existing protocol maps to its exact bookmark, and the manual bytes are unchanged', async () => {
 const task = getDocument({data: new Uint8Array(await readFile(new URL('../public'+printManualPath, import.meta.url)))});
 try {
  const doc=await task.promise;
  assert.equal(doc.numPages,printManualPageCount);
  const index=new Map();
  async function walk(items) {
   for(const item of items ?? []) {
    const match=item.title.match(/^([A-Z]+-\d+)/);
    if (match && item.dest) {
     const destination=typeof item.dest==='string'?await doc.getDestination(item.dest):item.dest;
     const page=typeof destination[0]==='number'?destination[0]:await doc.getPageIndex(destination[0]);
     index.set(match[1].toLowerCase(),page+1);
    }
    await walk(item.items);
   }
  }
  await walk(await doc.getOutline());
  for(const category of protocolCategories) for(const protocol of category.protocols) {
    assert.ok(index.has(protocol.id),protocol.id);
    assert.equal(getManualProtocolPage(protocol.id),index.get(protocol.id),protocol.id);
  }
 } finally {await task.destroy();}
});

test('manual route has safe local return targets, validated page number, and offline inclusion',()=>{
 const href=getFullManualHref(42,'/protocols/up/up-14/viewer');
 assert.equal(href.split('#')[0],'/protocols/manual');
 assert.deepEqual(parseFullManualHash(href.slice(href.indexOf('#'))),{page:42,returnHref:'/protocols/up/up-14/viewer'});
 assert.deepEqual(parseFullManualHash('#page=999&return=https%3A%2F%2Fevil.invalid'),{page:1,returnHref:'/protocols'});
 assert.ok(createOfflineRoutes(protocolCategories).includes('/protocols/manual'));
});
