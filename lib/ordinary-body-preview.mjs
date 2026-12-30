import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { applyModelMeshGroups, modelMeshGroupPlans } from './model-mesh-groups.mjs';
import { packVpk } from './vpk.mjs';

// Preview the same authored mesh groups as the compiled build, but mount
// them under the real source model names the GLB exporter reads.
export async function prepareOrdinaryBodyPreview(builder, choices, directory) {
  const plans = modelMeshGroupPlans(choices);
  if (!plans.length) return null;
  const files = new Map();
  for (const { target, model } of plans) {
    const bytes = builder.store.read(model + '_c');
    if (!bytes) throw Error('Mounted preview model unavailable: ' + model);
    files.set(target, bytes);
  }
  fs.mkdirSync(directory, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(directory, 'pending-'));
  try {
    await applyModelMeshGroups(builder, choices, files, scratch, path.resolve(builder.root, builder.config.patcher));
    const selected = new Map();
    for (const { target, model } of plans) {
      const key = model + '_c', bytes = files.get(target);
      if (selected.has(key) && !selected.get(key).equals(bytes)) throw Error('Conflicting preview model groups: ' + model);
      selected.set(key, bytes);
    }
    const packed = packVpk(selected);
    const key = crypto.createHash('sha256').update(packed).digest('hex');
    const file = path.join(directory, key + '.vpk');
    if (!fs.existsSync(file)) fs.writeFileSync(file, packed);
    return { file, key };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}
