import test from 'node:test';
import assert from 'node:assert/strict';
import { addHeroSets, finalizeHeroSets } from '../lib/hero-sets.mjs';
import { addOrdinaryHeroBodies } from '../lib/set-entities.mjs';
import { applyHeroSet } from '../public/hero-sets.mjs';
import { modelMeshGroupPlans } from '../lib/model-mesh-groups.mjs';

const npc = 'npc_dota_hero_test';
const model = 'models/heroes/test/test.vmdl_c';
const used = { [npc]: '1' };
function fixture(labels = ['Blue', 'Blue'], unlocks = [null, null]) {
  const slots = ['head', 'weapon'];
  const defs = slots.map((slot, n) => {
    const id = String(n + 1), baseName = 'Part ' + id;
    return { id, slot, baseName, model: 'models/items/test/' + slot + '.vmdl_c' };
  });
  const hero = { id: 'test', npcName: npc, model, defaultSlotModels: {}, items: defs.flatMap((d, n) => {
    const { id, ...base } = d;
    return ['0', '1'].map(styleId => ({ ...base,
      name: d.baseName, gameItemId: id, id: 'game-' + id + (styleId === '1' ? '-style-1' : ''),
      styleId, styleName: styleId === '1' ? labels[n] : 'Default', styleGroupId: 'game-' + id
    }));
  }) };
  const game = { prefabs: {}, items: Object.fromEntries(defs.map((d, n) => [d.id, {
    name: d.baseName, item_slot: d.slot, model_player: d.model, used_by_heroes: used,
    visuals: { styles: { 0: {}, 1: unlocks[n] ? { unlock: { item_def: unlocks[n] } } : {} } }
  }])), item_sets: { test_set: { name: '#Name', store_bundle: 'Whole Bundle',
    portrait_image: 'econ/sets/v2/test_set', items: { 'Part 1': '1', 'Part 2': '1' } } } };
  game.items[3] = { name: 'Whole Bundle', bundle: { 'Part 1': '1', 'Part 2': '1',
    'Account grant, not wearable choice': 'grant_if_unowned' } };
  return { hero, game };
}

test('linked economy/official art styles equip the exact full set of style item IDs', () => {
  const { hero, game } = fixture(['Storm Hood', 'Storm Blade'], ['100', '100']);
  addHeroSets([hero], game, () => 'Starter set', name => name === 'panorama/images/econ/sets/v2/test_set_style_1_png.vtex_c');
  finalizeHeroSets(hero);
  assert.equal(hero.sets.length, 2);
  const variant = hero.sets.find(s => s.id.endsWith('-style-1'));
  assert.equal(variant.imageInventory, 'econ/sets/v2/test_set_style_1');
  assert.deepEqual([...applyHeroSet(hero, variant.id).selected.values()], ['game-1-style-1', 'game-2-style-1']);
});

test('independent versions with the same numeric style ID do not get mixed', () => {
  const { hero, game } = fixture(['Bronze Hat', 'Winter Sword']);
  addHeroSets([hero], game);
  const styles = hero.sets.filter(s => s.styleGroupId && s.id !== s.styleGroupId)
    .map(s => s.items.map(i => i.itemId).join('/')).sort();
  assert.deepEqual(styles, ['game-1-style-1/game-2', 'game-1/game-2-style-1']);
});

test('an actually shared style name groups parts without store art', () => {
  const { hero, game } = fixture();
  addHeroSets([hero], game);
  const style = hero.sets.find(s => s.styleId === '1');
  assert.deepEqual(style.items.map(i => i.itemId), ['game-1-style-1', 'game-2-style-1']);
});

test('ordinary entity_model hero body stays a real model choice and only accepts its own bodygroup rules', () => {
  const hero = { id: 'test', npcName: npc, model, defaultSlotModels: {}, items: [] };
  const replacement = 'models/items/test/body.vmdl_c';
  const bodyDef = { name: 'Alt body', item_slot: 'hero_base', used_by_heroes: used, item_rarity: 'rare', visuals: {
    entry: { type: 'entity_model', asset: npc, modifier: replacement.replace(/_c$/, '') }
  }};
  const game = { items: { 10: bodyDef, 11: { ...bodyDef, item_rarity: 'arcana' } } };
  addOrdinaryHeroBodies([hero], game, p => p === replacement);
  assert.equal(hero.items.length, 1);
  const body = hero.items[0];
  assert.equal(body.id, 'game-10');
  assert.equal(body.replacesModel, model);
  const other = { hero, item: { slot: 'head', model, replacesModel: model, nativeOverrides: {
    bodygroups: [{ model, name: 'tail', value: 1 }, { model: replacement, name: 'head', value: 1 }]
  } } };
  // Use a distinct stock wearable replacement; the rule's model targets above
  // intentionally refer to the ordinary and alternate hero-body resources.
  other.item.model = 'models/items/test/head.vmdl_c';
  other.item.replacesModel = 'models/heroes/test/hat.vmdl_c';
  assert.deepEqual(modelMeshGroupPlans([{ hero, item: body }, other])[0].bodygroups, { head: 1 });
});
