import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { getFullManualHref, getManualProtocolPage, parseFullManualHash, printManualPath, printManualPageCount } from '../lib/print-manual.ts';
import { protocolCategories } from '../data/protocols.ts';
import { createOfflineRoutes } from '../scripts/generate-offline-manifest.mjs';

test('every existing protocol maps to its exact official flowchart bookmark', async () => {
 const bytes=await readFile(new URL('../public'+printManualPath, import.meta.url));
 const manifest=JSON.parse(await readFile(new URL('../data/official-flowchart-manual.json', import.meta.url),'utf8'));
 assert.equal(manifest.path,printManualPath);
 assert.equal(bytes.length,manifest.bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 const task = getDocument({data: new Uint8Array(bytes)});
 try {
  const doc=await task.promise;
  assert.equal(doc.numPages,printManualPageCount);
  assert.equal(doc.numPages,356);
  const cover=await doc.getPage(1);
  const coverText=(await cover.getTextContent()).items.map(item=>item.str??"").join(" ");
  assert.match(coverText,/Claiborne County EMS.*Clinical Protocols.*Version 1\.0.*January 1, 2027/);
  assert.equal((await cover.getAnnotations()).filter(link=>link.subtype==="Link").length,0);
  const index=new Map();
  async function walk(items) {
   for(const item of items ?? []) {
    const match=item.title.match(/^([A-Z]+-\d+)/);
    if (match && item.dest) {
     const destination=typeof item.dest==='string'?await doc.getDestination(item.dest):item.dest;
     const page=typeof destination[0]==='number'?destination[0]:await doc.getPageIndex(destination[0]);
     if (page + 1 < 120 && !index.has(match[1].toLowerCase())) index.set(match[1].toLowerCase(),page+1);
    }
    await walk(item.items);
   }
  }
  await walk(await doc.getOutline());
  for(const category of protocolCategories) for(const protocol of category.protocols) {
    assert.ok(index.has(protocol.id),protocol.id);
    assert.equal(getManualProtocolPage(protocol.id),index.get(protocol.id),protocol.id);
    const page=await doc.getPage(index.get(protocol.id));
    const links=await page.getAnnotations();
    const targets=[];
    for (const link of links.filter(l=>l.subtype==='Link'&&l.dest)) {
      const dest=typeof link.dest==='string'?await doc.getDestination(link.dest):link.dest;
      if (dest?.[0]!=null) targets.push((typeof dest[0]==='number'?dest[0]:await doc.getPageIndex(dest[0]))+1);
    }
    assert.ok(targets.includes(2),protocol.id+' has contents link');
    assert.ok(targets.some(page=>page>=120),protocol.id+' has original reference link');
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
