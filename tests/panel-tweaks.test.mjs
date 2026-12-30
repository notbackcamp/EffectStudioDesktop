import test from 'node:test';
import assert from 'node:assert/strict';
import { renderTweaks } from '../public/panel-tweaks.mjs';
import { minifyCatalog, minifyChoices } from '../lib/minify-tweaks.mjs';

// Minimal DOM fixture for exercising the real renderer and click/input handlers.
// The actual panel is also checked with an independent browser smoke test.
class Element {
  constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.attributes={};this.className='';this.textContent='';this.value=''}
  append(...children){for(const c of children){c.parentElement=this;this.children.push(c)}}
  replaceChildren(...children){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...children)}
  get childElementCount(){return this.children.length}
  get isConnected(){return this===this.ownerDocument.root||!!this.parentElement?.isConnected}
  setAttribute(name,value){this.attributes[name]=value}
  querySelectorAll(selector){
    const matches=e=>selector.startsWith('.')?e.className.split(/\s+/).includes(selector.slice(1)):e.tagName===selector;
    return this.children.flatMap(e=>[...(matches(e)?[e]:[]),...e.querySelectorAll(selector)]);
  }
  querySelector(s){return this.querySelectorAll(s)[0]??null}
  classList={remove(){}};
  style={removeProperty(){}};
}
function root(){
  const doc={defaultView:{matchMedia:()=>({matches:true})},createElement(tag){return new Element(tag,this)},createElementNS(_,tag){return this.createElement(tag)}};
  doc.root=doc.createElement('main');globalThis.document=doc;return doc.root;
}
const targets=[
  'sounds/null.vsnd_c','particles/dev/empty_particle.vpcf_c',
  'sounds/ambient/soundscapes/default_day_lp.vsnd_c',
  'particles/sprays/spray1.vpcf_c'
];
function builder(paths=targets){
  const entries=new Map(paths.map(k=>[k,Buffer.from(k)]));
  return {store:{archives:[{entries}],has:k=>entries.has(k),read:k=>entries.get(k)}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const ids=r=>r.querySelectorAll('.tweakCard').map(e=>e.dataset.tweakId);
const text=(r,s)=>r.querySelector(s)?.textContent;
function input(r,value){const f=r.querySelector('.tweakControls').querySelector('input');f.value=value;f.oninput()}
test('shows only server-confirmed available tweaks, preserves selections and supports search and toggle', {concurrency:false}, async()=>{
  const r=root(), state={tweaks:['mute-ambient','mute-announcer']};let saves=0,resolve,requests=0;
  renderTweaks(r,{state,save:()=>saves++,api:url=>{requests++;assert.equal(url,'/api/desktop/tweaks');return new Promise(ok=>{resolve=ok})},language:'en'});
  assert.deepEqual(ids(r),[]);assert.equal(r.querySelectorAll('select').length,0);
  assert.match(text(r,'.tweakNote'),/Checking installed/);assert.equal(saves,0);
  await settle();
  const actual=minifyCatalog(builder());assert.equal(actual.mods.length,32);
  // Dynamic active recipe is unavailable when target resources are absent.
  assert.equal(actual.mods.find(m=>m.id==='mute-announcer').status,'active');
  assert.equal(actual.mods.find(m=>m.id==='mute-announcer').available,false);
  resolve(actual);await settle();
  assert.equal(requests,1);assert.deepEqual(ids(r),['mute-ambient','remove-sprays']);
  assert.equal(text(r,'.tweakSummary'),'Selected · 1 / 2');
  assert.deepEqual(state.tweaks,['mute-ambient','mute-announcer']);assert.equal(saves,0);
  assert.equal(r.querySelectorAll('.tweakGroup').length,2);
  assert.equal(r.querySelectorAll('.tweakToggle')[0].attributes['aria-pressed'],'true');
  assert.equal(r.querySelectorAll('.tweakToggle')[1].attributes['aria-pressed'],'false');
  input(r,'announcer');assert.deepEqual(ids(r),[]);assert.equal(text(r,'.tweakEmpty'),'No results');
  input(r,'SPRAY ');assert.deepEqual(ids(r),['remove-sprays']);
  r.querySelector('.tweakToggle').onclick();assert.deepEqual(state.tweaks,['mute-ambient','mute-announcer','remove-sprays']);assert.equal(saves,1);
  input(r,'');assert.deepEqual(ids(r),['mute-ambient','remove-sprays']);
  // No hidden selection is silently modified, but it can be explicitly removed.
  assert.equal(r.querySelector('.tweakSavedWarning').hidden,false);
  assert.throws(()=>minifyChoices(builder(),state.tweaks),/No mounted resources/);
  r.querySelector('.tweakSavedWarning').querySelector('button').onclick();
  assert.deepEqual(state.tweaks,['mute-ambient','remove-sprays']);assert.equal(saves,2);
  assert.equal(r.querySelector('.tweakSavedWarning').hidden,true);
  assert.equal(minifyChoices(builder(),state.tweaks).length,2);
  r.querySelectorAll('.tweakToggle')[0].onclick();assert.deepEqual(state.tweaks,['remove-sprays']);assert.equal(saves,3);
  assert.equal(text(r,'.tweakSummary'),'Selected · 1 / 2');
});
test('failed availability never exposes cards, retry refreshes and zero-supported states are localized', {concurrency:false}, async()=>{
  const r=root(), state={tweaks:['mute-ambient']};let saves=0,calls=0;
  const opts={state,save:()=>saves++,api:async()=>{calls++;if(calls===1)throw Error('offline');return minifyCatalog(builder([]))},language:'ru'};
  renderTweaks(r,opts);await settle();assert.deepEqual(ids(r),[]);
  assert.equal(text(r,'.tweakNote'),'Не удалось проверить ресурсы. Повтори вход во вкладку.');assert.equal(saves,0);
  r.replaceChildren();renderTweaks(r,opts);await settle();assert.equal(calls,2);assert.deepEqual(ids(r),[]);
  assert.equal(text(r,'.tweakEmpty'),'Нет доступных твиков для установленных игровых ресурсов.');
  assert.equal(text(r,'.tweakSummary'),'Выбрано · 0 / 0');assert.deepEqual(state.tweaks,['mute-ambient']);assert.equal(saves,0);
  assert.equal(r.querySelector('.tweakSavedWarning').querySelector('button').textContent,'Убрать недоступные');
  r.replaceChildren();renderTweaks(r,{...opts,language:'en',api:async()=>minifyCatalog(builder([]))});await settle();
  assert.equal(text(r,'.tweakEmpty'),'No tweaks are available for the installed game resources.');
});
test('overlapping renders share a request, ignore detached results, then recheck on subsequent visits', {concurrency:false}, async()=>{
  const r=root(), state={tweaks:[]};let calls=0,resolve;
  const opts={state,save:()=>assert.fail('read-only renderer changed selection'),api:()=>{calls++;return new Promise(ok=>{resolve=ok})},language:'en'};
  renderTweaks(r,opts);const previous=r.querySelector('.tweaksPanel');r.replaceChildren();
  renderTweaks(r,{...opts,language:'ru'});await settle();assert.equal(calls,1);
  resolve(minifyCatalog(builder()));await settle();
  assert.deepEqual(ids(previous),[]);assert.deepEqual(ids(r),['mute-ambient','remove-sprays']);
  r.replaceChildren();renderTweaks(r,opts);await settle();assert.equal(calls,2);assert.deepEqual(ids(r),[]);
  resolve(minifyCatalog(builder(['particles/dev/empty_particle.vpcf_c','particles/sprays/spray1.vpcf_c'])));await settle();
  assert.deepEqual(ids(r),['remove-sprays']);
});
