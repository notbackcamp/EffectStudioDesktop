import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { prepareWearableParticles } from '../lib/wearable-particles.mjs';

const plain = 'particles/econ/items/luna/luna_lucent_ti5/luna_shield_ambient_moonfall.vpcf';
const gold = 'particles/econ/items/luna/luna_lucent_ti5_gold/luna_shield_ambient_moonfall_gold.vpcf';
const schema = Buffer.from(`"items_game" { "attribute_controlled_attached_particles" { "0" {
  "system" "${plain}" "attach_type" "customorigin" "attach_entity" "self"
  "control_points" { "0" { "control_point_index" "0" "attach_type" "point_follow" "attachment" "attach_shield" } }
} } }`);
test('Golden Moonfall explicitly prefers its own shield socket; ordinary Moonfall keeps its authored driver', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'es-moonfall-binding-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const input = (name, ambient) => ({
    hero: { id: 'luna' },
    item: { name, id: name, model: 'models/items/luna/moonfall/moonfall.vmdl_c', slot: 'offhand_weapon',
      nativeOverrides: {
        particles: [ambient + '_c'], particleReplacements: { [plain + '_c']: ambient + '_c' }, entries: []
      } }
  });
  let rows;
  const { choices } = await prepareWearableParticles({
    root: dir,
    store: { read: name => name === 'scripts/items/items_game.txt' ? schema : Buffer.from('particle') },
    run: async (_exe, [op, manifest]) => {
      if (op === '--capabilities') return JSON.stringify({ wearableBindingsV1: true });
      assert.equal(op, '--global-cosmetics');
      rows = JSON.parse(fs.readFileSync(manifest, 'utf8')).particles;
      for (const r of rows) fs.copyFileSync(r.input, r.output);
    }
  }, [input('Golden Moonfall', gold), input('Moonfall', plain)], dir, 'unused');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].preferSchemaSelf, true);
  assert.equal(rows[0].binding.attach_entity, 'self');
  assert.equal(rows[0].binding.control_points['0'].attachment, 'attach_shield');
  assert.equal(rows[1].preferSchemaSelf, undefined);
  assert.notEqual(choices[0].item.nativeOverrides.particles[0], choices[1].item.nativeOverrides.particles[0]);
});
