import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { AssetStore } from '../lib/vpk.mjs';
import { prepareSpectreTemplateChoices, scopeSpectreTemplate } from '../lib/spectre-template.mjs';
import { verifyBladeTracks } from '../lib/spectre-blade-alignment.mjs';
import { testerHostPlan } from '../lib/tester/build.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const hero = { id:'spectre', model:'models/heroes/spectre/spectre.vmdl_c' };
const weapon = 'models/heroes/spectre/spectre_weapon.vmdl_c';
const model = 'models/items/spectre/spectre_arcana/spectre_arcana_weapon.vmdl_c';

for (const style of [0,1]) test('Phantom Advent weapon selection uses one wearable, style ' + style, () => {
  const builder = scopeSpectreTemplate({root, store:new AssetStore()},style);
  const files = builder.spectreTemplate.files;
  const before = new Map(files);
  for (const id of ['game-12312','arcana:spectre:part:12312']) {
    const row = {hero, item:{id,model,slot:'weapon',nativeOverrides:{
      particles:['particles/econ/items/spectre/spectre_arcana/spectre_arcana_weapon_ambient.vpcf']
    }}, effects:[]};
    const [choice] = prepareSpectreTemplateChoices(builder,[row]);
    assert.equal(choice.item.spectreTemplate,true);
    assert.equal(choice.item.spectreArcanaStyle,style);
    assert.equal(choice.item.model,weapon);
    assert.deepEqual(choice.item.nativeOverrides.particles,[]);
    const plan = testerHostPlan([choice],files,[],true);
    assert.equal(plan.coverage[0].kind,'template-wearable');
    assert.equal(plan.groups.size,0);
    assert.equal(prepareSpectreTemplateChoices({},[row])[0],row);
  }
  assert.equal(verifyBladeTracks(files),351);
  assert.deepEqual(files,before);
});
