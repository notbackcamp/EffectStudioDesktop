import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {moonfallLowGraphics,applyMoonfallLowGraphics,goldenMoonfall as gold} from '../lib/luna-moonfall-low.mjs';
test('Moonfall low graphics auto is read-only and only uses a unique local Dota config', t => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'moonfall-video-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const cfg={archives:[path.join(root,'steamapps','common','dota 2 beta','game','dota','pak01_dir.vpk')]};
  const video=path.join(root,'userdata','123','570','local','cfg','video.txt');
  fs.mkdirSync(path.dirname(video),{recursive:true});
  const write=(value)=>fs.writeFileSync(video,'"video.cfg" { "setting.r_deferred_specular" "'+value+'" }');
  assert.equal(moonfallLowGraphics(cfg,root),false);
  write('false');const before=fs.readFileSync(video);assert.equal(moonfallLowGraphics(cfg,root),true);
  assert(fs.readFileSync(video).equals(before));
  assert.equal(moonfallLowGraphics({...cfg,goldenMoonfallLowGraphics:false},root),false);
  write('true');assert.equal(moonfallLowGraphics(cfg,root),false);
  assert.equal(moonfallLowGraphics({...cfg,goldenMoonfallLowGraphics:true},root),true);
  write('0');
  const other=video.replace(path.sep+'123'+path.sep,path.sep+'456'+path.sep);
  fs.mkdirSync(path.dirname(other),{recursive:true});fs.copyFileSync(video,other);
  assert.equal(moonfallLowGraphics(cfg,root),false);
});
test('Low graphics fallback is selected only for exact Golden Moonfall skin and adds just its two textures',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'moonfall-low-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  let n=0;
  const builder={root,config:{goldenMoonfallLowGraphics:true},store:{read:p=>Buffer.from(p)},
    async run(exe,args){assert.equal(args[0],'--moonfall-low-graphics');let m=JSON.parse(fs.readFileSync(args[1],'utf8'));assert.equal(fs.readFileSync(m.material,'utf8'),gold.material);fs.writeFileSync(m.outputColor,'gold diffuse');fs.writeFileSync(m.outputMask,'no metalness');n++;}};
  const selected={hero:{id:'luna'},item:{id:gold.item,model:gold.model,nativeOverrides:{skin:1}}};
  const packed=new Map(),job={};
  await applyMoonfallLowGraphics(builder,[{...selected,item:{...selected.item,id:'game-8301',nativeOverrides:{skin:0}}}],packed,root,'unused',job);
  assert.equal(n,0);
  await applyMoonfallLowGraphics(builder,[selected],packed,root,'unused',job);
  assert.equal(n,1);assert.deepEqual([...packed.keys()],[gold.color,gold.mask]);
  assert.equal(job.goldenMoonfallLowGraphics,true);
});
