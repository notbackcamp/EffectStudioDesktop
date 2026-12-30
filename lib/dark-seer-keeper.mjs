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

// Only one PHYS block is selected by embedded_physics in the hero's CTRL.
// Keep the clock solver there, where its static back0 follows Spine_1 and its
// NodeBases rotate back0 from the simulated back1. Export the original wrist
// solver via the model's m_refPhysicsData. Do not mix independent node indices.
export const wristPhysics = 'harlord/models/dark_seer_wrist.vphys';

function physics(bytes) {
  const start = 8 + bytes.readUInt32LE(8), count = bytes.readUInt32LE(12);
  const end = start + 12 * count;
  if (end > bytes.length || bytes.readUInt32LE() !== bytes.length) throw Error('Invalid Keeper model');
  const blocks = [];
  for (let p = start; p < end; p += 12) {
    const at = p + 4 + bytes.readUInt32LE(p+4), size = bytes.readUInt32LE(p+8);
    if (at < end || at + size > bytes.length) throw Error('Invalid Keeper block');
    blocks.push({p, at, size, type:bytes.toString('ascii',p,p+4)});
  }
  const matches = blocks.filter(b=>b.type === 'PHYS');
  if (matches.length !== 1 || !matches[0].size) throw Error('Missing Keeper physics');
  const {p,at,size} = matches[0];
  return {p,at,size,blocks,payload:bytes.subarray(at,at+size)};
}

function embedClock(host, clock) {
  const old = physics(host);
  const growth = Math.ceil((clock.length - old.size)/16)*16;
  const output = Buffer.concat([host.subarray(0,old.at), clock,
    Buffer.alloc(old.size + growth - clock.length), host.subarray(old.at + old.size)]);
  output.writeUInt32LE(output.length,0);
  output.writeUInt32LE(clock.length,old.p+8);
  for (const {p,at} of old.blocks) {
    if (at >= old.at + old.size) output.writeUInt32LE(at + growth - p - 4,p+4);
  }
  if (!physics(output).payload.equals(clock)) throw Error('Keeper PHYS mismatch');
  return output;
}

export async function attachDarkSeerKeeperFollow(builder, host, donors, files, roots, dir, executable, job) {
  if (host !== darkSeerModel) return;
  const donor = donors.find(d => !d.metadataOnly && d.sourceModel === darkSeerKeeper);
  if (!donor) return;
  const work = fs.mkdtempSync(path.join(dir, 'keeper-'));
  const temp = name => path.join(work,name);
  try {
    const input = temp('hero.vmdl_c'), output = temp('bound.vmdl_c');
    const report = temp('report.json'), manifest = temp('request.json');
    const hero = files.get(host), keeper = fs.readFileSync(donor.input);
    const wrist = physics(hero).payload, clock = physics(keeper).payload;
    fs.writeFileSync(input, embedClock(hero,clock));
    const original = temp('original.vmdl_c');
    fs.writeFileSync(original,hero);
    const part = {input:original,output:temp('wrist.vphys_c'),name:wristPhysics};
    // Validate all non-virtual controls against the merged skeleton with VRF.
    fs.writeFileSync(manifest, JSON.stringify({input,output,parts:[part],report}));
    await builder.run(executable,['--model-softbody-parts',manifest],{cwd:builder.root,timeout:240000});
    const result = JSON.parse(fs.readFileSync(report,'utf8'));
    if (result.version !== 1 || result.parts?.length !== 1 ||
        result.parts[0].resource !== wristPhysics || result.parts[0].nodes !== 20)
      throw Error('Dark Seer wrist physics not verified');
    const model = fs.readFileSync(output), external = fs.readFileSync(part.output);
    if (!physics(model).payload.equals(clock) || !external.subarray(28).equals(wrist))
      throw Error('Dark Seer physics changed during serialization');
    files.set(host,model);
    files.set(wristPhysics+'_c',external);
    roots.push(wristPhysics+'_c');
    job.keeperPhysics = {anchor:'Spine_1',controller:'back0',wristPhysics};
  } finally { fs.rmSync(work,{recursive:true,force:true}); }
}
