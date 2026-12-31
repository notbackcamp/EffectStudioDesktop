import fs from 'node:fs';
import path from 'node:path';
import { parseKv1 } from './default-loadout.mjs';
import { recordBuildLog } from './build-log.mjs';

export const goldenMoonfall = {
  item: 'game-8327',
  model: 'models/items/luna/moonfall/moonfall.vmdl_c',
  material: 'materials/models/items/luna/moonfall/moonfall_gold.vmat_c',
  color: 'materials/models/items/luna/moonfall/moonfall_gold_color_psd_8eeb1601.vtex_c',
  mask: 'materials/models/items/luna/moonfall/moonfall_gold_detailmask_tga_5d85258b.vtex_c',
  cube: 'materials/models/items/undying/idol_of_ruination/cube_idol_gold_cube_tga_9da219f2.vtex_c'
};

// Never modify video.txt, nor guess which of multiple local accounts is in use.
// Unknown or non-local settings retain the original Valve material.
export function moonfallLowGraphics(config, root) {
  if (typeof config.goldenMoonfallLowGraphics === 'boolean')
    return config.goldenMoonfallLowGraphics;
  const candidates = new Set();
  for (const archive of config.archives ?? []) {
    const absolute = path.resolve(root, archive);
    const anchor = absolute.toLowerCase().lastIndexOf(path.sep + 'steamapps' + path.sep);
    if (anchor < 0) continue;
    const userdata = path.join(absolute.slice(0, anchor), 'userdata');
    try {
      for (const user of fs.readdirSync(userdata, {withFileTypes: true})) {
        if (!user.isDirectory() || !/^\d+$/.test(user.name)) continue;
        const video = path.join(userdata, user.name, '570', 'local', 'cfg', 'video.txt');
        if (fs.existsSync(video)) candidates.add(video);
      }
    } catch {}
  }
  if (candidates.size !== 1) return false;
  try {
    const data = parseKv1(fs.readFileSync([...candidates][0], 'utf8'));
    const settings = data['video.cfg'];
    const flag = settings?.['setting.r_deferred_specular'];
    return flag === 'false' || flag === '0';
  } catch { return false; }
}

export async function applyMoonfallLowGraphics(builder, choices, packed, dir, exe, job) {
  if (!choices.some(({hero,item}) => hero.id === 'luna' && item.id === goldenMoonfall.item &&
      item.nativeOverrides?.skin === 1 && item.model.replace(/_c$/, '') === goldenMoonfall.model.replace(/_c$/, ''))) return;
  if (!moonfallLowGraphics(builder.config, builder.root)) return;
  const temp = fs.mkdtempSync(path.join(dir, 'moonfall-low-'));
  try {
    const request = {};
    for (const role of ['material','color','mask','cube']) {
      const name = goldenMoonfall[role];
      const bytes = packed.get(name) ?? builder.store.read(name);
      if (!bytes) throw new Error('Missing Golden Moonfall resource: ' + name);
      request[role] = path.join(temp, path.basename(name));
      fs.writeFileSync(request[role], bytes);
    }
    request.outputColor = path.join(temp, 'fallback-color.vtex_c');
    request.outputMask = path.join(temp, 'fallback-mask.vtex_c');
    const manifest = path.join(temp, 'request.json');
    fs.writeFileSync(manifest, JSON.stringify(request));
    await builder.run(exe, ['--moonfall-low-graphics', manifest], {cwd: builder.root, timeout: 180000});
    packed.set(goldenMoonfall.color, fs.readFileSync(request.outputColor));
    packed.set(goldenMoonfall.mask, fs.readFileSync(request.outputMask));
    job.goldenMoonfallLowGraphics = true;
    recordBuildLog(job, "item", "Golden Moonfall: low-spec diffuse fallback");
  } finally { fs.rmSync(temp, {recursive:true, force:true}); }
}
