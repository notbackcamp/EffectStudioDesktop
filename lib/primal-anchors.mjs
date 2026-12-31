import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { references } from './vpk.mjs';
const plain = n => n.replace(/_c$/, '');
const id = n => createHash('sha256').update(n).digest('hex').slice(0,20);
const hornFolder = 'particles/econ/items/primal_beast/primal_beast_2022_prestige/';
const local = 'harlord/particles/primal_anchor/';
export async function applyPrimalAnchors(builder, choices, packed, dir, exe, snowballs, job) {
  if (!choices.some(c=>c.hero.id==='primal_beast'))return;
  const operations=[];
  const helmet='models/heroes/primal_beast/primal_beast_armor.vmdl_c';
  if(choices.some(c=>c.hero.id==='primal_beast'&&c.item.model?.endsWith('/pb_2022_armor_head.vmdl_c'))&&packed.has(helmet)){
    const roots=references(packed.get(helmet)).filter(p=>p.endsWith('.vpcf_c')&&packed.has(p)&&references(packed.get(p)).some(c=>c.startsWith(hornFolder)&&c.endsWith('_horn_trace.vpcf_c')));
    if(roots.length!==1)throw Error('Expected a single Age of Attrition horn root');
    operations.push({mode:'horn',model:helmet,roots});
  }
  if(snowballs.length)operations.push({mode:'ball',model:snowballs[0].model,roots:[...new Set(snowballs.map(s=>plain(s.particle)+'_c'))]});
  for(const {mode,model,roots} of operations){
    const tmp=fs.mkdtempSync(path.join(dir,'primal-anchor-'));
    try{
      const file=n=>path.join(tmp,n),run=async(cmd,data)=>{const manifest=file(cmd.slice(2)+'.json');fs.writeFileSync(manifest,JSON.stringify(data));await builder.run(exe,[cmd,manifest],{cwd:builder.root,timeout:180000});};
      const modelIn=file('actor.vmdl_c'),modelOut=file('anchored.vmdl_c');
      fs.writeFileSync(modelIn,packed.get(model));
      await run('--terrorblade-bindings',{files:[{input:modelIn,output:modelOut,points:[{name:mode==='horn'?'harlord_attrition_horn':'harlord_snowbeast_ball',bone:mode==='horn'?'helmet':'frostivus_leg_chain_5',position:[0,0,0]}]}]});
      const paths={}, queue=[...roots], seen=new Map(), inheritedSnapshots=new Map(), get=n=>packed.get(n)??builder.store.read(n);
      while(queue.length){const n=queue.shift();if(seen.has(n))continue;const bytes=get(n);if(!bytes)throw Error('Missing Primal effect '+n);
        const deps=references(bytes);seen.set(n,{bytes,deps});
        for(const child of deps.filter(c=>c.endsWith('.vpcf_c'))){
          if(mode==='horn'&&!child.startsWith(hornFolder)||mode==='ball'&&!child.startsWith('harlord/particles/itemscope_'))throw Error('Unexpected Primal effect child: '+child);
          if(mode==='horn')paths[plain(child)]=local+id(roots[0]+child)+'.vpcf';
          const snapshot=deps.find(p=>p.endsWith('.vsnap_c'))??inheritedSnapshots.get(n);
          if(snapshot)inheritedSnapshots.set(child,snapshot);
          queue.push(child);
        }
      }
      const particles=[],relocations=[],updates=[];
      for(const [n,{bytes,deps}] of seen){
        const base='p'+particles.length, input=file(base+'.vpcf_c'),relocated=file(base+'-scope.vpcf_c'),out=file(base+'-attached.vpcf_c');
        fs.writeFileSync(input,bytes);relocations.push({input,output:relocated,name:(paths[plain(n)]??plain(n))+'_c'});
        const snap=deps.find(n=>n.endsWith('.vsnap_c'))??inheritedSnapshots.get(n), source=snap&&file(base+'-native.vsnap_c');
        if(source)fs.writeFileSync(source,get(snap));
        const snapshotName=local+id(mode==='ball'?roots.join(';')+':surface':(snap??n)+':surface')+'.vsnap',snapshotFile=file(base+'.vsnap_c');
        particles.push({input:mode==='horn'?relocated:input,output:out,snapshotName,snapshotFile,originalSnap:source});
        updates.push([relocations.at(-1).name,out],[snapshotName+'_c',snapshotFile]);
      }
      if(mode==='horn')await run('--relocate',{paths,files:relocations});
      await run('--primal-anchors',{model:modelIn,mode,particles});
      const count=updates.filter(([n,f])=>n.endsWith('.vsnap_c')&&fs.existsSync(f)).length;
      if(!count)throw Error('No surface samplers found in '+mode);
      for(const [n,f] of updates)if(fs.existsSync(f))packed.set(n,fs.readFileSync(f));
      packed.set(model,fs.readFileSync(modelOut));
      (job.primalAnchors??=[]).push({mode,model,roots,particles:particles.length,surfaceSamplers:count});
    }finally{fs.rmSync(tmp,{recursive:true,force:true});}
  }
}
