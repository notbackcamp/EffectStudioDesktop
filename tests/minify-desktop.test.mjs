import test from 'node:test';
import assert from 'node:assert/strict';
import {minifyArgs} from '../lib/minify-desktop.mjs';
import {minifyMods,minifyBuildIds} from '../public/minify-catalog.mjs';
test('Minify CLI takes only recognised installed external selections',()=>{
  const ids=minifyMods.filter(m=>m.status==='external').map(m=>m.id);
  assert.equal(ids.length,13);
  assert.equal(minifyBuildIds.size,19);
  assert.deepEqual(minifyArgs(['show-networth'],{ids}),['patch','--number','66','--mods-string','Show NetWorth']);
  for(const selection of [[],['mute-ambient'],['show-networth','show-networth'],['--config'],['background-image','background-video']])
    assert.throws(()=>minifyArgs(selection,{ids}));
  assert.throws(()=>minifyArgs(['show-networth'],{ids:[]}));
});
