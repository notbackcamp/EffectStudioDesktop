import test from 'node:test';
import assert from 'node:assert/strict';
import { appendBuildLog, recordBuildLog, recordBuildWarnings, BUILD_LOG_LIMIT } from '../lib/build-log.mjs';
import { buildLogLabels, buildLogTime, createBuildConsole } from '../public/build-console.mjs';

test('build journal has monotonic sequence, bounded history, safe details and milliseconds', () => {
  const job = {created:10000};
  for(let n=0;n<200;n++) recordBuildLog(job,'item','sample '+n,'info',10000+n);
  assert.equal(job.logs.length, BUILD_LOG_LIMIT);
  assert.equal(job.logs.at(-1).seq,200);
  assert.equal(job.logs.at(-1).elapsedMs,199);
  appendBuildLog(job,job.logs[0]);
  assert.equal(job.logs.at(-1).seq,200);
  recordBuildLog(job,'failed','native error C:\\Users\\Somebody\\Documents\\Private\\build.json; token=secretvalue','error',10201);
  const last=job.logs.at(-1);
  assert.equal(last.level,'error');
  assert.match(last.detail,/\[local path\]/);
  assert.doesNotMatch(last.detail,/Somebody|Private|secretvalue/);
  assert.equal(job.logs.length,BUILD_LOG_LIMIT);
});
test('warnings are limited and deduplicated', () => {
  const job = {unsupportedNative:['sample','sample'],warnings:Array.from({length:30},(_,i)=>'warning'+i)};
  recordBuildWarnings(job);
  assert.equal(job.logs.length,17);
  assert(job.logs.every(x=>x.code==='warning'&&x.level==='warn'));
});
class FakeElement {
  constructor(tagName){this.tagName=tagName;this.children=[];this.dataset={};this.style={};this.scrollTop=0;this.clientHeight=100;this._text='';}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  setAttribute(){}
  set textContent(value){this._text=value;this.children=[]}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
  get scrollHeight(){return this.children.length*20}
}
test('console renders real events as labeled rows, follows only near bottom, rejects stale polling', () => {
  const view=createBuildConsole({createElement:name=>new FakeElement(name)});
  view.reset();
  assert.equal(view.node.open,true);
  const job={created:1};
  for(let n=0;n<30;n++)recordBuildLog(job,'item',String(n),'info',1+n*1000);
  view.update(job.logs);
  assert.equal(view.lines.children.length,30);
  assert.equal(view.lines.children[29].dataset.code,'item');
  assert(view.lines.children[0].textContent.includes(buildLogLabels.item));
  assert.equal(view.lines.scrollTop,600);
  view.lines.scrollTop=40;
  recordBuildLog(job,'merge','', 'info',40000);
  view.update(job.logs);
  assert.equal(view.lines.scrollTop,40);
  view.update(job.logs.slice(0,-1));
  assert.equal(view.lines.children.length,31);
  assert.match(buildLogTime(job.logs.at(-1)),/\+\d+\.\ds$/);
  view.fail();view.fail();
  assert.equal(view.lines.children.length,32);
  assert.equal(view.lines.children.at(-1).dataset.code,'failed');
});

