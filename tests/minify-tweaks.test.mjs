import test from 'node:test';
import assert from 'node:assert/strict';
import { minifyCatalog,minifyChoices,applyMinifyTweaks } from '../lib/minify-tweaks.mjs';
import { minifyMods,normalizedTweaks } from '../public/minify-catalog.mjs';
const assets=new Map([
['sounds/null.vsnd_c',Buffer.from('silent')],['sounds/null_lp.vsnd_c',Buffer.from('silenceloop')],
['particles/dev/empty_particle.vpcf_c',Buffer.from('empty particle')],
['sounds/ambient/soundscapes/default_day_lp.vsnd_c',Buffer.from('day')],
['sounds/ambient/special/brood_web_loop.vsnd_c',Buffer.from('hero cue')],
['sounds/vo/announcer/announcer_01.vsnd_c',Buffer.from('stock announcer')],
['sounds/vo/announcer_dlc_foo/custom_announce.vsnd_c',Buffer.from('custom')],
['sounds/vo/announcer_killing_spree/firstblood.vsnd_c',Buffer.from('kill announce')],
['sounds/weapons/hero/tiny/taunt_ti9.vsnd_c',Buffer.from('taunt')],
['sounds/misc/soundboard/test.vsnd_c',Buffer.from('chat clip')],
['sounds/teamfancontent/club.vsnd_c',Buffer.from('fan')],
['sounds/vo/tiny/tiny_attack_01.vsnd_c',Buffer.from('attack')],
['particles/sprays/spray1.vpcf_c',Buffer.from('spray')],
['sounds/misc/spraypaint.vsnd_c',Buffer.from('spray sound')],
['particles/rain_fx/econ_dynamic_rain.vpcf_c',Buffer.from('cosmetic rain')],
['particles/rain_fx/non_econ_fog.vpcf_c',Buffer.from('unreviewed fog')],
['particles/units/heroes/hero_puck/puck_attack.vpcf_c',Buffer.from('hero cue')],
['scripts/items/items_game.txt',Buffer.from('game data')]
]);
function fixture(){return {store:{archives:[{entries:assets}],has:k=>assets.has(k),read:k=>assets.get(k)}}}
test('Minify is a complete, explicitly classified catalogue, not an arbitrary importer',()=>{
const c=minifyCatalog(fixture()).mods;
assert.equal(minifyMods.length,32);assert.equal(c.filter(m=>m.available).length,7);
assert.equal(c.filter(m=>m.status==='external').length,13);
assert.throws(()=>minifyChoices(fixture(),['auto-accept']));assert.throws(()=>minifyChoices(fixture(),['custom-fonts']));
assert.throws(()=>minifyChoices(fixture(),['../../scripts']));assert.throws(()=>minifyChoices(fixture(),['remove-sprays','remove-sprays']));
assert.deepEqual(normalizedTweaks(['remove-sprays','auto-accept','remove-sprays','mute-ambient']),['remove-sprays','mute-ambient']);
});
test('Minify overlays only reviewed cosmetic paths, with local valid substitute assets',()=>{
const builder=fixture(), ids=minifyCatalog(builder).mods.filter(m=>m.available).map(m=>m.id), choices=minifyChoices(builder,ids), out=new Map(), job={};
applyMinifyTweaks(builder,choices,out,job);
assert.equal(job.tweakCount,7);
assert.equal(out.get('sounds/ambient/soundscapes/default_day_lp.vsnd_c').toString(),'silenceloop');
assert.equal(out.get('sounds/misc/soundboard/test.vsnd_c').toString(),'silent');
assert.equal(out.get('particles/sprays/spray1.vpcf_c').toString(),'empty particle');
assert.ok(!out.has('scripts/items/items_game.txt'));
assert.ok(!out.has('sounds/ambient/special/brood_web_loop.vsnd_c'));
assert.ok(!out.has('sounds/vo/tiny/tiny_attack_01.vsnd_c'));
assert.ok(!out.has('sounds/vo/announcer_dlc_foo/custom_announce.vsnd_c'));
assert.ok(!out.has('particles/rain_fx/non_econ_fog.vpcf_c'));
assert.ok(!out.has('particles/units/heroes/hero_puck/puck_attack.vpcf_c'));
});
test('conflicts abort without changing packed files; caller-supplied paths are ignored',()=>{
const b=fixture(), ch=minifyChoices(b,['remove-weather']);
assert.throws(()=>minifyChoices(b,['remove-weather'],[{category:'weather'}]),/conflicts/);
const out=new Map([['particles/rain_fx/econ_dynamic_rain.vpcf_c',Buffer.from('other selected weather')]]),job={};
assert.throws(()=>applyMinifyTweaks(b,ch,out,job),/conflicts/);assert.equal(out.size,1);
const valid=minifyChoices(b,['remove-sprays']);valid[0].entries=[{target:'scripts/items/items_game.txt',source:'sounds/null.vsnd_c'}];
const result=new Map();applyMinifyTweaks(b,valid,result,{});
assert.ok(!result.has('scripts/items/items_game.txt'));assert.ok(result.has('particles/sprays/spray1.vpcf_c'));
});
