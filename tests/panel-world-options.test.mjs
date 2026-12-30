
import test from 'node:test';
import assert from 'node:assert/strict';
import { linkEmblemAttacks } from '../lib/emblem-links.mjs';
import { emblemPanelItems, migrateWorldSelections, pickWorldItem, pickWardEffect, serializeWorldSelections } from '../public/panel-world-options.mjs';
const catalog = [
  { id: 'm', category: 'emblem', available: true, styleId: '0' },
  { id: 'a', category: 'emblem', available: true, styleId: '0' },
  { id: 'b', category: 'emblem', available: true, styleId: '0' },
  { id: 'x:attack', category: 'emblem_attack', available: true },
  { id: 'a:attack', category: 'emblem_attack', available: true },
  { id: 'b:attack', category: 'emblem_attack', available: true },
  { id: 'z:attack', category: 'emblem_attack', available: true },
  { id: '596', category: 'ward', available: true, isDefaultWard: true, styleId: '0' },
  { id: '10002', category: 'ward', available: true, styleId: '0' }
];
linkEmblemAttacks(catalog, new Map([['m','event1'],['x','event1'],['a','event2'],['b','event2'],['z','event3']]));
const ids = rows=>rows.map(r=>r.id);
test('emblem links are exact ID first, unique event second, never guessed',()=>{
  assert.equal(catalog[0].emblemAttackId, 'x:attack');
  assert.equal(catalog[1].emblemAttackId, 'a:attack');
  assert.equal(catalog[2].emblemAttackId, 'b:attack');
  const ambiguous = [{id:'m',category:'emblem'},{id:'a',category:'emblem'},{id:'x:attack',category:'emblem_attack',available:true}];
  linkEmblemAttacks(ambiguous,new Map([['m','shared'],['a','shared'],['x','shared']]));
  assert(ambiguous.every(i=>!i.emblemAttackId));
});
test('new picks show actual emblems, and emit the selected ring and its attack once',()=>{
  assert.deepEqual(ids(emblemPanelItems(catalog)),['m','a','b']);
  const globals={emblem:{id:'a',styleId:'0'}};
  assert.deepEqual(ids(serializeWorldSelections(globals,catalog)),['a','a:attack']);
  pickWorldItem(globals,'emblem',{source:'b',styleId:'0'},catalog);
  assert.deepEqual(ids(serializeWorldSelections(globals,catalog)),['b','b:attack']);
  pickWorldItem(globals,'emblem',null,catalog);
  assert.deepEqual(serializeWorldSelections(globals,catalog),[]);
});
test('legacy presets retain exact links or a standalone saved attack; real emblem takes priority',()=>{
  const state={globals:{emblem_attack:{id:'x:attack',color:[1,2,3]}}};
  migrateWorldSelections(state,catalog);
  assert.deepEqual(state.globals,{emblem:{id:'m',styleId:'0',attackColor:[1,2,3]}});
  assert.deepEqual(serializeWorldSelections(state.globals,catalog)[1].color,[1,2,3]);
  const standalone={globals:{emblem_attack:{id:'z:attack'}}};
  migrateWorldSelections(standalone,catalog);
  assert.deepEqual(ids(serializeWorldSelections(standalone.globals,catalog)),['z:attack']);
  assert(emblemPanelItems(catalog,standalone.globals.emblem).at(-1).legacyAttack);
  const mismatch={globals:{emblem:{id:'b',styleId:'0'},emblem_attack:{id:'x:attack',color:[1,2,3]}}};
  migrateWorldSelections(mismatch,catalog);
  assert.deepEqual(ids(serializeWorldSelections(mismatch.globals,catalog)),['b','b:attack']);
  assert.equal(mismatch.globals.emblem.attackColor,undefined);
});
test('standalone ward gem applies to real default ward and survives cosmetic changes/reset',()=>{
  const globals={};
  const flame={id:'ethereal-flame'};
  const color=[25,80,170];
  pickWardEffect(globals,catalog,flame,color);
  assert.deepEqual(globals.ward,{id:'596',styleId:'0',effectId:flame.id,effectColor:color});
  assert.deepEqual(serializeWorldSelections(globals,catalog)[0].effectColors,{[flame.id]:color});
  pickWorldItem(globals,'ward',{source:'10002',styleId:'0'},catalog);
  assert.equal(globals.ward.id,'10002');
  assert.deepEqual(globals.ward.effectColor,color);
  pickWorldItem(globals,'ward',null,catalog);
  assert.equal(globals.ward.id,'596');
  assert.deepEqual(globals.ward.effectColor,color);
  pickWardEffect(globals,catalog,null,null);
  assert.deepEqual(globals,{});
  assert.deepEqual(serializeWorldSelections(globals,catalog),[]);
});

