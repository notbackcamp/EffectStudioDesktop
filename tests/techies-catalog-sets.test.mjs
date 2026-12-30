import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addSetEntities } from '../lib/set-entities.mjs';
import { addHeroSets, finalizeHeroSets } from '../lib/hero-sets.mjs';
import { baseSets, equipSet, syncSet } from '../public/panel-sets.mjs';
import { hideSelectedTechiesHeads } from '../lib/techies-heads.mjs';

const npc = 'npc_dota_hero_techies';
const used = { [npc]: '1' };
const stock = 'models/heroes/techies/';
const units = Object.fromEntries([
  ['remote_mine', 'fx_techies_remote_cart'], ['innate_mine', 'fx_techies_remotebomb'],
  ['land_mine', 'fx_techiesfx_mine'], ['minefield_sign', 'techies_sign']
].map(([unit, file]) => ['npc_dota_techies_' + unit, { Model: stock + file + '.vmdl' }]));
const hero = () => ({ id: 'techies', npcName: npc, model: stock + 'techies.vmdl_c', items: [], defaultSlotModels: {} });
const entity = (name, slot, unit, model, extra = {}) => ({ name, item_slot: slot, used_by_heroes: used,
  visuals: { part: { type: 'entity_model', asset: 'npc_dota_techies_' + unit, modifier: model } }, ...extra });
const legacy = { name: 'Magic Mines', item_slot: 'arms', used_by_heroes: used, image_inventory: 'econ/heroes/techies/techies_remote_cart' };
const legacyModel = 'models/items/techies/crazy_night_of_magic_mines/crazy_night_of_magic_mines.vmdl_c';
const model = name => 'models/items/techies/' + name + '.vmdl';
const items = { '6044': legacy, '8000': entity('Modern trap', 'arms', 'innate_mine', model('modern-trap')),
  '8001': entity('Palico cart', 'arms', 'remote_mine', model('palico-cart')),
  '8002': { ...legacy, name: 'Unrelated legacy duplicate' },
  '8003': { name: 'Hat', item_slot: 'head', model_player: model('hat'), used_by_heroes: used }
};
function fixture(exists = () => true) {
  const h = hero();
  h.items.push({ id: 'game-8003', gameItemId: '8003', name: 'Hat', slot: 'head', model: model('hat') + '_c' });
  const game = { items, item_sets: { legacy_set: { items: { 'Hat': '1', 'Magic Mines': '1' } } } };
  addSetEntities([h], game, units, exists);
  addHeroSets([h], game, () => null, exists);
  finalizeHeroSets(h);
  return h;
}
test('Techies old decorative cart and current innate entity share the arms catalog slot, but maintain exact installed targets', () => {
  const h = fixture();
  const expected = stock + 'fx_techies_remotebomb.vmdl_c';
  assert.equal(h.entitySlots.arms.target, expected);
  assert.equal(h.items.find(i => i.isDefault).model, expected);
  assert.equal(h.items.find(i => i.gameItemId === '8000').replacesModel, expected);
  assert.equal(h.items.find(i => i.gameItemId === '8001').replacesModel, stock + 'fx_techies_remote_cart.vmdl_c');
  assert.equal(h.items.find(i => i.gameItemId === '6044').model, legacyModel);
  assert(!h.items.some(i => i.gameItemId === '8002'));
  assert.deepEqual(h.sets[0].items.map(i => i.itemId).sort(), ['game-6044', 'game-8003']);
});
test('legacy mappings do not guess missing models or unmatched economy rows', () => {
  const h = fixture(p => p !== legacyModel);
  assert(!h.items.some(i => i.gameItemId === '6044'));
  assert.equal(h.sets.length, 0);
  const wrong = hero();
  addSetEntities([wrong], { items: { '6044': { ...legacy, image_inventory: 'econ/incorrect' } } }, units, () => true);
  assert.equal(wrong.items.length, 0);
});
test('Swine complete authored set equips exact six companions + Arcana carrier; gem edits keep set selected', () => {
  const h = hero();
  const definitions = { '6879': { name: 'Cart Arcana', item_slot: 'mount', model_player: model('cart'), used_by_heroes: used, item_rarity: 'arcana' } };
  const ordinaryIds = ['7011', '6908', '6911', '7009', '6946'];
  for (const [index, id] of ordinaryIds.entries()) {
    const slot = ['head', 'weapon', 'back', 'belt', 'arms'][index];
    const part = { name: 'Part ' + id, item_slot: slot, model_player: model('part' + id), used_by_heroes: used };
    definitions[id] = part;
    h.items.push({ id: 'game-' + id, gameItemId: id, name: part.name, model: part.model_player + '_c', slot });
  }
  definitions['35989'] = entity('Swine companion', 'misc', 'land_mine', 'models/items/techies/bigshot/fx_bigshot_mine.vmdl', { item_rarity: 'arcana' });
  definitions['9999'] = { ...definitions['35989'], name: 'Unrelated Arcana' };
  const game = { items: definitions, item_sets: { swine_of_the_sunken_galley_set: { items: Object.fromEntries(['6879', ...ordinaryIds, '35989'].map(id => [definitions[id].name, '1'])) } } };
  addSetEntities([h], game, units, () => true);
  assert(h.items.find(i => i.gameItemId === '35989').arcanaCompanion);
  assert(!h.items.some(i => i.gameItemId === '9999'));
  addHeroSets([h], game);
  finalizeHeroSets(h);
  assert.equal(h.sets.length, 1);
  const current = { mode: 'base', color: [3, 5, 7], customColor: true, voice: 'classic' };
  const sets = baseSets(h, null, 'Swine of the Sunken Galley', current, true);
  assert.equal(sets.length, 1);
  assert.deepEqual(sets[0].arcana, current);
  assert.equal(sets[0].rarity, 'arcana');
  assert.equal(sets[0].itemCount, 6);
  assert.deepEqual(sets[0].items.map(i => i.itemId).sort(), [...ordinaryIds, '35989'].map(id => 'game-' + id).sort());
  const gear = equipSet(h, {}, sets[0]);
  gear.arcana.color = [8, 9, 10]; syncSet(h, gear);
  assert.equal(gear.sets, sets[0].id);
  assert.deepEqual(gear.arcana.color, [8, 9, 10]);
  assert(baseSets(h, null, 'Swine of the Sunken Galley', current, false)[0].disabled);
});
test('stock visual head correction only requests actual selected Palico head meshes and leaves untouched bytes otherwise', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'effect-studio-head-qa-'));
  const bytes = Buffer.from('original');
  const builder = { root: directory, config: { patcher: 'patcher.exe' }, async run(exe, args) {
    assert.equal(args[0], '--techies-body-meshes');
    const manifest = JSON.parse(fs.readFileSync(args[1]));
    assert.deepEqual(manifest.hideHeads, ['spleen']);
    assert(fs.readFileSync(manifest.input).equals(bytes));
    fs.writeFileSync(manifest.output, 'corrected');
  } };
  try {
    assert.equal(await hideSelectedTechiesHeads(builder, [], bytes, directory), bytes);
    const selected = [{ hero: hero(), item: { model: 'models/items/techies/mh_palico_techies/mesh/mh_techies_palico_spleen_rainbow.vmdl_c' } }];
    assert.equal((await hideSelectedTechiesHeads(builder, selected, bytes, directory)).toString(), 'corrected');
    assert.deepEqual(fs.readdirSync(directory), []);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
