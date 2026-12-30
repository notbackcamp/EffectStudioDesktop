import { minifyMods, minifyRevision, minifyBuildIds } from '../public/minify-catalog.mjs';
import fs from 'node:fs';
// Read only packaged, literal resource lists. Never execute upstream scripts.
function recipe(name) {
  const lines=fs.readFileSync(new URL('../docs/'+encodeURIComponent(name)+'.txt',import.meta.url),'utf8').split(/\r?\n/);
  const paths=new Set(lines.filter(l=>/^[\w./-]+\.(vmdl|vmat|vpcf)_c$/.test(l)&&!l.includes('temple_stairs001')));
  return k=>paths.has(k);
}
const misc=recipe('Misc Optimization'), foliage=recipe('Remove Foliage');
const quietSound = 'sounds/null.vsnd_c',
  quietLoop = 'sounds/null_lp.vsnd_c',
  blankParticle = 'particles/dev/empty_particle.vpcf_c';
const ambient = new Set([
  'bats01','bats02','bats03','bats04','birds01','birds02','birds03','default_day_lp','default_night_lp',
  'dire_ancient_lp_01','dire_pit_loop_01_l','dire_spawn_loop_01','radiant_ancient_lp_01','radiant_spawn_loop_02',
  'river_light_lp_03','river_med_lp_01','waterfall_loop_01'
].map(n => 'sounds/ambient/soundscapes/'+n+'.vsnd_c'));
const weatherThunder = /^sounds\/ambient\/soundscapes\/rain_thunder0[1-5]\.vsnd_c$/;
const match = {
  'minify-attacks':recipe('Minify Base Attacks'),
  'minify-spells':recipe('Minify Spells & Items'),
  'misc-optimization':k=>misc(k)||k.startsWith('particles/econ/items/effigies/status_fx_effigies')&&k.endsWith('.vpcf_c'),
  'remove-pings':k=>/^particles\/ui_mouseactions\/.*ping.*\.vpcf_c$|^sounds\/ui\/.*ping.*\.vsnd_c$/.test(k),
  'remove-foliage':k=>foliage(k)||/^materials\/nature\/card_grass.*\.vmat_c$/.test(k),
  'remove-river':recipe('Remove River'),
  'mute-ambient': k => ambient.has(k),
  'mute-announcer': k => /^sounds\/vo\/announcer\/[^/]+\.vsnd_c$/.test(k),
  'mute-kill-spree': k => /^sounds\/vo\/announcer_killing_spree\/[^/]+\.vsnd_c$/.test(k),
  // Only obvious emote / taunt sound filenames, not unrelated gameplay assets.
  'mute-taunts': k => /^sounds\/(?:[^/]+\/)*[^/]*\btaunt[^/]*\.vsnd_c$/.test(k) ||
    /^sounds\/(?:[^/]+\/)*[^/]*_taunt(?:_|[0-9.]|$)[^/]*\.vsnd_c$/.test(k),
  'mute-voice-lines': k => /^sounds\/(?:misc\/soundboard(?:\/|_)|(?:teamfancontent|talentcontent)\/).*\.vsnd_c$/.test(k),
  'remove-sprays': k => /^particles\/sprays\/[^/]+\.vpcf_c$/.test(k) || k==='sounds/misc/spraypaint.vsnd_c',
  'remove-weather': k => /^particles\/rain_fx\/econ_[a-z0-9_]+\.vpcf_c$/.test(k) || weatherThunder.test(k)
};
function mountedKeys(store) {
  return [...new Set((store.archives ?? []).flatMap(a => [...(a.entries?.keys() ?? [])]))].sort();
}
function blankFor(k, store) {
  if(k.endsWith('.vmdl_c') && store.has('models/development/invisiblebox.vmdl_c')) return 'models/development/invisiblebox.vmdl_c';
  if(k.endsWith('.vmat_c') && store.has('materials/models/development/invisibletexture.vmat_c')) return 'materials/models/development/invisibletexture.vmat_c';
  if (k.endsWith('.vpcf_c')) return store.has(blankParticle) ? blankParticle : null;
  if (k.endsWith('.vsnd_c') && store.has(quietSound))
    return /(?:_lp(?:_|\.|[0-9])|_loop(?:_|\.|[0-9]))/.test(k) && store.has(quietLoop) ? quietLoop : quietSound;
  return null;
}
import path from 'node:path';
const styles=JSON.parse(fs.readFileSync(new URL('./minify-css.json',import.meta.url)));
function targetEntries(store, keys, id) {
  const css=styles[minifyMods.find(m=>m.id===id)?.name];
  if(css)return Object.entries(css).filter(([target])=>store.has(target)).map(([target,cssAppend])=>({target,cssAppend}));
  if (!minifyBuildIds.has(id)) return [];
  return keys.filter(match[id]).map(target => ({ target, source: blankFor(target,store) }))
    .filter(e=>e.source && e.target!==e.source);
}
export function minifyCatalog(builder) {
  const keys=mountedKeys(builder.store);
  return { revision:minifyRevision, mods:minifyMods.map(m=>{
    const count=targetEntries(builder.store,keys,m.id).length,
      available=minifyBuildIds.has(m.id)&&count>0;
    return {...m,available,count};
  }) };
}
export function minifyChoices(builder, input=[], regular=[]) {
  if(!Array.isArray(input) || input.length>minifyBuildIds.size || input.some(id=>typeof id!=='string') || new Set(input).size!==input.length)
    throw Error('Invalid Minify tweaks selection');
  if (input.includes('remove-weather') && regular.some(c=>c.category==='weather'))
    throw Error('Remove Weather Effects conflicts with a selected weather item');
  const keys=mountedKeys(builder.store);
  return input.map(id=>{
    if(!minifyBuildIds.has(id)) throw Error('Unavailable Minify tweak: '+id);
    const entries=targetEntries(builder.store,keys,id);
    if(!entries.length) throw Error('No mounted resources for Minify tweak: '+id);
    return {category:'minify_tweak',id,name:minifyMods.find(m=>m.id===id).name,entries};
  });
}
export async function applyMinifyStyles(builder, choices, packed, dir, executable, job) {
  const selected=new Set(choices.map(c=>c.id)), combined=new Map();
  for(const mod of minifyMods) {
    if(!selected.has(mod.id)||!styles[mod.name])continue;
    for(const {target,cssAppend} of targetEntries(builder.store,[],mod.id))
      combined.set(target,(combined.get(target)??'')+'\n'+cssAppend);
  }
  if(!combined.size)return;
  const files=[...combined].map(([target,cssAppend],i)=>{
    const input=path.join(dir,'minify-'+i+'.vcss_c');
    fs.writeFileSync(input,packed.get(target)??builder.store.read(target));
    return {input,output:input+'.out.vcss_c',cssAppend};
  });
  const manifest=path.join(dir,'minify-styles.json');
  fs.writeFileSync(manifest,JSON.stringify({files,response:manifest+'.out'}));
  await builder.run(executable,['--hud-creator',manifest],{cwd:builder.root,timeout:120000});
  let index=0;
  for(const target of combined.keys())packed.set(target,fs.readFileSync(files[index++].output));
  job.tweakResources+=combined.size;
}
export function applyMinifyTweaks(builder, choices, packed, job) {
  // Revalidate paths from fixed recipe: never trust supplied target/source paths.
  const allowed=minifyChoices(builder,choices.map(c=>c.id));
  const planned=new Map(), sources=new Map();
  for(const choice of allowed) for(const {target,source,cssAppend} of choice.entries) {
    if(cssAppend)continue;
    if(!sources.has(source)) {
      const blank=builder.store.read(source);
      if(!blank?.length) throw Error('Missing local empty resource: '+source);
      sources.set(source,blank);
    }
    const original=builder.store.read(target), bytes=sources.get(source), previous=packed.get(target);
    if(!original) throw Error('Missing mounted resource: '+target);
    if(previous && !previous.equals(bytes) && !previous.equals(original))
      throw Error('Minify tweak conflicts with a selected cosmetic: '+choice.name);
    if(!original.equals(bytes)) planned.set(target,bytes);
  }
  for(const [target,bytes] of planned) packed.set(target,bytes);
  job.tweakCount=allowed.length;
  job.tweakResources=planned.size;
  if(allowed.length) (job.warnings??=[]).push('Minify: local cosmetic VPK ('+planned.size+' resources). Game compatibility was not tested; Valve may change mounted resources.');
}
