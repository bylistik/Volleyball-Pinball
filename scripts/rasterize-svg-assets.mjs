import { readdir, readFile, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root=process.cwd();
const publicRoot=path.join(root,'public');
const svgFiles=[];
async function collect(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const full=path.join(dir,entry.name);
    if(entry.isDirectory()) await collect(full);
    else if(entry.isFile() && entry.name.toLowerCase().endsWith('.svg')) svgFiles.push(full);
  }
}
await collect(publicRoot);
for(const file of svgFiles){
  const source=await readFile(file);
  const target=file.slice(0,-4)+'.png';
  await sharp(source,{density:384,limitInputPixels:100_000_000})
    .png({compressionLevel:9,adaptiveFiltering:true})
    .toFile(target);
  await unlink(file);
  console.log('Rasterized',path.relative(root,file),'->',path.relative(root,target));
}
const runtimeFiles=['index.html','src/main.ts','src/pinball.ts','src/style.css','public/manifest.webmanifest','public/sw.js','tests/release-smoke.test.mjs','README.md','docs/PRODUCTION_ROADMAP.md','docs/RELEASE_AUDIT.md'];
for(const relative of runtimeFiles){
  const file=path.join(root,relative);
  let source;
  try{source=await readFile(file,'utf8')}catch{continue}
  const updated=source.replace(/\.svg\b/g,'.png').replace(/image\/svg\+xml/g,'image/png');
  if(updated!==source) await writeFile(file,updated);
}
const sw=path.join(publicRoot,'sw.js');
let swText=await readFile(sw,'utf8');
swText=swText.replace(/volleyball-pinball-v\\d+/,'volleyball-pinball-v29');
await writeFile(sw,swText);
console.log('Converted',svgFiles.length,'SVG assets to PNG and removed all SVG sources.');
