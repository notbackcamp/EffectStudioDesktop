import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSelections } from '../lib/namespace.mjs';
import { hasKineticGems } from '../lib/kinetic-catalog.mjs';
import { heroActivityPlans } from '../lib/hero-activities.mjs';
import { requiresMountedArchivePreview } from '../lib/admin-unreleased-sets.mjs';
const testHero='kunkka';
function fixture({conflict=false,disabled=false}={}){
  const gear=['weapon','head'].map((slot,i)=>({id:'wear-'+i,slot,model:slot+'.vmdl_c',effects:['glow'], nativeOverrides:{entries:[],activities:[]}}));
  const hero={id:testHero,model:'kunkka.vmdl_c',items:gear};
  const opt=(id,asset)=>({id,name:id,available:!disabled,rules:[{asset,modifier:'gem_'+id}],native:{entries:[],particles:[],unsupported:[]}});
  const list=[opt('kinetic-44','ACT_DOTA_IDLE'),opt('kinetic-45',conflict?'ACT_DOTA_IDLE':'ACT_DOTA_RUN')];
  return {catalog:{heroes:[hero],effects:[{id:'glow',particle:'glow.vpcf_c'}]},kineticChoices:new Map([[testHero,list]]),cosmeticChoice(id,itemId,slot){assert.equal(id,testHero);const item=itemId?gear.find(x=>x.id===itemId):{id:'default:'+slot,slot,isDefault:true};assert(item);return{hero,item,effect:{id:'native-only'},effects:[],cosmeticsOnly:true}}};
}
const item=(gem,extra={})=>({heroId:testHero,itemId:'wear-0',effectIds:['glow'],...(gem==null?{}:{kineticGemId:gem}),...extra});
const build=(b,...rows)=>normalizeSelections(b,{mode:'set',selections:rows});
test('same wearable keeps visual and independent genuine kinetic; either can be removed without removing the other',()=>{
 const b=fixture(), row=item('kinetic-44'), before=structuredClone(row), both=build(b,row);
 assert.deepEqual(row,before);assert.equal(both.length,2);assert.equal(both[0].effects[0].id,'glow');
 assert.deepEqual(both[1].stance.selection.ids,['kinetic-44']);assert(heroActivityPlans(both).length);
 assert.equal(build(b,item(null)).length,1);assert.equal(build(b,item(null))[0].effects[0].id,'glow');
 const justGem=build(b,item('kinetic-44',{itemId:null,slot:'weapon',effectIds:[]}));
 assert.equal(justGem[0].effects.length,0);assert.deepEqual(justGem[1].stance.selection.ids,['kinetic-44']);
 assert.equal(requiresMountedArchivePreview(b.catalog,{selections:[row]}),true);
});
test('multiple sockets combine, identical gems deduplicate, conflicts require explicit priority',()=>{
 const one=item('kinetic-44'), other=item('kinetic-45',{itemId:'wear-1'}), old={heroId:testHero,stanceId:{ids:['kinetic-44'],priorities:{ACT_DOTA_IDLE:'kinetic-45'}}};
 assert.deepEqual(build(fixture(),one,other)[2].stance.selection.ids,['kinetic-44','kinetic-45']);
 assert.deepEqual(build(fixture(),one,{...other,kineticGemId:'kinetic-44'})[2].stance.selection.ids,['kinetic-44']);
 assert.throws(()=>build(fixture({conflict:true}),one,other),/conflict/);
 assert.deepEqual(build(fixture({conflict:true}),one,other,old)[2].stance.rules.map(r=>r.modifier),['gem_kinetic-45']);
});
test('fresh socket prioritizes authored kinetic over wearable stock animation; stale and pseudo-gems rejected',()=>{
 const b=fixture();b.catalog.heroes[0].items[0].nativeOverrides.activities=[{asset:'ACT_DOTA_IDLE',modifier:'own'}];
 assert.equal(build(b,item('kinetic-44'))[1].stance.selection.priorities.ACT_DOTA_IDLE,'kinetic-44');
 for(const gem of ['kinetic-16','kinetic-3','kinetic-999','item:wear-0',''])assert.throws(()=>build(b,item(gem)),/Unavailable/);
 assert.throws(()=>build(fixture({disabled:true}),item('kinetic-44')),/Unavailable/);
 assert.throws(()=>build(b,item('kinetic-44',{stanceId:'kinetic-44'})),/Unavailable/);
 assert.throws(()=>build(b,item('kinetic-44',{arcana:true})),/Unavailable/);
 assert.throws(()=>build(b,item('kinetic-44'),item('kinetic-44')),/Duplicate slot/);
});
test('cheap desktop visibility respects real aliases and excludes personas',()=>{
 assert(hasKineticGems({id:'doom_bringer'}));assert(hasKineticGems({id:'juggernaut'}));assert(!hasKineticGems({id:'no_such_hero'}));assert(!hasKineticGems({id:'juggernaut',isPersona:true}));
});
