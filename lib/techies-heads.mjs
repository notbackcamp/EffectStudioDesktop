import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { packVpk } from './vpk.mjs';
import { publishCacheFile } from './publish-cache.mjs';
const stockBody = 'models/heroes/techies/techies.vmdl_c';
// Match the actual Palico head model, never a cart/barrel or a translated name.
export function techiesPalicoHeads(selections = []) {
  const heads = new Set();
  for (const row of selections) {
    if (row.hero?.id !== 'techies' || row.arcana || row.item?.isDefault) continue;
    const match =
      /^models\/items\/techies\/mh_palico_techies\/(?:mesh\/)?mh_techies_palico_(spleen|squee)(?:_[a-z0-9_]+)?\.vmdl(?:_c)?$/i.exec(
        row.item?.model ?? ''
      );
    if (match) heads.add(match[1].toLowerCase());
  }
  return [...heads].sort();
}

// The two Palico heads are complete replacement meshes, so the stock body
// must not draw their original head meshes as well. This is purely visual;
// the native patcher preserves animations, skeleton and other resource blocks.
export async function hideSelectedTechiesHeads(builder, selections, bytes, directory, executable = path.resolve(builder.root, builder.config.patcher)) {
  const hideHeads = techiesPalicoHeads(selections);
  if (!hideHeads.length) return bytes;
  if (!bytes) throw new Error('Missing stock Techies body');
  fs.mkdirSync(directory, { recursive: true });
  const stage = fs.mkdtempSync(path.join(directory, 'techies-heads-'));
  try {
    const input = path.join(stage, 'in.vmdl_c'),
      output = path.join(stage, 'out.vmdl_c'),
      manifest = path.join(stage, 'heads.json');
    fs.writeFileSync(input, bytes);
    fs.writeFileSync(manifest, JSON.stringify({ input, output, hideHeads }));
    await builder.run(executable, ['--techies-body-meshes', manifest], { cwd: builder.root });
    return fs.readFileSync(output);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
export async function preparePlainTechiesHeadsPreview(builder, selections, directory) {
  const heads = techiesPalicoHeads(selections);
  if (!heads.length) return null;
  const bytes = builder.store.read(stockBody), exe = path.resolve(builder.root, builder.config.patcher);
  if (!bytes) throw new Error('Missing stock Techies body');
  const key = crypto.createHash('sha256').update('techies-stock-heads-v1').update(bytes).update(fs.readFileSync(exe)).update(JSON.stringify(heads)).digest('hex');
  const file = path.join(directory, key + '.vpk');
  if (!fs.existsSync(file)) {
    const patched = await hideSelectedTechiesHeads(builder, selections, bytes, directory, exe);
    const stage = fs.mkdtempSync(path.join(directory, 'techies-preview-'));
    try {
      const temporary = path.join(stage, 'preview.vpk');
      fs.writeFileSync(temporary, packVpk(new Map([[stockBody, patched]])));
      publishCacheFile(temporary, file);
    } finally { fs.rmSync(stage, { recursive: true, force: true }); }
  }
  return { key, file };
}
