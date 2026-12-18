import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';

test('release shell references local assets with project-safe relative paths',async()=>{
  const [html,main,pinball,manifest,sw,css]=await Promise.all([
    readFile(new URL('../index.html',import.meta.url),'utf8'),
    readFile(new URL('../src/main.ts',import.meta.url),'utf8'),
    readFile(new URL('../src/pinball.ts',import.meta.url),'utf8'),
    readFile(new URL('../public/manifest.webmanifest',import.meta.url),'utf8'),
    readFile(new URL('../public/sw.js',import.meta.url),'utf8'),
    readFile(new URL('../src/style.css',import.meta.url),'utf8')
  ]);
  assert.match(html,/manifest\.webmanifest/);
  assert.match(html,/<html lang="ru">/);
  assert.match(html,/preload[^>]+arena-bg\.png/);
  assert.match(html,/preload[^>]+volleyball\.png/);
  assert.match(main,/\.\/assets\/characters\/lera\/idle\.png/);
  assert.match(main,/\.\/assets\/characters\/nika\/idle\.png/);
  for(const asset of ['arena-bg.png','volleyball.png','assets/characters/lera/idle.png','assets/characters/nika/idle.png'])assert.ok(pinball.includes('./'+asset));
  for(const pose of ['run.png','receive-wide.png','jump-block.png'])assert.ok(pinball.includes("folder+'"+pose+"'"));
  assert.match(pinball,/imageSmoothingQuality='high'/);
  assert.match(pinball,/drawBumperFasteners/);
  assert.match(pinball,/drawFlipperMounts/);
  assert.match(pinball,/drawCabinetHardware/);
  assert.match(pinball,/drawArenaArchitecture/);
  assert.match(css,/canvas-frame::after/);
  assert.match(css,/aspect-ratio:420 \/ 720/);
  assert.match(css,/overflow-y:auto/);
  assert.match(css,/flex:0 0 auto/);
  assert.match(css,/Unified production finish/);
  assert.match(css,/machine-side/);
  assert.match(css,/display:none/);
  assert.match(css,/record-line/);
  assert.match(pinball,/activePose/);
  const parsed=JSON.parse(manifest);
  assert.equal(parsed.display,'standalone');
  assert.equal(parsed.orientation,'portrait');
  assert.match(sw,/const CACHE='volleyball-pinball-v44'/);
  assert.match(sw,/request\.mode==='navigate'/);
  for(const asset of ['lera/idle.png','lera/run.png','lera/receive-wide.png','lera/jump-block.png','nika/idle.png','nika/run.png','nika/receive-wide.png','nika/jump-block.png'])assert.ok(sw.includes('./assets/characters/'+asset),`offline cache missing ${asset}`);
  assert.match(main,/<canvas id="game" width="420" height="720"/);
  assert.match(main,/vp-character/);
  assert.match(main,/vp-mode/);
  assert.match(pinball,/private leraReact/);
  assert.match(pinball,/private nikaReact/);
  assert.match(pinball,/const step = 1 \/ 240/);
  assert.match(pinball,/Polished upper bevel, dark lower chamfer and a narrow team-colour light pipe/);
  assert.match(pinball,/Machined pivot collar and a small specular center cap/);
  assert.match(pinball,/Concentric machined bezel: polished outer lip/);
  assert.match(pinball,/Tournament net posts and tension cables/);
  assert.match(pinball,/fine woven mesh keep the net legible at mobile scale/);
  assert.match(pinball,/post\(61\);post\(359\)/);
  assert.match(pinball,/Six recessed torx-like fasteners/);
  assert.match(pinball,/layered chrome pedestal makes the stand-up target read as mounted hardware/);
  assert.match(pinball,/side==='left'\?'#ff55bb':'#43dcff'/);
  assert.match(pinball,/clampVectorMagnitude\(this\.velocity\.x,this\.velocity\.y,860\)/);
  assert.match(pinball,/LERA  \/  ATTACK/);
  assert.match(pinball,/NIKA  \/  LIBERO/);
  assert.match(pinball,/drawCharacter\('lera',141,119,166\)/);
  assert.match(pinball,/drawCharacter\('nika',138,440,166\)/);
  assert.match(pinball,/Recessed athlete bay: architectural frame/);
  assert.match(pinball,/Contact shadow anchors the transparent athlete art/);
  for(const role of ['ATTACK','BLOCK','RECEIVE','DEFENCE']) assert.ok(pinball.includes(role+'\''));
  assert.match(pinball,/drawRolePlate\(8,350,'ATTACK'/);
  assert.match(pinball,/drawRolePlate\(350,350,'RECEIVE'/);
  assert.ok(pinball.indexOf('this.drawPlayfieldFinish();') < pinball.indexOf("drawCharacter('lera',141,119,166)"));
  assert.ok(pinball.indexOf("drawCharacter('nika',138,440,166)") < pinball.indexOf('const netAsset=this.pinballAssets.net'));
  assert.match(pinball,/b\.y < 300/);
  assert.match(pinball,/b\.y >= 300/);
});
test('release shell contains keyboard, touch and accessibility settings',async()=>{
  const main=await readFile(new URL('../src/main.ts',import.meta.url),'utf8');
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  assert.match(main,/KeyP/);
  assert.match(main,/pointercancel/);
  assert.match(main,/screenTouches\.clear\(\)/);
  assert.match(main,/isCabinetInteraction/);
  assert.match(main,/Backgrounding pauses the match/);
  assert.match(main,/game\.cancelInputs\(\)/);
  assert.match(main,/pointercancel',\(\)=>game\.cancelPlunger\(\)/);
  assert.match(pinball,/cancelInputs\(\)/);
  assert.match(pinball,/cancelPlunger\(\)/);
  assert.doesNotMatch(main,/document\.addEventListener\('contextmenu', event => event\.preventDefault\(\)\)/);
  assert.match(main,/lastCabinetTouchEnd/);
  assert.match(main,/if\(!isCabinetInteraction\(event\.target\)\)return/);
  assert.match(main,/event\.touches\.length > 1 && isCabinetInteraction\(event\.target\)/);
  assert.match(main,/reduced-motion/);
  const sw=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  assert.match(sw,/volleyball-pinball-v44/);
  for(const asset of ['arena-bg.png','assets/characters/lera/idle.png','assets/characters/nika/idle.png','assets/pinball/flipper.png','assets/pinball/plunger-hd.png']) assert.ok(sw.includes(asset),asset+' missing from offline precache');
  assert.match(pinball,/setReducedMotion/);
});


test('production assets contain no SVG files or runtime SVG references',async()=>{
  const walk=async dir=>{
    const entries=await readdir(dir,{withFileTypes:true});
    const nested=await Promise.all(entries.map(entry=>{
      const path=new URL(entry.name+'/',dir);
      return entry.isDirectory()?walk(path):Promise.resolve([entry.name]);
    }));
    return nested.flat();
  };
  const publicFiles=await walk(new URL('../public/',import.meta.url));
  assert.equal(publicFiles.some(name=>name.toLowerCase().endsWith('.svg')),false,'SVG asset remains in public/');
  for(const path of ['../index.html','../src/main.ts','../src/pinball.ts','../src/style.css','../public/manifest.webmanifest','../public/sw.js']){
    const source=await readFile(new URL(path,import.meta.url),'utf8');
    assert.doesNotMatch(source,/\.svg\b|<svg\b|image\/svg\+xml/i, path+' still contains an SVG runtime reference');
  }
});


test('cabinet finish includes layered sidewalls, inset panels and reinforced corner caps',async()=>{
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  assert.match(pinball,/Layered cabinet sidewalls/);
  assert.match(pinball,/Repeated inset panels/);
  assert.match(pinball,/Reinforced corner caps/);
  assert.match(pinball,/rgba\(151,207,229,\.24\)/);
});


test('coordinated production batch keeps the playfield portrait and persists career mode',async()=>{
  const [main,css,readme,pinball]=await Promise.all([
    readFile(new URL('../src/main.ts',import.meta.url),'utf8'),
    readFile(new URL('../src/style.css',import.meta.url),'utf8'),
    readFile(new URL('../README.md',import.meta.url),'utf8'),
    readFile(new URL('../src/pinball.ts',import.meta.url),'utf8')
  ]);
  assert.match(main,/selectedMode=enabled\?'career':'arcade'/);
  assert.match(main,/writeStored\('vp-mode',selectedMode\)/);
  assert.match(css,/aspect-ratio:420 \/ 720/);
  assert.match(css,/env\(safe-area-inset-bottom\)/);
  assert.equal((css.match(/Unified production finish/g)||[]).length,1);
  assert.doesNotMatch(css,/v33: preserve|v34 — mobile cabinet composition|Premium cabinet pass/);
  assert.match(pinball,/const step = 1 \/ 240/);
  assert.match(readme,/Fixed-step 240 Hz physics simulation/);
  assert.match(readme,/not the finished premium art release/);
});

test('service worker cache version advances with the coordinated release batch',async()=>{
  const sw=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  assert.match(sw,/volleyball-pinball-v44/);
});


test('developer debug overlay exposes live collision geometry and ball velocity',async()=>{
  const [pinball,main]=await Promise.all([
    readFile(new URL('../src/pinball.ts',import.meta.url),'utf8'),
    readFile(new URL('../src/main.ts',import.meta.url),'utf8')
  ]);
  assert.match(pinball,/toggleDebugOverlay\(\)/);
  assert.match(pinball,/drawDebugOverlay\(\)/);
  assert.match(pinball,/Collision geometry is drawn from the same coordinates used by update/);
  assert.match(pinball,/VEL '\+this\.velocity\.x\.toFixed/);
  assert.match(main,/e\.code==='F3'/);
});


test('stand-up targets remain solid during score cooldown',async()=>{
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  const start=pinball.indexOf('// Stand-up target bank: target faces remain solid even during score lockout.');
  const end=pinball.indexOf('// Flipper collision uses segment distance',start);
  assert.ok(start>=0&&end>start,'target-bank collision block exists');
  const block=pinball.slice(start,end);
  assert.ok(block.indexOf('if(Math.abs(dx)<17 && Math.abs(dy)<12)') < block.indexOf('if(target.cooldown>0)continue;'));
  assert.match(block,/if\(this\.velocity\.y\*normal<0\)/);
  assert.match(block,/if\(this\.velocity\.x\*normal<0\)/);
});


test('slingshots remain solid during award cooldown and do not add arbitrary speed boosts',async()=>{
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  const start=pinball.indexOf('private collideSling(');
  const end=pinball.indexOf('private collideFlipper(',start);
  const block=pinball.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.ok(block.indexOf('if(dist>=radius||dist===0)return;') < block.indexOf('if(cooldown>0)return;'));
  assert.match(block,/const kick=-\(1\+1\.12\)\*approach/);
  assert.doesNotMatch(block,/this\.velocity\.x\*=1\.04/);
});

test('flippers keep physical collision during hit-score cooldown',async()=>{
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  const start=pinball.indexOf('private collideFlipper(');
  const end=pinball.indexOf('private hitBumper(',start);
  const block=pinball.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.ok(block.indexOf('if(distance>=contactRadius || distance===0) return;') < block.indexOf('if(normalSpeed>=0) return;'));
  assert.ok(block.indexOf('if(normalSpeed>=0) return;') < block.indexOf('if(cooldown>0)return;'));
  assert.match(block,/Hit cooldown throttles awards only/);
  assert.match(block,/const surfaceVx=-angularVelocity\*ry/);
  assert.match(block,/const surfaceVy= angularVelocity\*rx/);
});


test('backglass uses independent score windows and live rally and ball indicators',async()=>{
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  assert.match(pinball,/Three-piece backglass: player identity wings, segmented score window and live match telemetry/);
  assert.match(pinball,/const scoreText=String\(this\.score\)\.padStart\(6,'0'\)/);
  assert.match(pinball,/RALLY  x'\+this\.rally\.toFixed\(1\)/);
  assert.match(pinball,/Ball lamps show remaining stock independently/);
  assert.match(pinball,/Illuminated switch inserts: each bank target has its own physical lamp/);
});


test('premium court surface is a separate live Canvas layer beneath gameplay hardware',async()=>{
  const pinball=await readFile(new URL('../src/pinball.ts',import.meta.url),'utf8');
  const render=pinball.indexOf('this.drawCourtSurface();');
  const finish=pinball.indexOf('this.drawPlayfieldFinish();',render);
  const method=pinball.indexOf('private drawCourtSurface()');
  assert.ok(render>=0&&finish>render&&method>finish);
  const layer=pinball.slice(method,pinball.indexOf('private drawPlayfieldFinish()',method));
  assert.match(layer,/grain gives the cabinet a crafted material/);
  assert.match(layer,/corner fasteners/);
  assert.match(layer,/Inlaid court boundary/);
  assert.match(pinball,/drawFlipper\(96,620/);
  assert.match(pinball,/this\.drawBall\(this\.ball\.x,this\.ball\.y\)/);
  assert.doesNotMatch(pinball,/\.svg(?:['"?])/i);
});


test('active match fits the viewport without page scrolling',async()=>{
  const css=await readFile(new URL('../src/style.css',import.meta.url),'utf8');
  assert.match(css,/body\.match-mode\{height:100dvh;min-height:0;overflow:hidden;overflow:clip/);
  assert.match(css,/body\.match-mode \.shell\{height:100dvh;min-height:0/);
  assert.match(css,/width:min\(100%,calc\(58\.333dvh - 185px\)\)/);
  assert.match(css,/\.canvas-frame\{flex:0 0 auto;width:100%;height:auto;min-height:0;aspect-ratio:420 \/ 720\}/);
  assert.match(css,/@media\(max-height:700px\)/);
  assert.doesNotMatch(css,/\/\* Match mode keeps the complete 420:720 playfield intact and scrolls the page\. \*\//);
});
