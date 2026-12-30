import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { survivorChoice, survivorChest, survivorModel, applySurvivorRig, repairSurvivorRig } from '../lib/antimage-survivor.mjs';
const hero = { id: 'antimage', model: 'models/heroes/antimage/antimage.vmdl_c', defaultSlotModels: { armor: survivorChest } };
const choice = { hero, item: { slot: 'armor', model: survivorModel } };
test('correction only targets the exact original Anti-Mage tunic on its stock chest slot', () => {
  assert(survivorChoice(choice));
  assert(!survivorChoice({ ...choice, hero: { ...hero, id: 'antimage_persona', model: 'models/heroes/antimage/antimage_persona.vmdl_c' } }));
  assert(!survivorChoice({ ...choice, item: { ...choice.item, slot: 'head' } }));
  assert(!survivorChoice({ ...choice, item: { ...choice.item, model: survivorModel.replace('armor','arms') } }));
  assert(!survivorChoice({ ...choice, item: { ...choice.item, isDefault: true } }));
  assert(!survivorChoice({ ...choice, hero: { ...hero, defaultSlotModels: {} } }));
});
test('both genuine donor LODs replace hidden stock chest geometry without changing other slots', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'survivor-rig-test-'));
  const stock = Buffer.from('stock chest'), donor = Buffer.from('selected donor'), corrected = Buffer.from('rig corrected');
  const unrelated = Buffer.from('unchanged');
  let runs=0;
  const builder={root:dir,config:{patcher:'patcher.exe'},store:{read:n=>n===survivorChest?stock:null},async run(exe,args){
    ++runs;
    if(args[0]==='--capabilities') return '{"antimageSurvivorRigV1":true}';
    assert.equal(args[0],'--merge-models');const m=JSON.parse(fs.readFileSync(args[1]));
    assert.equal(m.hostModel,survivorChest);assert.deepEqual(m.hideHostMeshes,['antimage_armor','antimage_armor_lod1']);
    assert.equal(m.donors.length,1);assert.equal(m.donors[0].sourceModel,survivorModel);
    assert(m.donors[0].matchBoneCase);assert(fs.readFileSync(m.input).equals(stock));assert(fs.readFileSync(m.donors[0].input).equals(donor));
    fs.writeFileSync(m.output,corrected);
  }};
  try {
    const files=new Map([[survivorChest,donor],['other',unrelated]]);
    assert.equal(await applySurvivorRig(builder,[],files,dir),false);assert.equal(runs,0);
    assert(await applySurvivorRig(builder,[choice],files,dir));assert(files.get(survivorChest).equals(corrected));assert.equal(files.get('other'),unrelated);
    assert.equal(runs,2);assert.deepEqual(fs.readdirSync(dir),[]);
    builder.run=async()=>'{"antimageSurvivorRigV1":false}';
    await assert.rejects(repairSurvivorRig(builder,donor,dir),/antimageSurvivorRigV1/);
    assert.deepEqual(fs.readdirSync(dir),[]);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
