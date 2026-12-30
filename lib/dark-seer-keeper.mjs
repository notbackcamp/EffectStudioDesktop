import fs from 'node:fs';
import path from 'node:path';

export const darkSeerModel = 'models/heroes/dark_seer/dark_seer.vmdl_c';
export const darkSeerStockBack = 'models/heroes/dark_seer/dark_seer_back.vmdl_c';
export const darkSeerKeeper = 'models/items/dark_seer/ds_manipulator_of_warsituation_back/ds_manipulator_of_warsituation_back.vmdl_c';

export function darkSeerKeeperChoice(hero, item) {
  return hero.id === 'dark_seer' && hero.model === darkSeerModel &&
    hero.defaultSlotModels?.back === darkSeerStockBack &&
    !item.isDefault && item.slot === 'back' && item.model === darkSeerKeeper;
}

// Standalone procedural cloth isn't initialized reliably on the replacement
// economy slot. Use the actual authenticated Spine_1 motion, not another
// external FE resource with an unanimated back0 anchor. The native operation
// keeps the socket rest pose and blends in the hero's skirt motion.
// The hero's own cloth program remains untouched.
export async function attachDarkSeerKeeperFollow(builder, host, donors, files, roots, dir, executable, job) {
  if (host !== darkSeerModel) return;
  if (!donors.some(d => !d.metadataOnly && d.sourceModel === darkSeerKeeper)) return;
  const caps = JSON.parse((await builder.run(executable, ['--capabilities'], { cwd: builder.root })).trim());
  if (!caps.darkSeerKeeperFollowV1) throw Error('Dark Seer Keeper: patcher lacks darkSeerKeeperFollowV1');
  const bytes = files.get(host);
  if (!bytes) throw Error('Dark Seer Keeper: merged hero model missing');
  const work = fs.mkdtempSync(path.join(dir, 'keeper-follow-'));
  try {
    const input = path.join(work, 'hero.vmdl_c'), output = path.join(work, 'bound.vmdl_c'),
      report = path.join(work, 'report.json'), manifest = path.join(work, 'request.json');
    fs.writeFileSync(input, bytes);
    fs.writeFileSync(manifest, JSON.stringify({ input, output, report }));
    await builder.run(executable, ['--dark-seer-keeper-follow', manifest], { cwd: builder.root, timeout: 240000 });
    const parsed = JSON.parse(fs.readFileSync(report, 'utf8'));
    if (parsed.version !== 1 || parsed.anchor !== 'Spine_1' || parsed.sockets !== 8 ||
        parsed.meshes?.length !== 2 || !parsed.meshes.every(m => Number.isInteger(m.vertices) && m.vertices > 0) ||
        parsed.meshes.map(m=>m.lod).sort((a,b)=>a-b).join(',') !== '1,2')
      throw Error('Dark Seer Keeper: native following skin was not verified');
    files.set(host, fs.readFileSync(output));
    job.darkSeerKeeperFollow = { anchor: parsed.anchor, vertices: parsed.meshes.reduce((n,m)=>n+m.vertices,0), sockets: parsed.sockets };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}