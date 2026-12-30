import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { packVpk } from './vpk.mjs';
import { publishCacheFile } from './publish-cache.mjs';
export const survivorModel = 'models/items/antimage/god_eater_armor/god_eater_armor.vmdl_c';
export const survivorChest = 'models/heroes/antimage/antimage_chest.vmdl_c';
const hostModel = 'models/heroes/antimage/antimage.vmdl_c';
export const survivorChoice = row => row?.hero?.id === 'antimage' && row.hero.model === hostModel &&
  row.item?.slot === 'armor' && row.item.model === survivorModel && !row.item.isDefault &&
  row.hero.defaultSlotModels?.armor === survivorChest;

// This older donor has a second root plus duplicated torso joints. The mounted
// chest's native skeleton has their verified bind poses in the actual hierarchy.
// Keep only the donor geometry, mapped by the exact native alias profile.
export async function repairSurvivorRig(builder, donor, directory, executable = path.resolve(builder.root, builder.config.patcher)) {
  const base = builder.store.read(survivorChest);
  if (!base || !donor) throw Error('Anti-Mage Survivor: missing mounted donor or stock chest');
  const caps = JSON.parse((await builder.run(executable, ['--capabilities'], { cwd: builder.root })).trim());
  if (!caps.antimageSurvivorRigV1) throw Error('Anti-Mage Survivor: rebuild patcher for antimageSurvivorRigV1');
  fs.mkdirSync(directory, { recursive: true });
  const stage = fs.mkdtempSync(path.join(directory, 'survivor-rig-'));
  try {
    const input = path.join(stage, 'chest.vmdl_c'), source = path.join(stage, 'donor.vmdl_c'),
      output = path.join(stage, 'repaired.vmdl_c'), manifest = path.join(stage, 'merge.json');
    fs.writeFileSync(input, base);
    fs.writeFileSync(source, donor);
    fs.writeFileSync(manifest, JSON.stringify({input, output, hostModel: survivorChest,
      hideHostMeshes: ['antimage_armor', 'antimage_armor_lod1'],
      donors: [{input: source, sourceModel: survivorModel, matchBoneCase: true}]}));
    await builder.run(executable, ['--merge-models', manifest], { cwd: builder.root, timeout: 240000 });
    return fs.readFileSync(output);
  } finally { fs.rmSync(stage, { recursive:true, force:true }); }
}
export async function applySurvivorRig(builder, choices, files, directory, executable) {
  if (!choices.some(survivorChoice)) return false;
  files.set(survivorChest, await repairSurvivorRig(builder, files.get(survivorChest), directory, executable));
  return true;
}
export async function prepareSurvivorPreview(builder, choice, directory) {
  if (!survivorChoice(choice)) return null;
  const donor = builder.store.read(survivorModel), base = builder.store.read(survivorChest), exe = path.resolve(builder.root, builder.config.patcher);
  if (!donor || !base) throw Error('Anti-Mage Survivor: missing preview resources');
  const hash = crypto.createHash('sha256').update('survivor-rig-v1').update(donor).update(base).update(fs.readFileSync(exe));
  // The desktop apphost EXE is unchanged when its managed patcher DLL is rebuilt.
  const managed = path.join(path.dirname(exe), 'Dota2UnusualPatcher.dll');
  if (fs.existsSync(managed)) hash.update(fs.readFileSync(managed));
  const key = hash.digest('hex');
  const file = path.join(directory, key + '.vpk');
  if (!fs.existsSync(file)) {
    const repaired = await repairSurvivorRig(builder, donor, directory, exe);
    const stage = fs.mkdtempSync(path.join(directory, 'preview-'));
    try {
      const temporary = path.join(stage, 'preview.vpk');
      fs.writeFileSync(temporary, packVpk(new Map([[survivorModel, repaired]])));
      publishCacheFile(temporary, file);
    } finally { fs.rmSync(stage, {recursive:true, force:true}); }
  }
  return {file,key};
}
