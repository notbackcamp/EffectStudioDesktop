import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { packVpk } from '../lib/vpk.mjs';
import { cosmeticZip } from '../lib/cosmetic-terrain.mjs';
import { desktopInstaller } from '../lib/desktop-install.mjs';
const vpk = tag => packVpk(new Map([['data/test.txt',Buffer.from(tag)]]));
const fixture = () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'effect-multi-install-'));
  const archive=path.join(root,'game','dota','pak01_dir.vpk'), dest=path.join(root,'game','dota_russian');
  const backupRoot=path.join(root,'backups'), source=path.join(root,'pak14_dir.zip');
  fs.mkdirSync(path.dirname(archive),{recursive:true});fs.writeFileSync(archive,vpk('game'));
  fs.mkdirSync(dest,{recursive:true});
  const install=desktopInstaller(archive,backupRoot,null);
  function put(name,bytes){const file=path.join(dest,...name.split('/'));fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);return file;}
  function bundle(entries,packageType='cosmetics-zip'){
    const files=new Map(entries);files.set('INSTALL.txt',Buffer.from('fixture'));
    fs.writeFileSync(source,cosmeticZip(files));
    return {file:source,filename:'pak14_dir.zip',packageType,status:'ready',created:Date.now()};
  }
  return {root,archive,dest,backupRoot,source,install,put,bundle};
}
test('emblem multipart installs exact primary and attack filenames with separate backups and unchanged detection',async()=>{
  const f=fixture(), old=[vpk('old14'),vpk('old15')], next=[vpk('new14'),vpk('new15')];
  const main=f.put('pak14_dir.vpk',old[0]),attack=f.put('pak15_dir.vpk',old[1]),unrelated=f.put('pak16_dir.vpk',vpk('unrelated'));
  const job=f.bundle([['pak14_dir.vpk',next[0]],['pak15_dir.vpk',next[1]]]);
  job.packages=[{filename:'pak14_dir.vpk',kind:'main'},{filename:'pak15_dir.vpk',kind:'emblem-attacks'}];
  const r=await f.install(job);
  assert.deepEqual(r.files.map(x=>x.target),[main,attack]);
  assert.deepEqual(r.files.map(x=>fs.readFileSync(x.backup)),old);
  assert.deepEqual(r.files.map(x=>fs.readFileSync(x.target)),next);
  assert.deepEqual(fs.readFileSync(unrelated),vpk('unrelated'));
  assert.deepEqual(fs.readFileSync(f.archive),vpk('game'));
  assert.equal(job.logs.filter(x=>x.code==='install-ready').length,2);
  assert.equal((await f.install(job)).unchanged,true);
  assert(job.logs.filter(x=>x.code==='install-unchanged').length===2);
});
test('maps go in maps/dota.vpk, including weather-only and attack+terrain-only packages',async()=>{
  for(const rows of [
    [['maps/dota.vpk',vpk('map')]],
    [['pak14_dir.vpk',vpk('main')],['maps/dota.vpk',vpk('map')]],
    [['pak15_dir.vpk',vpk('attack')],['maps/dota.vpk',vpk('map')]],
    [['pak14_dir.vpk',vpk('main')],['pak15_dir.vpk',vpk('attack')],['maps/dota.vpk',vpk('map')]]
  ]){
    const f=fixture(),oldmap=vpk('oldmap');
    const target=f.put('maps/dota.vpk',oldmap);
    const originalMap=path.join(path.dirname(f.archive),'maps','dota.vpk');
    fs.mkdirSync(path.dirname(originalMap),{recursive:true});fs.writeFileSync(originalMap,vpk('game map'));
    const job=f.bundle(rows,rows.some(([n])=>n==='pak15_dir.vpk')?'cosmetics-zip':'terrain-zip');
    const r=await f.install(job);
    assert.deepEqual(r.files.map(x=>x.filename),rows.map(([n])=>n));
    for(const [name,bytes] of rows){
      const file=r.files.find(x=>x.filename===name);
      assert.deepEqual(fs.readFileSync(file.target),bytes);
    }
    const map=r.files.find(x=>x.filename==='maps/dota.vpk');
    assert.equal(map.target,target);
    assert.deepEqual(fs.readFileSync(map.backup),oldmap);
    assert.deepEqual(fs.readFileSync(originalMap),vpk('game map'));
  }
});
test('bundle rejects reserved or extra filenames, traversal, missing members and corrupt member before changing any target',async()=>{
  for(const entries of [
    [['pak14_dir.vpk',vpk('main')],['pak01_dir.vpk',vpk('reserved')]],
    [['pak14_dir.vpk',vpk('main')],['pak15_dir.vpk',vpk('attack')],['pak16_dir.vpk',vpk('extra')]],
    [['pak14_dir.vpk',vpk('main')],['../pak15_dir.vpk',vpk('path')]],
    [['pak14_dir.vpk',vpk('main')]],
    [['pak14_dir.vpk',vpk('main')],['pak15_dir.vpk',Buffer.from('not a valid VPK, 1234567')]]
  ]){
    const f=fixture(),old=vpk('old'),main=f.put('pak14_dir.vpk',old);
    const j=f.bundle(entries);
    await assert.rejects(f.install(j));
    assert.deepEqual(fs.readFileSync(main),old);
    assert.deepEqual(fs.readdirSync(f.dest),['pak14_dir.vpk']);
  }
  const f=fixture(),old=vpk('old'),main=f.put('pak14_dir.vpk',old);
  const j=f.bundle([['pak14_dir.vpk',vpk('main')],['pak15_dir.vpk',vpk('attack')]]);
  const damaged=fs.readFileSync(f.source);
  const off=30+'pak14_dir.vpk'.length;
  damaged[off+15]^=1;fs.writeFileSync(f.source,damaged);
  await assert.rejects(f.install(j),/Некорректный комплект VPK/);
  assert.deepEqual(fs.readFileSync(main),old);
  assert.deepEqual(fs.readdirSync(f.dest),['pak14_dir.vpk']);
});
test('failure committing a later member restores previous files and does not leave a staged temporary file',async()=>{
  const f=fixture(),old=[vpk('old main'),vpk('old attack')],main=f.put('pak14_dir.vpk',old[0]),attack=f.put('pak15_dir.vpk',old[1]);
  const j=f.bundle([['pak14_dir.vpk',vpk('new main')],['pak15_dir.vpk',vpk('new attack')]]);
  const rename=fsp.rename;
  fsp.rename=async(src,dst)=>{if(dst===attack)throw Object.assign(Error('simulated lock'),{code:'EACCES'});return rename(src,dst)};
  try{
    await assert.rejects(f.install(j),/Внесённые изменения отменены/);
    assert.deepEqual(fs.readFileSync(main),old[0]);assert.deepEqual(fs.readFileSync(attack),old[1]);
    assert.deepEqual(fs.readdirSync(f.dest).sort(),['pak14_dir.vpk','pak15_dir.vpk']);
    assert.equal(j.logs.at(-1).code,'install-failed');
    assert.equal(j.logs.filter(x=>x.code==='install-ready').length,0);
  }finally{fsp.rename=rename}
});
test('rollback does not overwrite an external concurrent modification and reports the partial state',async()=>{
  const f=fixture(),main=f.put('pak14_dir.vpk',vpk('old')),attack=f.put('pak15_dir.vpk',vpk('old attack')),external=vpk('external');
  const j=f.bundle([['pak14_dir.vpk',vpk('new main')],['pak15_dir.vpk',vpk('new attack')]]);
  const rename=fsp.rename;
  fsp.rename=async(src,dst)=>{if(dst===attack){fs.writeFileSync(main,external);throw Error('simulated race')}return rename(src,dst)};
  try{
    await assert.rejects(f.install(j),/Не удалось откатить: pak14_dir.vpk/);
    assert.deepEqual(fs.readFileSync(main),external);
    assert.equal(fs.readdirSync(f.backupRoot).length,2);
  }finally{fsp.rename=rename}
});

