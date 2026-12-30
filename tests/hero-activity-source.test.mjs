import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeHeroActivitySource } from '../lib/hero-activity-source.mjs';
const hero = 'models/heroes/sniper/sniper.vmdl_c',
  source = 'models/items/sniper/ardalan/sniper.vmdl_c';
const row = (s = source, type = 'model', target = hero) => ({
  item: { nativeOverrides: { entries: [{ source: s, type, target }] } }
});
test('authored Sniper body override can receive activity rules without replacing it again', () => {
  assert.equal(nativeHeroActivitySource([row()], hero), source);
  assert.equal(nativeHeroActivitySource([row(), row()], hero), source);
});
test('different body overrides still conflict and unrelated assets never authorize a body write', () => {
  assert.throws(() => nativeHeroActivitySource([row(), row('models/other.vmdl_c')], hero), /Conflicting/);
  assert.equal(nativeHeroActivitySource([row(source, 'particle')], hero), undefined);
  assert.equal(nativeHeroActivitySource([row(source, 'model', 'models/other.vmdl_c')], hero), undefined);
});

test('Tiny growth forms are activity hosts only for the selected stage', () => {
  const stage = 'models/heroes/tiny/tiny_01/tiny_01.vmdl_c',
    donor = 'models/items/tiny/ancient_tresure_keeper_tiny/ancient_tresure_keeper_tiny.vmdl_c',
    growth = {
      hero: { id: 'tiny' },
      item: { entityKind: 'growth', entityReplacements: [{ source: donor, target: stage }] }
    };
  assert.equal(nativeHeroActivitySource([growth], stage), donor);
  assert.equal(nativeHeroActivitySource([growth], hero), undefined);
  assert.equal(nativeHeroActivitySource([{ ...growth, hero: { id: 'other' } }], stage), undefined);
  assert.equal(nativeHeroActivitySource([{ ...growth, item: { ...growth.item, isDefault: true } }], stage), undefined);
  assert.throws(() => nativeHeroActivitySource([growth, row(source, 'model', stage)], stage), /Conflicting/);
});
