
import test from 'node:test';
import assert from 'node:assert/strict';
import { desktopEffectInfo, desktopEffectTextureCandidates } from '../lib/desktop-effect-icons.mjs';
import { effectRow, serializePanelEffect, validEffectColor } from '../public/panel-effect-options.mjs';

const flame = { id: 'ethereal-flame', name: 'Ethereal Flame', particle: 'particles/econ/courier/courier_trail_01/courier_trail_01.vpcf', ethereal: true };
const frost = { id: 'frostbloom', name: 'Frostbloom', particle: 'harlord/particles/econ/seasonal/seasonal_ambient_silver.vpcf' };
const frostTexture = 'materials/particle/particle_flares/anam_white_cross.vtex_c';
const gemTexture = 'panorama/images/econ/sockets/gem_effect_png.vtex_c';

test('desktop catalog exposes icons for available effects with no file paths in URLs', () => {
  const store = new Set([flame.particle + '_c', frost.particle + '_c']);
  assert.deepEqual(desktopEffectInfo(store, flame), {
    id: 'ethereal-flame', name: 'Ethereal Flame', available: true, reason: '', colorable: true,
    iconTint: '#FF922E', icon: '/api/desktop/effect-icon?id=ethereal-flame'
  });
  assert.equal(desktopEffectInfo(store, frost).colorable, false);
  assert.equal(desktopEffectInfo(store, {...flame, selectable: false}).available, false);
  const missing = desktopEffectInfo(new Set(), frost);
  assert.equal(missing.available, false);
  assert.equal(missing.icon, undefined);
});

test('native Frostbloom sprite takes precedence over the generic Dota gem', () => {
  assert.deepEqual(desktopEffectTextureCandidates(new Set([frostTexture, gemTexture]), frost), [frostTexture, gemTexture]);
  assert.deepEqual(desktopEffectTextureCandidates(new Set([gemTexture]), frost), [gemTexture]);
  assert.deepEqual(desktopEffectTextureCandidates(new Set(), frost), []);
});

test('effect color persists as validated RGB without leaking into other effects', () => {
  const input = [0, 130, 255];
  const row = effectRow(flame, input);
  input[1] = 50;
  assert.deepEqual(serializePanelEffect(row), { effectIds: ['ethereal-flame'], effectColors: { 'ethereal-flame': [0, 130, 255] } });
  assert.deepEqual(serializePanelEffect(effectRow(flame)), { effectIds: ['ethereal-flame'] });
  assert.deepEqual(serializePanelEffect(effectRow(frost, [0, 130, 255])), { effectIds: ['frostbloom'] });
  assert.deepEqual(serializePanelEffect(effectRow(null, [0, 130, 255])), { effectIds: [] });
  for (const bad of [null, '#123456', [], [1, 2, 300], [1, 2, 3.5], [1, 2, '3']]) {
    assert.equal(validEffectColor(bad), false);
    assert.deepEqual(serializePanelEffect(effectRow(flame, bad)), { effectIds: ['ethereal-flame'] });
  }
});

