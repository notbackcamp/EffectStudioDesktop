import { alignBladeTracks } from './spectre-blade-alignment.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {references} from './vpk.mjs';

export async function fixHeroBindings(builder,packed,dir,exe,job,blade) {
  const run=args=>builder.run(exe,args,{cwd:builder.root,timeout:180000});
  const tmp=fs.mkdtempSync(path.join(dir,'bindings-'));
  const file=n=>path.join(tmp,n);
  try {
    if(job.darkSeerKeeperFollow){
      const lights=[...packed.keys()].filter(n=>n.includes('/ds_manipulator_of_warsituation_back/')&&n.endsWith('.vsnap_c'));
      if(lights.length!==6)throw Error('Keeper light snapshots: expected 6, found '+lights.length);
      const particles=[...packed.keys()].filter(n=>n.includes('/dark_seer_warsituation_back/dark_seer_warsituation_back_ambient')&&n.endsWith('.vpcf_c'));
      job.darkSeerKeeperFollow.systems=particles.length;
      for(const n of [...lights,...particles]){
        const ext=path.extname(n),src=file('light'+ext),dst=file('light-out'+ext);
        fs.writeFileSync(src,packed.get(n));
        await run(['--keeper-light',src,dst]);
        packed.set(n,fs.readFileSync(dst));
      }
      job.darkSeerKeeperFollow.lights=lights.length;
    }
    if(!blade)return;
    const target='models/heroes/spectre/spectre_weapon.vmdl_c';
    const emitters=[...packed.keys()].filter(n=>n.startsWith('harlord/particles/spectre/runtime/')&&/_(ambient_weapon_flames|weapon_ambient_particulate)\.vpcf_c$/.test(n));
    if(emitters.length!==2)throw Error('Missing Spectre blade emitters');
    const particles=emitters.map((n,i)=>{
      const input=file(i+'.vpcf_c'),output=file(i+'-out.vpcf_c');
      fs.writeFileSync(input,packed.get(n));
      return {input,output};
    });
    const trace=references(packed.get(emitters[0])).find(n=>n.endsWith('flames_trace_fx.vsnap_c'));
    const input=file('weapon.vmdl_c'),output=file('surface.vmdl_c'),bladeSnapshot=file('blade.vsnap_c'),
      report=file('report.json'),manifest=file('request.json'),final=file('lit.vmdl_c');
    fs.writeFileSync(bladeSnapshot,packed.get(trace)??builder.store.read(trace));
    fs.writeFileSync(input,packed.get(target));
    fs.writeFileSync(manifest,JSON.stringify({input,output,bladeSnapshot,particles,report,hitboxSet:'harlord_fx_000000000000000000000189'}));
    await run(['--item-hitbox-scope',manifest]);
    const info=JSON.parse(fs.readFileSync(report));
    if(!info.applied||info.initializers<2||!info.bones.includes('ring0_0'))throw Error('Missing Spectre blade geometry');
    await run(['--input',output,'--output',final,'--no-backup',...emitters.flatMap(n=>['--particle',n.replace(/_c$/,'')])]);
    packed.set(target,fs.readFileSync(final));
    emitters.forEach((n,i)=>packed.set(n,fs.readFileSync(particles[i].output)));
    job.bladeEmitters={...info,alignedTracks:alignBladeTracks(packed)};
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
