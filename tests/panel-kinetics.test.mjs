import test from 'node:test';
import assert from 'node:assert/strict';
import { kineticCatalog, kineticOptions, kineticSlotAvailable, withKinetic, replaceWearable, serializeWearable } from '../public/panel-kinetics.mjs';
import { effectRow } from '../public/panel-effect-options.mjs';
import { equipSet } from '../public/panel-sets.mjs';
import { translatePanelText } from '../public/panel-i18n.mjs';
import { kineticActionLabels } from '../public/kinetic-gems.mjs';
import { localizeBuildDiagnostic } from '../public/build-diagnostics.mjs';
const gem={id:'kinetic-3',name:'Fireborn Assault'}, fx={id:'ethereal-flame'}, color=[48,71,201];
test('kinetic sockets accept real available gems, not equipment, immortal overrides or unchecked definitions',()=>{
  assert.deepEqual(kineticOptions([{...gem,name:'Кинетический: Fireborn Assault',available:true},
    {id:'animation-test',available:true},{id:'kinetic-7',available:false},{id:'kinetic-100'}]),
    [{...gem,available:true}]);
  const hero={hasKineticGems:true,entitySlots:{egg:{}},defaultSlotModels:{weapon:'weapon',egg:'egg'}};
  assert.equal(kineticSlotAvailable(hero,'weapon'),true);
  for(const [h,slot,item] of [[{...hero,isPersona:true},'weapon'],[hero,'egg'],[hero,'mount',{setEntity:true}],
    [hero,'head',{styleUnsupported:'missing'}],[{...hero,hasKineticGems:false},'weapon'],[hero,'ability1',{id:'spark'}]])
    assert.equal(kineticSlotAvailable(h,slot,item),false);
});
test('socket, visual and color coexist in presets, serialize independently and clear in either order',()=>{
  const item={id:'blade',slot:'weapon',effects:['ethereal-flame']};
  const row=JSON.parse(JSON.stringify(withKinetic({itemId:item.id,...effectRow(fx,color)},gem)));
  assert.deepEqual(serializeWearable(row),{itemId:'blade',effectIds:[fx.id],effectColors:{[fx.id]:color},kineticGemId:gem.id});
  assert.deepEqual(serializeWearable(withKinetic(row,null)),{itemId:'blade',effectIds:[fx.id],effectColors:{[fx.id]:color}});
  assert.deepEqual(serializeWearable({...row,...effectRow(null)}),{itemId:'blade',effectIds:[],kineticGemId:gem.id});
  assert.deepEqual(serializeWearable(withKinetic({},gem)),{itemId:null,effectIds:[],kineticGemId:gem.id});
  assert.equal(serializeWearable({kineticGemId:'invalid'}),null);
  assert.equal(replaceWearable(row,item,'blade').kineticGemId,gem.id);
  assert.equal(replaceWearable(row,item,'other').kineticGemId,undefined);
  const hero={id:'juggernaut',items:[item,{...item,id:'other'}]};
  const set=id=>({id:'set',items:[{itemId:id}]});
  assert.deepEqual(equipSet(hero,{weapon:row},set('blade')).weapon,row);
  assert.equal(equipSet(hero,{weapon:row},set('other')).weapon.kineticGemId,undefined);
});
test('coalesces checks, retries failures and never reuses another hero’s options',async()=>{
  let calls=0;const catalog=kineticCatalog(async id=>{++calls;if(calls===1)throw Error('offline');return {options:[{...gem,name:id,available:true}]};});
  await assert.rejects(catalog('one'));const [a,b]=await Promise.all([catalog('one'),catalog('one')]);assert.equal(a,b);assert.equal(calls,2);
  assert.equal((await catalog('two'))[0].name,'two');assert.equal(calls,3);
});
test('kinetic socket title and clearing action are translated in the desktop panel',()=>{
  assert.equal(translatePanelText('Кинетический гем · Оружие','en'),'Kinetic gem · Weapon');
  assert.equal(translatePanelText('Без кинетического гема','en'),'No kinetic gem');
});

test('every kinetic action renders in English, preserving proper names and useful conflict details',()=>{
  const headings=[...Object.values(kineticActionLabels),'Эффект или иконка способности','Другая анимация','Иконка предмета','Иконка способности','Эффект способности'];
  for(const title of headings) assert.doesNotMatch(translatePanelText(title,'en'),/[А-Яа-яЁё]/,title);
  assert.equal(translatePanelText('Стойка · Бег','en'),'Stance · Run');
  const conflict='Kinetic gem conflict: Кинетический: Fireborn Assault / Bladekeeper (ACT_DOTA_IDLE). Select only one or set an explicit priority.';
  assert.match(localizeBuildDiagnostic(conflict,'en'),/conflict: Fireborn Assault \/ Bladekeeper/);
  assert.match(localizeBuildDiagnostic(conflict,'ru'),/^Конфликт кинетических гемов/);
  assert.equal(kineticSlotAvailable({hasKineticGems:true,defaultCosmeticUnsupported:{head:'missing'}},'head',{isDefault:true}),false);
});

test('item-specific ethereal colors and socket IDs never leak between selected wearables',()=>{
  const weapon=withKinetic({itemId:'game-7557',...effectRow(fx,[80,125,254])},gem);
  const other={itemId:'head-item',...effectRow(fx,[231,110,77])};
  const selections=Object.entries(JSON.parse(JSON.stringify({weapon,head:other})))
    .map(([slot,row])=>({heroId:'phantom_lancer',slot,...serializeWearable(row)}));
  assert.deepEqual(selections,[
    {heroId:'phantom_lancer',slot:'weapon',itemId:'game-7557',effectIds:['ethereal-flame'],effectColors:{'ethereal-flame':[80,125,254]},kineticGemId:'kinetic-3'},
    {heroId:'phantom_lancer',slot:'head',itemId:'head-item',effectIds:['ethereal-flame'],effectColors:{'ethereal-flame':[231,110,77]}}
  ]);
  assert.equal(selections[0].scope,undefined);
  assert.equal(selections[1].scope,undefined);
});
