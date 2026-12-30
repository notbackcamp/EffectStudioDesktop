import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const panel = readFileSync(new URL('../public/panel.mjs', import.meta.url), 'utf8');
const heroes = [{id:'axe'}, {id:'tidehunter', items:[
  {slot:'weapon',id:'game-34483'}, {slot:'belt',id:'game-34484'}, {slot:'offhand_weapon',id:'game-34485'}
].map(i => ({...i, name:'Maw of the Megalodon'}))}];
function open(saved) {
  const script = panel.slice(panel.indexOf('const key = '), panel.indexOf('let hero,'));
  const state = runInNewContext(script + '\nstate', {
    heroes, get:id => heroes.find(h=>h.id===id), data:{heroes,world:{items:[]}},
    localStorage:{getItem:()=>JSON.stringify(saved)}, migrateLegacySlots(){}, migrateWorldSelections(){}
  });
  return JSON.parse(JSON.stringify(state));
}
const demo = Object.fromEntries(heroes[1].items.map(i=>[i.slot,{itemId:i.id}]));
const old = {page:'hero', id:'tidehunter', gear:{tidehunter:demo,axe:{head:{itemId:'hat'}}},globals:{},extras:{}};
test('first launch has no selected items',()=>{
  const state=open(null);
  assert.deepEqual(state.gear,{});
  assert.equal(state.page,'sound');
});
test('only the unchanged demo is cleared once',()=>{
  const state=open(old);
  assert.deepEqual(state.gear,{axe:old.gear.axe});
  state.gear.tidehunter=demo;
  assert.deepEqual(open(state).gear,state.gear);
});
test('custom effects and partial sets survive',()=>{
  const edited=structuredClone(old);
  edited.gear.tidehunter.weapon.effectId='snowdrift';
  assert.deepEqual(open(edited).gear,edited.gear);
  delete edited.gear.tidehunter.weapon;
  assert.deepEqual(open(edited).gear,edited.gear);
});
