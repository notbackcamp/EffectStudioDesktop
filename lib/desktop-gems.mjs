import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { packVpk } from './vpk.mjs';
import { techiesArcanaNative } from './techies-icons.mjs';

export function gemPalette(store) {
  const schema = store.read('scripts/items/items_game.txt')?.toString('utf8') ?? '';
  const text = store.read('resource/localization/dota_english.txt')?.toString('utf8') ?? '';
  const names = new Map([...text.matchAll(/"(Unusual\w+)"\s*"([^"]+)"/gi)].map(m => [m[1].toLowerCase(), m[2]]));
  return [...schema.matchAll(/"unusual_(\w+)"\s*\{\s*"color_name"\s*"([^"]+)"\s*"hex_color"\s*"#([a-f0-9]{6})"/gi)].map(
    ([, id, key, hex]) => ({
      id,
      name:
        names.get(key.toLowerCase()) ??
        id
          .split('_')
          .map(s => s[0].toUpperCase() + s.slice(1))
          .join(' '),
      hex: '#' + hex.toUpperCase()
    })
  );
}

// Only local desktop runs synthesize missing templates. Never replace supplied files.
export function desktopArcanas(builder) {
  const store = builder.store,
    dir = path.join(builder.root, 'data', 'arcana-templates');
  fs.mkdirSync(dir, { recursive: true });
  const stock = name => {
    const b = store.read(name);
    if (!b) throw Error('Missing ' + name);
    return b;
  };
  function publish(name, files) {
    const target = path.join(dir, name + '.vpk');
    if (fs.existsSync(target)) return;
    const temp = target + '.' + process.pid + '.tmp';
    try {
      fs.writeFileSync(temp, packVpk(files));
      fs.renameSync(temp, target);
    } finally {
      fs.rmSync(temp, { force: true });
    }
  }
  function effects(prefix) {
    const files = new Map();
    for (const a of store.archives)
      for (const key of a.entries.keys())
        if (key.startsWith(prefix) && key.endsWith('.vpcf_c')) files.set(key, stock(key));
    if (!files.size) throw Error('No arcana particles for ' + prefix);
    return files;
  }
  try {
    for (const mode of ['base', 'owned']) {
      const name = 'terrorblade-arcana-' + mode;
      if (fs.existsSync(path.join(dir, name + '.vpk'))) continue;
      const files = effects('particles/econ/items/terrorblade/terrorblade_horns_arcana/');
      const folder = 'models/heroes/terrorblade/';
      for (const part of ['terrorblade', 'horns']) {
        const model = folder + part + '_arcana.vmdl_c';
        files.set(mode === 'base' ? folder + part + '.vmdl_c' : model, stock(model));
      }
      for (const a of store.archives)
        for (const n of a.entries.keys())
          if (
            /^materials\/models\/heroes\/terrorblade\/(?:head_arcana|terrorblade_arcana|demon[_.\/]).*\.(?:vmat|vtex)_c$/.test(
              n
            )
          )
            files.set(n, stock(n));
      const eyes = 'particles/units/heroes/hero_terrorblade/terrorblade_ambient_eyes.vpcf_c';
      files.set(eyes, stock(eyes));
      publish(name, files);
    }
  } catch (e) {
    console.warn('Terrorblade:', e.message);
  }
  try {
    if (fs.existsSync(path.join(dir, 'techies-arcana.vpk'))) return;
    const files = effects('particles/econ/items/techies/techies_arcana/');
    const hero = 'models/heroes/techies/techies.vmdl_c',
      cart = 'models/heroes/techies/techies_cart.vmdl_c';
    files.set(hero, stock(hero));
    const visuals = Object.values(techiesArcanaNative(store).visuals);
    for (const v of visuals)
      if (v.type === 'particle' && files.has(v.modifier + '_c'))
        files.set(v.asset + '_c', files.get(v.modifier + '_c'));
    const stage = fs.mkdtempSync(path.join(dir, 'cart-'));
    try {
      const input = path.join(stage, 'cart.vmdl_c'),
        output = input + '.out',
        manifest = path.join(stage, 'cart.json');
      fs.writeFileSync(input, stock('models/items/techies/bigshot/bigshot.vmdl_c'));
      const particles = visuals.filter(v => v.type === 'particle_create').map(v => v.modifier);
      fs.writeFileSync(manifest, JSON.stringify({ files: [{ input, output, particles }] }));
      execFileSync(path.resolve(builder.root, builder.config.patcher), ['--terrorblade-bindings', manifest], {
        windowsHide: true,
        timeout: 30000
      });
      files.set(cart, fs.readFileSync(output));
    } finally {
      fs.rmSync(stage, { recursive: true, force: true });
    }
    publish('techies-arcana', files);
  } catch (e) {
    console.warn('Techies:', e.message);
  }
}
