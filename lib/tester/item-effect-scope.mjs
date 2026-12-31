import { heroBodyReplacement } from '../activity-corrections.mjs';
import { morphlingArms } from '../../public/morphling-scope.mjs';
import { slotOwner, localEmitter } from '../wearable-owner.mjs';
import { modelMeshGroupPlans } from '../model-mesh-groups.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { compiled } from '../vpk.mjs';
const plain = n => n.replace(/_c$/, '');
export async function scopeItemSurfaceEffects(builder, selection) {
  if (builder.itemEffectsScoped) return null;
  const rows = Array.isArray(selection) ? selection : [selection];
  const morph = (r,e) => morphlingArms(r.hero, r.item.slot) && e?.scope==='hero' && !e.eyes;
  const snowball = (r,e) => r.hero.id==='primal_beast' && r.item.model?.endsWith('/frostivus_pb_legs.vmdl_c') && ['snowdrift','frostbloom'].includes(e?.id);
  if (!builder.config.testerBuildV1 && !rows.some(r => (r.effects ?? [r.effect]).some(e=>snowball(r,e)||morph(r,e)||e?.wearableEthereal))) return null;
  if (!rows.some(r => (r.effects ?? [r.effect]).some(e => e?.particle && (e.scope !== 'hero'||morph(r,e))))) return null;
  const executable = path.resolve(builder.root, builder.config.patcher),
    caps = JSON.parse((await builder.run(executable, ['--capabilities'], { cwd: builder.root })).trim());
  if (!caps.itemHitboxScopeV1 || !caps.testerScopedVolumesV1)
    throw Error('Пересоберите патчер: требуются itemHitboxScopeV1 и testerScopedVolumesV1');
  if (rows.some(r => (r.effects ?? [r.effect]).some(e => e?.wearableEthereal)) && !caps.wearableEtherealScopeV1) throw Error('Patcher lacks wearableEtherealScopeV1');
  const meshPlans = modelMeshGroupPlans(rows);
  const bodies = new Map();
  for (const {hero,item} of rows) {
    if ((hero.baseHeroId || hero.id) !== 'morphling') continue;
    const replacement = heroBodyReplacement(hero,item);
    if (item.slot === 'hero_base' && !item.isDefault) bodies.set(hero.id,item.model);
    else if (replacement && !bodies.has(hero.id)) bodies.set(hero.id,replacement.source);
  }
  const output = path.join(builder.root, 'output');
  fs.mkdirSync(output, { recursive: true });
  const dir = fs.mkdtempSync(path.join(output, 'item-effects-')),
    clones = new Map(),
    choices = [],
    reports = [];
  let i = 0;
  try {
    for (const row of rows) {
      const effects = [];
      for (const effect of row.effects ?? [row.effect]) {
        const body=morph(row,effect);
        if (!effect?.particle || (!body && (effect.scope === 'hero' || (!builder.config.testerBuildV1 && !snowball(row,effect) && !effect.wearableEthereal)))) {
          effects.push(effect);
          continue;
        }
        const closure = builder.store.closure([compiled(effect.particle)]),
          required = closure.missing.filter(n => /\.(vpcf|vsnap|vmdl|vmesh)_c$/.test(n));
        if (required.length) throw Error('Не хватает ресурсов эффекта: ' + required.join(', '));
        // The persona source is subsequently written over the base hero target.
        const bodyModel = row.hero.personaSourceModel || bodies.get(row.hero.id) || row.hero.model;
        const surface = body ? bodyModel : row.item.model;
        // The bundled patcher's morphBody flag resets CP0 to self/absorigin_follow.
        // The input model, not the flag, determines which mesh supplies hitboxes.
        const followSelf = body || snowball(row,effect) || effect.wearableEthereal || localEmitter(slotOwner(row.hero,row.item));
        const model = clones.get(compiled(surface)) ?? builder.store.read(compiled(surface)),
          host = builder.store.read(compiled(bodyModel));
        if (!model || !host) throw Error('Нет модели для области эффекта');
        const meshPlan = meshPlans.find(p => p.model === plain(compiled(surface)));
        const authored = builder.store.closure([compiled(surface)]);
        const hash = createHash('sha256')
          .update(effect.wearableEthereal ? 'wearable-ethereal-hitboxes-v1' : followSelf?'self-hitboxes-191':'item-effect-hitboxes-v2')
          .update(JSON.stringify(meshPlan ?? null))
          .update(model)
          .update(host)
          .update(effect.particle);
        for (const [n, b] of [...closure.files].sort(([a], [b]) => a.localeCompare(b))) hash.update(n).update(b);
        const token = hash.digest('hex').slice(0, 24),
          hitboxSet = 'harlord_fx_' + token,
          paths = {};
        for (const name of closure.files.keys())
          paths[plain(name)] = name.endsWith('.vpcf_c')
            ? 'harlord/particles/itemscope_' +
              token +
              '_' +
              createHash('sha256').update(name).digest('hex').slice(0, 12) +
              '.vpcf'
            : plain(name);
        const files = [];
        for (const [name, bytes] of closure.files) {
          const input = path.join(dir, 'in-' + i + path.extname(name)),
            out = path.join(dir, 'out-' + i++ + path.extname(name));
          fs.writeFileSync(input, bytes);
          files.push({ input, output: out, name: compiled(paths[plain(name)]) });
        }
        const relocation = path.join(dir, 'relocate.json');
        fs.writeFileSync(relocation, JSON.stringify({ paths, files }));
        await builder.run(executable, ['--relocate', relocation], { cwd: builder.root, timeout: 240000 });
        const input = path.join(dir, 'model.vmdl_c'),
          hostFile = path.join(dir, 'host.vmdl_c'),
          modelOutput = path.join(dir, 'scoped-model.vmdl_c'),
          report = path.join(dir, 'report.json'),
          particles = files
            .filter(f => f.name.endsWith('.vpcf_c'))
            .map(f => ({ input: f.output, output: f.output + '.scoped.vpcf_c' }));
        fs.writeFileSync(input, model);
        fs.writeFileSync(hostFile, host);
        if (meshPlan) {
          const out = input + '.groups',
            request = input + '.groups.json';
          fs.writeFileSync(
            request,
            JSON.stringify({
              input,
              output: out,
              model: meshPlan.model,
              ...(meshPlan.group ? { group: meshPlan.group } : {}),
              ...(Object.keys(meshPlan.bodygroups).length ? { bodygroups: meshPlan.bodygroups } : {})
            })
          );
          await builder.run(executable, ['--model-mesh-groups', request], { cwd: builder.root });
          fs.copyFileSync(out, input);
        }
        const meshes = {};
        for (const [name, bytes] of authored.files)
          if (name.endsWith('.vmesh_c')) {
            const file = path.join(dir, 'mesh-' + Object.keys(meshes).length + '.vmesh_c');
            fs.writeFileSync(file, bytes);
            meshes[plain(name)] = file;
          }
        const manifest = path.join(dir, 'scope.json');
        fs.writeFileSync(
          manifest,
          JSON.stringify({ input, output: modelOutput, hitboxSet, report, particles, meshes, snowball:snowball(row,effect),morphBody:followSelf, wearableEthereal:!!effect.wearableEthereal })
        );
        try {
          await builder.run(executable, ['--item-hitbox-scope', manifest], { cwd: builder.root, timeout: 240000 });
        } catch (error) {
          throw new Error(
            'Область эффекта: ' +
              (row.hero.name ?? row.hero.id) +
              ' → ' +
              (row.item.name ?? row.item.id ?? row.item.slot) +
              ' → ' +
              (effect.name ?? effect.id) +
              '; ' +
              error.message,
            { cause: error }
          );
        }
        const result = JSON.parse(fs.readFileSync(report));
        if (effect.wearableEthereal && !result.applied) throw Error('No visible item surface for ' + (effect.name ?? effect.id) + ' on ' + (row.item.name ?? row.item.id));
        if (result.version !== 2 || typeof result.applied !== 'boolean' || result.hitboxSet !== hitboxSet)
          throw Error('Патчер не подтвердил область эффекта');
        if (snowball(row,effect) && (!result.applied || result.bones?.join()!=='frostivus_leg_chain_5')) throw Error('Winter effect: missing Snowbeast ball binding');
        if (!result.applied) {
          effects.push(effect);
          if (result.reason === 'no-visible-geometry')
            reports.push({ heroId: row.hero.id, itemId: row.item.id, effectId: effect.id, ...result });
          continue;
        }
        if (
          !Number.isInteger(result.pointCount) ||
          result.pointCount <= 0 ||
          !Array.isArray(result.bones) ||
          !result.bones.length
        )
          throw Error('Пустая область эффекта');
        if(body && surface === row.hero.model && !row.hero.isPersona && !result.bones.some(b=>/^spine/i.test(b)))throw Error('Morphling surface missing torso');
        const pending = files.map(f => [
          f.name,
          fs.readFileSync(f.name.endsWith('.vpcf_c') ? f.output + '.scoped.vpcf_c' : f.output)
        ]);
        pending.push([compiled(surface), fs.readFileSync(modelOutput)]);
        for (const [n, b] of pending) clones.set(n, b);
        effects.push({ ...effect, particle: paths[plain(compiled(effect.particle))],
          ...(snowball(row,effect) ? { snowballOnly: true } : {}) });
        reports.push({ heroId: row.hero.id, itemId: row.item.id, effectId: effect.id, ...result });
      }
      choices.push({ ...row, effects, effect: effects[0] ?? row.effect });
    }
    const scoped = Object.create(builder),
      store = Object.create(builder.store);
    scoped.itemEffectsScoped = true;
    scoped.itemEffectScopeReports = reports;
    scoped.itemEffectScopedModels = new Map([...clones].filter(([name]) => name.endsWith('.vmdl_c')));
    store.read = n => clones.get(compiled(n)) ?? builder.store.read(n);
    store.has = n =>
      clones.has(compiled(n)) ||
      (typeof builder.store.has === 'function' ? builder.store.has(n) : !!builder.store.read(n));
    store.closure = (roots, extra = new Map()) => builder.store.closure(roots, new Map([...clones, ...extra]));
    scoped.store = store;
    return { builder: scoped, choices };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
