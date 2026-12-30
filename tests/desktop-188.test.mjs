import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {configureModelMerging} from '../lib/model-merge.mjs';
import {splitDiagnostics} from '../lib/desktop-activities.mjs';
import {recordBuildWarnings} from '../lib/build-log.mjs';

test('Age of Attrition uses standalone head and retains its effects',()=>{
  const head={id:'game-23785',slot:'head',model:'models/items/primal_beast/pb_2022_armor/pb_2022_armor_head.vmdl_c',nativeOverrides:{particles:['on']}};
  const hero={id:'primal_beast',model:'models/heroes/primal_beast/primal_beast_base.vmdl_c',defaultSlotModels:{arms:'models/heroes/primal_beast/primal_beast_armor.vmdl_c'},embeddedWearableSlots:['head'],items:[head]};
  configureModelMerging({heroes:[hero]},{read:()=>null});
  assert.equal(head.primalSeparateHead,true);
  assert.equal(head.replacesModel,hero.defaultSlotModels.arms);
  assert.deepEqual(head.nativeOverrides.particles,['on']);
});
test('Mace is handled by the wearable, shared projectiles retained, genuine warnings still visible',()=>{
  const job={},item={id:'game-7571',model:'models/items/faceless_void/mace_of_aeons/mace_of_aeons.vmdl_c'};
  job.unsupportedNative=splitDiagnostics(job,{id:'faceless_void'},item,{unsupported:['activity: ALL → mace','shared item projectile: a → b','missing resource']});
  recordBuildWarnings(job);
  assert.deepEqual(job.unsupportedNative,['missing resource']);
  assert.deepEqual(job.logs.map(l=>l.code),['stock-projectiles','warning']);
});
test('Bell rings once on ready, not during install or on failure',()=>{
  const src=fs.readFileSync(new URL('../public/panel.mjs',import.meta.url),'utf8');
  let rings=0;
  class Audio {play(){rings++;return Promise.resolve()}}
  const ring=Function('Audio',src.slice(src.indexOf('const buildBell ='),src.indexOf('function refreshInstall()'))+';return ringWhenReady')(Audio);
  for(const status of ['packing','error','ready','ready','installed'])ring({id:'a',status});
  assert.equal(rings,1);
  ring({id:'b',status:'ready'});assert.equal(rings,2);
  assert.match(src,/ringWhenReady\(finishedJob\);\s*if \(installAfter\)/);
});
