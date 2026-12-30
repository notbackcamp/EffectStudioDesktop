import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { references } from '../lib/vpk.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const patcher = path.join(root, 'patcher/publish/Dota2UnusualPatcher.exe');
const skip = process.platform !== 'win32' || !fs.existsSync(patcher);
const from = 'maps/old.vwrld';
function fixture({ badEmpty = false } = {}) {
  // Synthetic valid Source 2 directory. VRF skips DATA/ZZZZ/CTRL because
  // their sizes are zero, even when the other RERL/REDI entries are parsed.
  const name = Buffer.from(from + '\0');
  const rerl = Buffer.alloc(24 + name.length);
  rerl.writeUInt32LE(8, 0); rerl.writeUInt32LE(1, 4);
  rerl.writeBigUInt64LE(123n, 8); rerl.writeInt32LE(8, 16); name.copy(rerl, 24);
  const redi = Buffer.concat([Buffer.alloc(80), Buffer.from('unused original metadata bytes')]);
  const directory = 24, count = 5, header = directory + count * 12;
  const first = 96, second = first + rerl.length, total = second + redi.length;
  const out = Buffer.alloc(total);
  out.writeUInt32LE(total, 0); out.writeUInt16LE(12, 4); out.writeUInt16LE(1, 6);
  out.writeUInt32LE(directory - 8, 8); out.writeUInt32LE(count, 12);
  Buffer.from('header!!').copy(out, 16);
  function row(i, type, start, size, sentinel = false) {
    const p = directory + i * 12;
    out.write(type, p, 4, 'ascii'); out.writeUInt32LE(sentinel ? 0 : start - (p + 4), p + 4);
    out.writeUInt32LE(size, p + 8);
  }
  row(0, 'DATA', 0, 0, true); row(1, 'RERL', first, rerl.length);
  row(2, 'ZZZZ', second, 0); row(3, 'REDI', second, redi.length);
  row(4, 'CTRL', badEmpty ? total + 999 : total, 0);
  rerl.copy(out, first); redi.copy(out, second); assert(header < first);
  return {out, redi};
}
function directory(bytes) {
  const count=bytes.readUInt32LE(12), start=8+bytes.readUInt32LE(8), size=bytes.readUInt32LE(0);
  assert.equal(size, bytes.length); assert.equal(start, 24);
  assert.equal(bytes.subarray(16, 24).toString(), 'header!!');
  return Array.from({length:count}, (_,i)=> {
    const p=start+i*12,relative=bytes.readUInt32LE(p+4),offset=p+4+relative,len=bytes.readUInt32LE(p+8);
    assert(offset+len<=bytes.length); if(len)assert(offset>=start+count*12);
    return {type: bytes.toString('ascii',p,p+4),relative,offset,len,payload:bytes.subarray(offset,offset+len)};
  });
}
function relocate(t, buffer, to) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'map-resource-directory-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const input=path.join(dir,'source.vmap_c'), output=path.join(dir,'destination.vmap_c'), manifest=path.join(dir,'relocate.json');
  fs.writeFileSync(input,buffer); fs.writeFileSync(manifest, JSON.stringify({paths:{[from]:to},files:[{input,output,name:'maps/dota.vmap_c'}]}));
  return { result:spawnSync(patcher,['--relocate',manifest],{cwd:root,windowsHide:true,encoding:'utf8'}),output };
}
for (const to of ['maps/x.vwrld','maps/much_longer_name/world_delta.vwrld']) test('keeps every empty/raw directory row with '+to,{skip},t=>{
  const {out,redi}=fixture(), {result,output}=relocate(t,out,to);
  assert.equal(result.status,0,result.stderr||result.stdout||String(result.error));
  const bytes=fs.readFileSync(output),rows=directory(bytes);
  assert.deepEqual(rows.map(x=>x.type),['DATA','RERL','ZZZZ','REDI','CTRL']);
  assert.deepEqual(rows.filter(x=>x.len===0).map(x=>x.type),['DATA','ZZZZ','CTRL']);
  assert.equal(rows[0].relative,0); assert.equal(rows[2].offset,rows[3].offset);
  assert.equal(rows[4].offset,bytes.length); assert.deepEqual(rows[3].payload,redi);
  assert.deepEqual(references(bytes),[to+'_c']);
});
test('rejects a malformed empty row rather than silently dropping it',{skip},t=>{
  const {out}=fixture({badEmpty:true}),{result}=relocate(t,out,'maps/new.vwrld');
  assert.notEqual(result.status,0); assert.match(result.stderr+result.stdout,/Empty block CTRL points outside/);
});
