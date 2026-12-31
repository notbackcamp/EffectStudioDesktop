import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {record,days,summary,createCenter} from '../public/studio-center.mjs';
import {history} from '../public/studio-history.mjs';

const loadout={selections:[{heroId:'axe',itemId:'a',effectIds:['b']},{heroId:'axe',arcana:{}}],cosmetics:[{effectIds:['c']}],tweaks:['t']};
const job={status:'ready',id:'1'};
test('release history is unique and matches desktop',()=>{
  assert.equal(history[0][0],readFileSync(new URL('../DesktopVersion.txt',import.meta.url),'utf8').trim());
  assert.equal(new Set(history.map(r=>r[0])).size,history.length);
  assert.ok(history.every(r=>r.length===4&&r.every(Boolean)));
});
test('summary counts a hero once and includes world effects',()=>{
  assert.deepEqual(summary(loadout),{heroes:['axe'],items:1,arcana:1,effects:2,world:1,tweaks:1});
});
test('only count successful jobs once and separate installations',()=>{
  const a=record({},'build',job,loadout);
  assert.equal(record(a,'build',job,loadout),a);
  assert.equal(record(a,'build',{status:'error',id:'2'},loadout),a);
  const b=record(a,'install',job);
  assert.deepEqual([b.build,b.install,b.heroes.axe,b.events.length],[1,1,1,2]);
});
test('local seven day range across year boundary and bounded activity',()=>{
  const d=new Date(2027,0,2);
  assert.equal(days(d)[0].getDate(),27);
  let a=record({},'build',job,loadout,new Date(2026,11,26));
  for(let i=2;i<=44;i++) a=record(a,'build',{...job,id:String(i)},loadout,d);
  assert.equal(a.week['2027-1-2'],43);
  assert.equal(Object.keys(a.week).length,7);
  assert.equal(a.events.length,40);
  assert.equal(a.heroes.axe,44);
});
test('panel actions, persisted read receipts and reset confirmation',()=>{
  const storage=new Map();
  const el=(tag,cls='',textContent='')=>({
    tag,cls,textContent,dataset:{},style:{},children:[],classList:{
      add(){},remove(){},toggle(name,on){this[name]=on;}
    },append(...nodes){this.children.push(...nodes);},setAttribute(){},
    querySelector(q){return this.children.find(v=>v.cls===q.slice(1))||this.children.map(v=>v.querySelector(q)).find(Boolean);}
  });
  const bell=el('button'),dlg=el('dialog');
  globalThis.document={querySelector:()=>bell};
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  let resets=0;
  const start=()=>createCenter({data:{version:history[0][0],heroes:[{id:'axe',name:'Axe'}]},el,icon:el,art:id=>id,img:el,
    modal(){dlg.children=[];return dlg;},dlg,lang:()=>'ru',payload:()=>loadout,reset(){resets++;},
    btn:(txt,onclick,cls)=>({...el('button',cls,txt),onclick})});
  const c=start();
  assert.ok(bell.classList['has-news']);
  c.notifications();
  dlg.querySelector('.scMark').onclick();
  assert.equal(bell.classList['has-news'],false);
  const restored=start();
  assert.equal(bell.classList['has-news'],false);
  restored.done('build',job,loadout);
  assert.ok(bell.classList['has-news']);
  restored.notifications(true);
  assert.equal(dlg.children[0].children.filter(v=>v.tag==='details').length,history.length);
  restored.account();
  const clear=dlg.querySelector('.scFoot').children[1];
  clear.onclick();assert.equal(resets,0);
  clear.onclick();assert.equal(resets,1);
  delete globalThis.document;
  delete globalThis.localStorage;
});
