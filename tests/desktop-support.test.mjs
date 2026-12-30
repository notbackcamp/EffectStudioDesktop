import test from 'node:test';
import assert from 'node:assert/strict';
import { cosmeticProblem, desktopCosmeticHeroes } from '../lib/cosmetic-support.mjs';
import { desktopBuildIssues, migrateLegacySlots } from '../public/desktop-support.mjs';

const boots = {
  id: 'game-5844', name: 'Death Shadow Boots', slot: 'legs', model: 'models/items/drow/boots.vmdl_c',
  effects: ['frostbloom']
};
const hero = {
  id: 'drow_ranger', name: 'Drow Ranger', items: [boots],
  defaultSlotModels: { legs: 'models/heroes/drow/boots.vmdl_c' }
};
const source = { heroes: [hero], effects: [{ id:'frostbloom', available: true }], world: { items: [] } };
const label = () => null;

test('desktop reports the same validation reason as the builder without marking stock cosmetics unavailable', () => {
  const unknown = { ...boots, id: 'candidate', name: 'Unreleased item', slot: 'ability4', previewUnsupported: 'Unavailable preview' };
  const catalog = { heroes: [{ ...hero, items: [boots, unknown] }] };
  const groups = desktopCosmeticHeroes(catalog);
  assert.equal(groups, desktopCosmeticHeroes(catalog));
  assert.equal(groups[0].items[0].cosmeticUnsupported, undefined);
  assert.equal(groups[0].items[1].cosmeticUnsupported, cosmeticProblem(catalog.heroes[0], unknown));
  assert.equal(unknown.cosmeticUnsupported, undefined);
  assert.equal(cosmeticProblem(hero, boots), null);
});

test('stale saved items are identified without dropping the good selections', () => {
  const good = { heroId: 'drow_ranger', slot: 'legs', itemId: boots.id, effectIds: ['frostbloom'] };
  const stale = { heroId: 'drow_ranger', slot: 'ability4', itemId: 'old-item-removed' };
  const rows = { selections: [good, stale], cosmetics: [] };
  const issues = desktopBuildIssues(source, rows, label);
  assert.equal(issues.length, 1);
  assert.match(issues[0].label,/Drow Ranger.*old-item-removed/);
  assert.equal(issues[0].row, stale);
  assert.deepEqual(rows.selections, [good, stale]);
});

test('Drow legacy Legs migrates the correct item only when no canonical choice exists', () => {
  const original = { itemId: boots.id, effectId: 'frostbloom' };
  const old = { gear: { drow_ranger: { Legs: original } } };
  migrateLegacySlots(old, source.heroes);
  assert.equal(old.gear.drow_ranger.legs, original);
  assert.equal(old.gear.drow_ranger.Legs, undefined);
  const recent = { gear: { drow_ranger: { Legs: original, legs: { itemId: 'new-choice' } } } };
  migrateLegacySlots(recent, source.heroes);
  assert.equal(recent.gear.drow_ranger.legs.itemId, 'new-choice');
});

