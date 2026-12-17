import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('release shell references local assets with project-safe relative paths',async()=>{
  const [html,main,pinball,manifest,sw]=await Promise.all([
    readFile(new URL('../index.html',import.meta.url),'utf8'),
    readFile(new URL('../src/main.ts',import.meta.url),'utf8'),
    readFile(new URL('../src/pinball.ts',import.meta.url),'utf8'),
    readFile(new URL('../public/manifest.webmanifest',import.meta.url),'utf8'),
    readFile(new URL('../public/sw.js',import.meta.url),'utf8')
  ]);
  assert.match(html,/manifest\.webmanifest/);
  assert.match(html,/<html lang="ru">/);
  assert.match(main,/\.\/assets\/characters\/lera\/idle\.png/);
  assert.match(main,/\.\/assets\/characters\/nika\/idle\.png/);
  for(const asset of ['arena-bg.svg','volleyball.svg','assets/characters/lera/idle.png','assets/characters/nika/idle.png'])assert.ok(pinball.includes('./'+asset));
  for(const pose of ['run.png','receive-wide.png','jump-block.png'])assert.ok(pinball.includes("folder+'"+pose+"'"));
  assert.match(pinball,/imageSmoothingQuality='high'/);
  assert.match(pinball,/activePose/);
  const parsed=JSON.parse(manifest);
  assert.equal(parsed.display,'standalone');
  assert.equal(parsed.orientation,'portrait');
  assert.match(sw,/request\.mode==='navigate'/);
  for(const asset of ['lera/idle.png','lera/run.png','lera/receive-wide.png','lera/jump-block.png','nika/idle.png','nika/run.png','nika/receive-wide.png','nika/jump-block.png'])assert.ok(sw.includes('./assets/characters/'+asset),`offline cache missing ${asset}`);
  assert.match(main,/vp-character/);
  assert.match(main,/vp-mode/);
});
test('release shell contains keyboard, touch and accessibility settings',async()=>{
  const main=await readFile(new URL('../src/main.ts',import.meta.url),'utf8');
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  assert.match(main,/KeyP/);
  assert.match(main,/pointercancel/);
  assert.match(main,/reduced-motion/);
  assert.match(pinball,/setReducedMotion/);
});
