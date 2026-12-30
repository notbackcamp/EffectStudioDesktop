import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Vpk } from '../lib/vpk.mjs';
import { alignBladeTracks } from '../lib/spectre-blade-alignment.mjs';

for (const style of [0, 1]) test('Phantom Advent ring0_0 coordinates, style ' + style, () => {
  const vpk = new Vpk(fileURLToPath(new URL('../lib/arcana-templates/spectre-style-' + style + '.vpk', import.meta.url)));
  const files = new Map([...vpk.entries.keys()]
    .filter(n => n.includes('/spectre_arcana_weapon/') && n.endsWith('.vsnap_c'))
    .map(n => [n, vpk.read(n)]));
  const before = new Map(files);
  assert.equal(alignBladeTracks(files), 4);
  let points = 0;
  for (const [name, data] of files) {
    const original = before.get(name);
    const count = name.includes('glyph_fx') ? 149 : name.includes('trace_core_fx') ? 33 : name.includes('trace_fx_03') ? 20 : 0;
    if (!count) {
      assert.equal(data, original);
      continue;
    }
    const header = data.indexOf('SNAP') + 4;
    const start = header + data.readUInt32LE(header);
    assert.equal(data.readUInt32LE(), data.length);
    assert.equal(data.readUInt32LE(header + 4), data.length - start);
    assert.equal(data.readUInt32LE(start), 0x80000000 + data.length - start - 4);
    // All four pinned streams begin with three literal floats.
    for (let i = 0; i < 3; i++) {
      const weapon = original.readFloatLE(start + 6 + i * 4) - [2.20778,-79.10531,91.67517][i];
      const hero = data.readFloatLE(start + 4 + i * 4) - [2.2078438,-79.10591,126.67751][i];
      assert.ok(Math.abs(weapon - hero) < 0.00002);
    }
    points += count;
  }
  assert.equal(points, 351);
  assert.throws(() => alignBladeTracks(files), /Unrecognized/);
});
