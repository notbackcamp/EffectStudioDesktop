import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyPrimalAnchors } from '../lib/primal-anchors.mjs';
// Minimal real RERL directory: exercise the same graph reader as a mounted VPK.
function resource(...deps) {
  const names=deps.map(n=>Buffer.from(n.replace(/_c$/,'')+'\0'));
  const size=36+names.length*16+names.reduce((a,v)=>a+v.length,0), b=Buffer.alloc(size);
  b.writeUInt32LE(size); b.writeUInt32LE(8,8); b.writeUInt32LE(1,12); b.write('RERL',16);
  b.writeUInt32LE(8,20);b.writeUInt32LE(size-28,24);b.writeUInt32LE(8,28);b.writeUInt32LE(names.length,32);
  let at=36+names.length*16;
  names.forEach((v,i)=>{const pos=44+16*i;b.writeBigInt64LE(BigInt(at-pos),pos);v.copy(b,at);at+=v.length;});
  return b;
}
const folder='particles/econ/items/primal_beast/primal_beast_2022_prestige/';
const root='harlord/particles/wearables/horn.vpcf_c',model='models/heroes/primal_beast/primal_beast_armor.vmdl_c',
  trace=folder+'example_horn_trace.vpcf_c',energy=folder+'inherited.vpcf_c',snap='particles/real-snapshot.vsnap_c';
test('Attrition clones its nested emitter and inherits the parent snapshot without modifying stock particles',async()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'primal-anchor-test-'));
  try {
    const body="models/heroes/primal_beast/primal_beast_base.vmdl_c";
    const packed=new Map([[body,resource()],[model,resource(root)],[root,resource(trace)],[trace,resource(energy,snap)],[energy,resource()],[snap,Buffer.from('native points')]]);
    const before=[...packed].map(([n,v])=>[n,Buffer.from(v)]);
    const builder={run:async(_,args)=>{
      const q=JSON.parse(fs.readFileSync(args[1]));
      if(args[0]==='--terrorblade-bindings')assert.fail('Do not move launch out of the visible economy slot');
      else if(args[0]==='--relocate'){assert.equal(Object.keys(q.paths).length,2);for(const f of q.files)fs.copyFileSync(f.input,f.output);}
      else{assert.equal(args[0],'--primal-anchors');assert.equal(q.mode,'horn');assert.equal(q.particles.length,3);
        assert.equal(q.particles[2].snapshotName,q.particles[1].snapshotName);
        assert.equal(fs.readFileSync(q.particles[2].originalSnap,'utf8'),'native points');
        for(const f of q.particles){fs.copyFileSync(f.input,f.output);if(f.originalSnap)fs.writeFileSync(f.snapshotFile,'local points');} assert.equal(q.slotOutput,undefined);}
    }};
    const job={};await applyPrimalAnchors(builder,[{hero:{id:'primal_beast'},item:{model:'models/test/pb_2022_armor_head.vmdl_c'}}],packed,folder,'patcher',[],job);
    for(const [n,v] of before.filter(([n])=>[model,body,trace,energy,snap].includes(n)))assert.deepEqual(packed.get(n),v);
    assert.equal(job.primalAnchors[0].surfaceSamplers,2);assert.deepEqual(fs.readdirSync(folder),[]);
  }finally{fs.rmSync(folder,{recursive:true,force:true});}
});
test('Other Primal Beast helmets and other heroes are untouched',async()=>{
  for(const hero of ['primal_beast','antimage']){const job={};await applyPrimalAnchors({},[{hero:{id:hero},item:{model:'other.vmdl_c'}}],new Map(),'/unused','unused',[],job);assert.deepEqual(job,{});}
});
