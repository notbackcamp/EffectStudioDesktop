import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSelections} from '../lib/namespace.mjs';
import {heroEffectPlans} from '../lib/hero-effects.mjs';
const effects=['snowdrift','smoke'].map(id=>Object.freeze({id,scope:'item',particle:'particles/'+id+'.vpcf'}));
function base(id,itemId,slot){
  return {hero:{id,model:'models/heroes/'+id+'/'+id+'.vmdl_c'},item:{id:itemId,slot,effects:effects.map(e=>e.id)}};
}
const builder={catalog:{effects},cosmeticChoice:base,choice:(id,item,e)=>({...base(id,item,'arms'),effect:effects.find(x=>x.id===e)})};
test('Morphling arm effects use the hero host in both build modes',()=>{
  for(const mode of ['set','single']){
    const [row]=normalizeSelections(builder,{mode,heroId:'morphling',slot:'arms',itemId:'game-6833',effectIds:['snowdrift','smoke']});
    assert.equal(row.effect,row.effects[0]);
    assert.deepEqual(row.effects.map(e=>e.scope),['hero','hero']);
    const [plan]=heroEffectPlans([row]);
    assert.deepEqual(plan.hosts,['models/heroes/morphling/morphling.vmdl_c']);
    assert.equal(plan.particles.length,2);
  }
});
test('Other heroes and Morphling head keep item effects',()=>{
  for(const [heroId,slot] of [['morphling','head'],['primal_beast','arms']]){
    const [row]=normalizeSelections(builder,{mode:'set',heroId,slot,itemId:'other',effectIds:['snowdrift']});
    assert.equal(row.effect.scope,'item');
    assert.deepEqual(heroEffectPlans([row]),[]);
  }
});
test('Persona arms use a hero effect in both ownership modes',()=>{
  const id='morphling_persona1';
  for(const personaOwned of [false,true]){
    const choice=base(id,'arms-1','arms');
    Object.assign(choice.hero,{baseHeroId:'morphling',isPersona:true});
    const [row]=normalizeSelections({...builder,cosmeticChoice:()=>choice},
      {mode:'set',heroId:id,slot:'arms',itemId:'arms-1',effectIds:['smoke'],personaOwned});
    assert.equal(row.effect.scope,'hero');
    assert.equal(effects[1].scope,'item');
  }
});
