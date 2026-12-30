import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  configureModelMerging,
  mergeFallbackWarnings,
  prepareMergePreview,
  profileSources
} from '../lib/model-merge.mjs';
import { packVpk } from '../lib/vpk.mjs';
import { desktopInstaller } from '../lib/desktop-install.mjs';
const capeModel = 'models/items/invoker/dark_artistry/dark_artistry_cape_model.vmdl_c';
const baseModel = 'models/heroes/invoker/invoker_cape.vmdl_c';
const heroModel = 'models/heroes/invoker/invoker.vmdl_c';
const root = () => fs.mkdtempSync(path.join(os.tmpdir(), 'effect-template-regression-'));
function cape() {
  const item = { id: 'game-7979', name: 'Dark Artistry Cape', slot: 'back', model: capeModel };
  const hero = { id: 'invoker', name: 'Invoker', model: heroModel, defaultSlotModels: { back: baseModel }, items: [item] };
  return { hero, item };
}
const fake = Buffer.from([1, 2, 3]);
test('exact native cape fallback requires the mounted item and its actual base slot', () => {
  const dir = root();
  for (const available of [[], [baseModel], [capeModel], [baseModel, capeModel]]) {
    const row = cape();
    const store = { read: name => available.includes(name) ? fake : null };
    configureModelMerging({ heroes: [row.hero] }, store, dir);
    if (available.length === 2) {
      assert.equal(row.item.replacesModel, baseModel);
      assert.equal(row.item.mergeProfile, undefined);
      assert.equal(row.item.mergeTarget, undefined);
      assert.equal(row.item.mergeSuppress, undefined);
      assert.equal(profileSources({root:dir}, [row]).size, 0);
      assert.equal(prepareMergePreview({root:dir}, row, [row])[0].item.model, capeModel);
      assert.match(mergeFallbackWarnings([row])[0], /Dark Artistry Cape/);
    } else {
      assert.equal(row.item.mergeProfile, 'invoker-dark-artistry');
      assert.throws(() => profileSources({root:dir}, [row]), /Invoker.*Dark Artistry Cape.*invoker-dark-artistry\.vpk/);
    }
  }
});
test('existing authorized template remains preferred; the ordinary and persona items do not change', () => {
  const dir = root();
  const file = path.join(dir,'data','model-merge-templates','invoker-dark-artistry.vpk');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, packVpk(new Map([[heroModel,fake]])));
  const row = cape();
  const other = {id:'other', slot:'back', model:capeModel.replace('cape','another')};
  row.hero.items.push(other);
  configureModelMerging({heroes:[row.hero]}, {read:() => fake}, dir);
  assert.equal(row.item.mergeProfile,'invoker-dark-artistry');
  assert.equal(row.item.localModelFallback,undefined);
  assert.equal(other.localModelFallback,undefined);
  assert.deepEqual(profileSources({root:dir},[row]).get(heroModel),fake);
  const persona = cape();
  persona.hero.id = 'invoker_persona1';
  configureModelMerging({heroes:[persona.hero]},{read:()=>fake}, root());
  assert.equal(persona.item.localModelFallback,undefined);
});
test('Tinker native arm and Arc Warden native shoulder+head paths are distinct, without claiming missing assets available', () => {
  const dir = root();
  const t = {id:'tinker',model:'models/heroes/tinker/tinker.vmdl_c',defaultSlotModels:{weapon:'models/heroes/tinker/tinker_right_arm.vmdl_c'},items:[{id:'laser',slot:'weapon',model:'models/items/tinker/tinker_ti10_immortal_laser/tinker_ti10_immortal_laser.vmdl_c'}]};
  const a = {id:'arc_warden',model:'models/heroes/arc_warden/arc_warden.vmdl_c',defaultSlotModels:{shoulder:'models/heroes/arc_warden/arc_warden_shoulder.vmdl_c'},items:[
    {id:'shoulders',slot:'shoulder',model:'models/items/arc_warden/aw_ti9_immortal_shoulders/aw_ti9_immortal_shoulders.vmdl_c'},
    {id:'head',slot:'head',model:'models/items/arc_warden/head.vmdl_c'}
  ]};
  configureModelMerging({heroes:[t,a]}, {read:()=>fake},dir);
  assert.equal(t.items[0].replacesModel,t.defaultSlotModels.weapon);
  assert.equal(t.items[0].mergeTarget,undefined);
  assert.equal(a.items[0].mergeTarget,a.model);
  assert.equal(a.items[0].mergeProfile,undefined);
  assert.equal(a.items[1].replacesModel,a.defaultSlotModels.shoulder);
  assert.equal(profileSources({root:dir},a.items.map(item=>({hero:a,item}))).size,0);
  assert.equal(mergeFallbackWarnings([{hero:a,item:a.items[0]}]).length,0);
  assert.equal(mergeFallbackWarnings(a.items.map(item=>({hero:a,item}))).length,1);
});
test('verified VPK installs with exact filename in a separate disposable game folder, backs up old bytes and skips repeat copy', async () => {
  const dir=root();
  const archive=path.join(dir,'game','dota','pak01_dir.vpk');
  const source=path.join(dir,'build','pak14_dir.vpk');
  const destination=path.join(dir,'game','dota_russian','pak14_dir.vpk');
  for(const file of [archive,source,destination]) fs.mkdirSync(path.dirname(file),{recursive:true});
  const old=packVpk(new Map([[baseModel, Buffer.from([5,6])]]));
  const next=packVpk(new Map([[baseModel, Buffer.from([7,8])]]));
  fs.writeFileSync(archive,old); fs.writeFileSync(source,next); fs.writeFileSync(destination,old);
  const install=desktopInstaller(archive,path.join(dir,'backups'),null);
  const job={status:'ready',filename:'pak14_dir.vpk',file:source};
  const result=await install(job);
  assert.equal(result.target,destination);
  assert.deepEqual(fs.readFileSync(result.backup),old);
  assert.deepEqual(fs.readFileSync(destination),next);
  assert.deepEqual(fs.readFileSync(archive),old);
  assert.equal((await install(job)).unchanged,true);
  await assert.rejects(install({...job,status:'error'}), /готовый файл VPK/);
  assert.deepEqual(fs.readFileSync(destination),next);
});

