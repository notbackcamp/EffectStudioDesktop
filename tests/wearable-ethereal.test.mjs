import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSelections } from '../lib/namespace.mjs';
import { heroEffectPlans } from '../lib/hero-effects.mjs';
import { etherealGems } from '../public/ethereal-gems.mjs';
import { takesEyes } from '../public/particles/courier-eyes.mjs';

const effects=etherealGems.map(e=>Object.freeze({...e}));
function fixture(heroId,slot='weapon',model='models/items/test/weapon.vmdl_c'){
  const hero={id:heroId,model:'models/heroes/test/base.vmdl_c'};
  const item={id:'game-7557',slot,model,effects:effects.map(e=>e.id)};
  const choice={hero,item};
  return {hero,item,builder:{catalog:{effects},cosmeticChoice:()=>choice,
    choice:(_h,_i,id)=>({...choice,effect:effects.find(e=>e.id===id)})}};
}
test('real colored Ethereal Flame and Cursed Essence follow chosen wearable in both API modes',()=>{
  for(const mode of ['set','single']) {
    const {builder,item}=fixture('phantom_lancer');
    const [row]=normalizeSelections(builder,{mode,heroId:'phantom_lancer',slot:'weapon',itemId:item.id,
      effectIds:['ethereal-flame','cursed-essence'],effectColors:{'ethereal-flame':[80,125,254]}});
    assert.deepEqual(row.effects.map(e=>[e.scope,e.wearableEthereal,e.includesMounts]),[['item',true,false],['item',true,false]]);
    assert.deepEqual(row.effect.color,[80,125,254]);
    assert.deepEqual(heroEffectPlans([row]),[]);
  }
});
test('the shared courier catalog is not mutated and genuine eye gems retain their points',()=>{
  const {builder,item}=fixture('phantom_lancer'),row={heroId:'phantom_lancer',slot:'weapon',itemId:item.id};
  for(const effect of effects) {
    const [r]=normalizeSelections(builder,{mode:'set',...row,effectIds:[effect.id]});
    if(takesEyes(effect.particle)) assert.equal(r.effect.scope,'hero');
    else { assert.equal(r.effect.scope,'item',effect.id); assert.equal(r.effect.wearableEthereal,true); }
    assert.equal(effect.scope,'hero');
  }
});
test('body-only Morphling arms, real hero base, and invisible geometry avoid bogus item volumes',()=>{
  for(const [hero,slot,model] of [['morphling','arms',undefined],['phantom_lancer','hero_base',undefined],['phantom_lancer','weapon','models/development/invisiblebox.vmdl_c']]){
    const {builder,item}=fixture(hero,slot,model);
    const [r]=normalizeSelections(builder,{mode:'set',heroId:hero,slot,itemId:item.id,effectIds:['ethereal-flame']});
    assert.equal(r.effect.scope,'hero');
    assert.equal(r.effect.wearableEthereal,undefined);
  }
});
test('legacy courier-derived Desert Sands is scoped without mutating the catalog',()=>{
  const fx={id:'desert-sands',scope:'hero',courier:true,particle:'particles/econ/courier/courier_roshan_desert_sands/baby_roshan_desert_sands_ambient.vpcf'};
  const {builder,item}=fixture('kunkka');
  item.effects.push(fx.id); builder.catalog={effects:[fx]};
  const [r]=normalizeSelections(builder,{mode:'set',heroId:'kunkka',slot:'weapon',itemId:item.id,effectIds:[fx.id]});
  assert.equal(r.effect.scope,'item');
  assert.equal(r.effect.wearableEthereal,true);
  assert.equal(fx.scope,'hero');
});