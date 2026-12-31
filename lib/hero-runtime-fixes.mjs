import { verifyBladeTracks } from './spectre-blade-alignment.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {references} from './vpk.mjs';

export async function fixHeroBindings(builder,packed,dir,exe,job,blade,snowballs=[]) {
  const run=args=>builder.run(exe,args,{cwd:builder.root,timeout:180000});
  const tmp=fs.mkdtempSync(path.join(dir,'bindings-'));
  const file=n=>path.join(tmp,n);
  try {
    // Start winter particles on the final, unmerged leg, once its chain
    // hitboxes and the other wearable particle bindings have been written.
    if (snowballs.length) {
      const leg = snowballs[0].model;
      if (!packed.has(leg) || snowballs.some(s => s.model !== leg))
        throw Error('Missing or conflicting Snowbeast leg target');
      const source = file('leg.vmdl_c'), result = file('ball.vmdl_c');
      const roots = [...new Set(snowballs.map(({particle}) => particle.replace(/_c$/, '')))];
      for (const name of roots)
        if (!packed.has(name + '_c')) throw Error('Missing Snowbeast particle ' + name);
      fs.writeFileSync(source,packed.get(leg));
      await run(['--input',source,'--output',result,'--no-backup',...roots.flatMap(n=>['--particle',n])]);
      packed.set(leg,fs.readFileSync(result));
      job.snowbeastBall = { model:leg, particles:roots };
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
    job.bladeEmitters={...info,weaponTracks:verifyBladeTracks(packed)};
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
