import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { testerHostPlan } from '../lib/tester/build.mjs';
import { prepareWearableParticles } from '../lib/wearable-particles.mjs';
import { slotOwner } from '../lib/wearable-owner.mjs';
import { addTerrorbladeSetOptions, mergeArcanaFiles, prepareTerrorbladeArcana } from '../lib/terrorblade-arcana.mjs';
import { cosmeticProblem } from '../lib/cosmetic-support.mjs';
import { AssetStore, packVpk } from '../lib/vpk.mjs';

const cases = [
  ['antimage','shoulder','Guilt of the Survivor','god_eater_shoulder','survivor-shoulders'],
  ['luna','offhand_weapon','Inscribed Golden Moonfall','shield','golden-moonfall'],
  ['magnataur','weapon','Mallet of the Spiral Bore','mallet','spiral-bore'],
  ['primal_beast','head','Age of Attrition','pb_2022_armor_head','attrition-horn'],
  ['primal_beast','legs','Snowbeast','frostivus_pb_legs','snowbeast-chain']
];
for (const [id,slot,name,stem,profile] of cases) {
  const target='models/heroes/'+id+'/'+(slot==='head'?'arms':slot)+'.vmdl_c';
  const hero={id,model:'models/heroes/'+id+'/body.vmdl_c',defaultSlotModels:{[slot]:target}};
  const item={slot,name,model:'models/items/'+id+'/'+stem+'.vmdl_c'};
  test(name+' stays on the original slot without a second host',()=>{
    const files=new Map([[target,Buffer.from('rig and materials')]]);
    const {groups,coverage}=testerHostPlan([{hero,item}],files);
    assert.equal(groups.size,0);
    assert.equal(coverage[0].owner,profile);
    assert.equal(coverage[0].target,target);
    assert.equal(slotOwner({...hero,id:'axe'},item),null);
    assert.equal(slotOwner(hero,{...item,model:'models/items/other.vmdl_c',name:'Other'}),null);
  });
  if(!['attrition-horn','spiral-bore'].includes(profile)) continue;
  test(name+' rebinds the private emitter after resolving Valve offsets',async()=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'local-owner-'));
    const particle='particles/example.vpcf_c';
    try {
      const builder={root:dir,store:{read:n=>n===particle?Buffer.from('original'):null},run:async(_,args)=>{
        if(args[0]==='--capabilities') return '{"wearableBindingsV1":true}';
        const q=JSON.parse(fs.readFileSync(args[1]));
        if(args[0]==='--global-cosmetics'){
          assert.equal(q.particles[0].respectEntity,true);
          fs.writeFileSync(q.particles[0].output,'bound');
        } else {
          assert.equal(args[0],'--terrorblade-bindings');
          assert.equal(q.files[0].selfBindings,true);
          assert.equal(fs.readFileSync(q.files[0].input,'utf8'),'bound');
          fs.writeFileSync(q.files[0].output,'local');
        }
      }};
      const {choices,files}=await prepareWearableParticles(builder,[{hero,item:{...item,nativeOverrides:{particles:[particle],entries:[]}}}],dir,'patcher');
      assert.equal(files.get(choices[0].item.nativeOverrides.particles[0]).toString(),'local');
      assert.ok(!files.has(particle));
    } finally {fs.rmSync(dir,{force:true,recursive:true});}
  });
}

test('TB horns are selectable without the Arcana, never injected by an old template',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tb-gear-'));
  const head='models/heroes/terrorblade/horns.vmdl_c',horns=head.replace('.vmdl','_arcana.vmdl');
  const eyes='particles/units/heroes/hero_terrorblade/terrorblade_ambient_eyes.vpcf_c';
  const material='materials/models/heroes/terrorblade/head_arcana_color.vtex_c';
  const hero={id:'terrorblade',defaultSlotModels:{head},items:[]};
  const res=Buffer.alloc(20);
  res.writeUInt32LE(20);
  try {
    const dir=path.join(root,'data','arcana-templates');
    fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'terrorblade-arcana-base.vpk'),packVpk(new Map([[head,res],[eyes,res],[material,res]])));
    const game=path.join(root,'game.vpk');
    fs.writeFileSync(game,packVpk(new Map([[horns,res],[eyes,res],[material,res]])));
    const store=new AssetStore([game]);
    addTerrorbladeSetOptions({heroes:[hero]},store);
    addTerrorbladeSetOptions({heroes:[hero]},store);
    assert.equal(hero.items.length,1);
    assert.equal(hero.items[0].model,horns);
    assert.equal(cosmeticProblem(hero,hero.items[0]),null);
    fs.writeFileSync(path.join(root,'patcher'),'fixture');
    const builder={root,store,config:{patcher:'patcher'},run:async(_,args)=>{
      if(args[0]==='--capabilities')return '{"terrorbladeArcanaV4":true}';
      const q=JSON.parse(fs.readFileSync(args[1]));
      assert.deepEqual(q.files.map(f=>f.name),[eyes]);
      assert.equal(q.files[0].inferSourceColor,true);
      fs.writeFileSync(q.files[0].output,'gem');
    }};
    const overlay=await prepareTerrorbladeArcana(builder,{hero,arcana:{mode:'base',color:[255,0,0]}});
    const files=new Map();
    mergeArcanaFiles(files,overlay,[]);
    assert.equal(files.has(head),false);
    assert.equal(files.has(material),false);
    assert.equal(files.get(eyes).toString(),'gem');
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});

test('winter particles are installed once on the actual slot after packing',async()=>{
  const {fixHeroBindings}=await import('../lib/hero-runtime-fixes.mjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'winter-leg-'));
  const model='models/heroes/primal_beast/variant_leg.vmdl_c', particle='harlord/particles/winter.vpcf';
  const packed=new Map([[model,Buffer.from('leg')],[particle+'_c',Buffer.from('snow')]]);
  const builder={root:dir,run:async(_,args)=>{
    assert.equal(fs.readFileSync(args[1],'utf8'),'leg');
    assert.deepEqual(args.slice(5),['--particle',particle]);
    fs.writeFileSync(args[3],'bound leg');
  }};
  try {
    await fixHeroBindings(builder,packed,dir,'patcher',{},false,[{model,particle},{model,particle}]);
    assert.equal(packed.get(model).toString(),'bound leg');
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('Anti-Mage mixed loadout keeps Fervent cloth and Survivor shoulders out of the body merge',()=>{
  const hero={id:'antimage',model:'models/heroes/antimage/antimage.vmdl_c',defaultSlotModels:{}};
  const files=new Map();
  const rows=Object.entries({
    armor:'Armor of the Fervent Conscript',belt:'Belt of the Fervent Conscript',
    arms:'Bracers of the Fervent Conscript',head:'Style of the Fervent Conscript',
    offhand_weapon:'Off-Hand Blade of the Fervent Conscript',shoulders:'Shoulders of the Survivor',
    weapon:'Blade of the Fervent Conscript'
  }).map(([slot,name])=>{
    const target='models/heroes/antimage/'+slot+'.vmdl_c';
    hero.defaultSlotModels[slot]=target;
    files.set(target,Buffer.from(name));
    return {hero,item:{name,slot,model:'models/items/antimage/fixture/'+slot+'.vmdl_c'}};
  });
  const {coverage,groups}=testerHostPlan(rows,files);
  assert.deepEqual(coverage.filter(r=>r.kind==='native-slot').map(r=>r.owner),
    ['fervent-armor','fervent-belt','survivor-shoulders']);
  assert.deepEqual(groups.get(hero.model).map(d=>d.slot),['arms','head','offhand_weapon','weapon']);
  const localized={...rows[0].item,name:'Нагрудник',matchNames:['DOTA_Item_Armor_of_the_Fervent_Conscript']};
  assert.equal(slotOwner(hero,localized),'fervent-armor');
  assert.equal(slotOwner({...hero,id:'antimage_persona1',isPersona:true},localized),null);
  assert.equal(slotOwner(hero,{...localized,mergeTarget:hero.model}),null);
  assert.equal(slotOwner(hero,{...rows[0].item,name:'Unrelated armor'}),null);
});

test('Survivor shoulders retain the same slot with no armor selection, alternate armor and Survivor armor',()=>{
  const hero={id:'antimage',model:'models/heroes/antimage/antimage.vmdl_c',defaultSlotModels:{
    shoulder:'models/heroes/antimage/shoulder.vmdl_c',armor:'models/heroes/antimage/antimage_chest.vmdl_c'
  }};
  const shoulder={hero,item:{slot:'shoulder',name:'Shoulders of the Survivor',model:'models/items/antimage/test_shoulders.vmdl_c'}};
  const files=new Map(Object.values(hero.defaultSlotModels).map(target=>[target,Buffer.from(target)]));
  for (const model of [null,'models/items/antimage/other.vmdl_c','models/items/antimage/god_eater_armor/god_eater_armor.vmdl_c']){
    const rows=model?[{hero,item:{slot:'armor',model}},shoulder]:[shoulder];
    const {coverage,groups}=testerHostPlan(rows,files);
    const part=coverage.find(r=>r.slot==='shoulder');
    assert.equal(part.owner,'survivor-shoulders');
    assert.equal(part.target,hero.defaultSlotModels.shoulder);
    assert.ok(!groups.get(hero.model)?.some(d=>d.target===part.target));
  }
});
