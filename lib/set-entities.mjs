import { itemStyleDefinitions, styleItem, attachStyleOptions } from './item-styles.mjs';
import path from 'node:path';
import { parseKv1, itemProperty } from './default-loadout.mjs';
import { compiled } from './vpk.mjs';
import { itemNativeOverrides } from './native-overrides.mjs';
import { specialWearable } from './wearable-kind.mjs';

export function readUnitDefinitions(store) {
  const units = {},
    seen = new Set();
  function read(name) {
    if (seen.has(name) || !name.startsWith('scripts/npc/')) return;
    seen.add(name);
    const bytes = store.read(name);
    if (!bytes) return;
    const text = bytes.toString('utf8').replace(/^\uFEFF/, ''),
      parsed = parseKv1(text);
    for (const match of text.matchAll(/^\s*#base\s+"([^"]+\.txt)"/gm))
      read(path.posix.normalize(path.posix.join(path.posix.dirname(name), match[1])));
    Object.assign(units, parsed.DOTAUnits ?? parsed.npc_units ?? parsed);
  }
  read('scripts/npc/npc_units.txt');
  return units;
}
function modelModifiers(visuals, style = '0') {
  const result = [];
  function walk(value) {
    if (!value || typeof value !== 'object') return;
    if (value.style !== undefined && String(value.style) !== String(style)) return;
    if (
      ['entity_model', 'hero_model_change'].includes(value.type) &&
      typeof value.asset === 'string' &&
      typeof value.modifier === 'string'
    )
      result.push(value);
    else
      for (const [key, child] of Object.entries(value)) if (!['styles', 'alternate_icons'].includes(key)) walk(child);
  }
  walk(visuals);
  return result;
}
// Three legacy Techies economy rows have no model modifier, but point at the
// original decorative-unit icon. Restore only these well-known matching set
// resources from the mounted game; a missing resource stays unavailable.
const techiesLegacyEntityRows = {
  '6044': ['npc_dota_techies_remote_mine',
    'models/items/techies/crazy_night_of_magic_mines/crazy_night_of_magic_mines.vmdl', 'techies_remote_cart'],
  '9961': ['npc_dota_techies_innate_mine',
    'models/items/techies/ti8_techies_subterranean_sapper_squad_bomb/ti8_techies_subterranean_sapper_squad_bomb.vmdl', 'techies_remote_mine'],
  '12835': ['npc_dota_techies_remote_mine',
    'models/items/techies/frostivus2018_techies_squad_penguins_bomb/frostivus2018_techies_squad_penguins_bomb.vmdl', 'techies_remote_cart']
};
export function techiesLegacyModifier(defId, get) {
  const row = techiesLegacyEntityRows[defId];
  if (!row || get('item_slot') !== 'arms' || String(get('used_by_heroes')?.npc_dota_hero_techies) !== '1' ||
      get('image_inventory') !== 'econ/heroes/techies/' + row[2]) return null;
  return { type: 'entity_model', asset: row[0], modifier: row[1] };
}
function label(hero, slot, kind) {
  const names = {
    lone_druid: { summon: 'Медведь', ability_ultimate: 'Истинная форма' },
    lycan: { summon: 'Волки', ability4: 'Форма волка' },
    beastmaster: { summon: 'Кабан', ability2: 'Ястреб' },
    furion: { ability3: 'Треанты' },
    warlock: { ability_ultimate: 'Голем' },
    visage: { summon: 'Фамильяры' },
    broodmother: { ability1: 'Паучки' },
    clinkz: { summon: 'Скелеты' },
    phoenix: { ability_ultimate: 'Яйцо Supernova' },
    techies: { belt: 'Табличка', arms: 'Тележка / бомба', misc: 'Мина' },
    death_prophet: { ability_ultimate: 'Духи Exorcism' },
    enigma: { ability2: 'Эйдолоны' },
    undying: { ability3: 'Надгробие и зомби', ability4: 'Форма голема' },
    dragon_knight: { shapeshift: 'Форма дракона' }
  };
  return names[hero]?.[slot] ?? (kind === 'form' ? 'Форма героя' : 'Призываемое существо');
}
export function addSetEntities(heroes, game, units, exists, localized = () => null) {
  const byNpc = new Map(heroes.map(h => [h.npcName, h]));
  const tinyDefaultArt = new Map();
  for (const [defId, data] of Object.entries(game?.items ?? {})) {
    if (!data || typeof data !== 'object') continue;
    const get = key => itemProperty(data, key, game.prefabs ?? {}),
      slot = get('item_slot');
    if (slot && String(get('used_by_heroes')?.npc_dota_hero_tiny) === '1' &&
        (String(get('baseitem')) === '1' || String(data.prefab ?? '').split(/\s+/).includes('default_item'))) {
      const inventory = get('image_inventory');
      if (typeof inventory === 'string' && /^econ\/heroes\/tiny\/tiny_0[1-4]\/tiny_0[1-4]$/.test(inventory) &&
          exists('panorama/images/' + inventory + '_png.vtex_c'))
        tinyDefaultArt.set(slot, inventory);
    }
    const swineCompanion = String(defId) === '35989' && slot === 'misc' &&
      String(get('used_by_heroes')?.npc_dota_hero_techies) === '1' &&
      modelModifiers(get('visuals')).some(v => v.asset === 'npc_dota_techies_land_mine' &&
        v.modifier === 'models/items/techies/bigshot/fx_bigshot_mine.vmdl');
    if (
      !slot ||
      get('model_player') ||
      (specialWearable(get) && !swineCompanion) ||
      ['hero_base', 'persona_selector', 'taunt'].includes(slot)
    )
      continue;
    for (const definition of itemStyleDefinitions(get('visuals'))) {
      const mappings = [];
      const modifiers = modelModifiers(get('visuals'), definition.id);
      if (!modifiers.length) {
        const legacy = techiesLegacyModifier(defId, get);
        if (legacy) modifiers.push(legacy);
      }
      for (const modifier of modifiers) {
        const currentBase = modifier.asset.replace(/_\d+$/, '');
        const unitNames =
          modifier.type === 'entity_model'
            ? Object.keys(units).filter(
                name =>
                  name === modifier.asset ||
                  (name.startsWith(modifier.asset) && /^_?\d+$/.test(name.slice(modifier.asset.length))) ||
                  (currentBase !== modifier.asset && name === currentBase)
              )
            : [];
        const tinyVariant = /^npc_dota_hero_tiny_variant_([0-3])$/.exec(modifier.asset);
        const stage = tinyVariant ? 'tiny_0' + (Number(tinyVariant[1]) + 1) : null;
        // Current Tiny growth hosts live below heroes/tiny/. The old flat paths
        // still exist as modular resources, but replacing them alone does not
        // replace the hero at runtime. Prefer the current host when mounted.
        const growthTarget = stage
          ? exists(`models/heroes/tiny/${stage}/${stage}.vmdl_c`)
            ? `models/heroes/tiny/${stage}/${stage}.vmdl`
            : `models/heroes/${stage}/${stage}.vmdl`
          : null;
        const targets = tinyVariant
          ? [growthTarget]
          : modifier.type === 'hero_model_change'
            ? [modifier.asset]
            : unitNames.map(name => units[name]?.Model).filter(Boolean);
        for (let target of targets)
          try {
            target = compiled(target);
            const source = compiled(definition.data.model_player ?? modifier.modifier);
            if (
              !target.startsWith('models/') ||
              !exists(target) ||
              !exists(source) ||
              /arcana|persona/i.test(target + ' ' + source)
            )
              continue;
            mappings.push({
              target,
              source,
              kind: tinyVariant ? 'growth' : modifier.type === 'hero_model_change' ? 'form' : 'summon'
            });
          } catch {
            /* Ignore malformed economy resources. */
          }
      }
      if (!mappings.length) continue;
      const replacements = [...new Map(mappings.map(m => [m.target, m])).values()],
        primary = replacements[0];
      for (const [npc, enabled] of Object.entries(get('used_by_heroes') ?? {})) {
        const hero = byNpc.get(npc);
        if (
          !hero ||
          String(enabled) !== '1' ||
          replacements.some(m => m.target === hero.model && !(hero.id === 'tiny' && m.kind === 'growth'))
        )
          continue;
        hero.entitySlots ??= {};
        const previous = hero.entitySlots[slot];
        // An ordinary equipped slot must never become an entity slot.
        if (hero.defaultSlotModels[slot] && !previous) continue;
        // Techies' economy deliberately uses one arms slot for both the
        // old cart and the innate decorative unit. Allow these exact two
        // mounted targets while retaining each item's actual replacement path.
        const techiesArmsTargets = hero.id === 'techies' && slot === 'arms'
          ? ['npc_dota_techies_innate_mine', 'npc_dota_techies_remote_mine']
            .flatMap(n => units[n]?.Model ? [compiled(units[n].Model)] : []).filter(exists)
          : [];
        if (previous && previous.target !== primary.target &&
            !(techiesArmsTargets.includes(previous.target) && techiesArmsTargets.includes(primary.target))) continue;
        const stage =
          hero.id === 'tiny' && primary.kind === 'growth' ? Number(/tiny_0([1-4])/.exec(primary.target)?.[1]) : null;
        const name = stage ? 'Стадия роста · ' + stage : label(hero.id, slot, primary.kind);
        const target = techiesArmsTargets[0] ?? previous?.target ?? primary.target;
        hero.entitySlots[slot] = { name, target, kind: primary.kind };
        hero.defaultSlotModels[slot] = target;
        const native = itemNativeOverrides(get, game, { style: definition.id, skin: definition.data.skin }),
          rawName = get('name') ?? primary.source;
        const skin = modelModifiers(get('visuals'), definition.id).find(m => m.skin !== undefined)?.skin;
        if (skin !== undefined && Number.isInteger(Number(skin)) && Number(skin) >= 0) native.skin = Number(skin);
        hero.items.push(
          styleItem(
            {
              id: 'game-' + defId,
              gameItemId: defId,
              name: localized(get('item_name')) ?? rawName,
              slot,
              model: primary.source,
              replacesModel: primary.target,
              setEntity: true,
              entityKind: primary.kind,
              entityReplacements: replacements.map(({ source, target }) => ({ source, target })),
              isDefault: String(get('baseitem')) === '1',
              rarity: String(get('item_rarity') ?? 'common').toLowerCase(),
              specialKind: null,
              ...(swineCompanion ? { arcanaCompanion: true, arcanaPart: true } : {}),
              previewUnsupported: null,
              imageInventory: get('image_inventory') ?? null,
              effects: [],
              nativeOverrides: native,
              matchNames: [rawName, get('item_name')].filter(Boolean)
            },
            get,
            game,
            definition,
            localized
          )
        );
      }
    }
  }
  for (const hero of heroes) attachStyleOptions(hero.items);
  for (const hero of heroes)
    for (const [slot, entity] of Object.entries(hero.entitySlots ?? {}))
      if (!hero.items.some(i => i.slot === slot && i.isDefault)) {
        hero.items.push({
          id: 'entity-default-' + slot,
          name: 'Базовый предмет',
          slot,
          model: entity.target,
          replacesModel: entity.target,
          setEntity: true,
          entityKind: entity.kind,
          isDefault: true,
          ...(hero.id === 'tiny' && entity.kind === 'growth' && tinyDefaultArt.has(slot)
            ? { imageInventory: tinyDefaultArt.get(slot) }
            : {}),
          effects: [],
          nativeOverrides: { entries: [], particles: [], unsupported: [], skin: 0 }
        });
      }
  return heroes;
}

// A few regular bundles carry a complete hero body, not a summon and not an
// Arcana. Keep it as a genuine equip slot so its set can be selected as a unit.
export function addOrdinaryHeroBodies(heroes, game, exists, localized = () => null) {
  const byNpc = new Map(heroes.map(h => [h.npcName, h]));
  for (const [defId, data] of Object.entries(game?.items ?? {})) {
    if (!data || typeof data !== 'object') continue;
    const get = key => itemProperty(data, key, game.prefabs ?? {});
    if (get('item_slot') !== 'hero_base' || String(get('baseitem')) === '1' || specialWearable(get)) continue;
    const rawName = get('name') ?? defId;
    for (const style of itemStyleDefinitions(get('visuals'))) {
      const modifiers = modelModifiers(get('visuals'), style.id);
      for (const [npc, enabled] of Object.entries(get('used_by_heroes') ?? {})) {
        const hero = byNpc.get(npc),
          modifier = modifiers.find(v => v.asset === npc && v.type === 'entity_model');
        if (!hero || !modifier || String(enabled) !== '1') continue;
        let model;
        try { model = compiled(modifier.modifier); } catch { continue; }
        if (!model.startsWith('models/items/') || !exists(model) || model === hero.model) continue;
        hero.items.push(styleItem({
          id: 'game-' + defId,
          gameItemId: defId,
          name: localized(get('item_name')) ?? rawName,
          slot: 'hero_base',
          model,
          replacesModel: hero.model,
          previewHiddenGeometry: true,
          ordinaryBodyVariant: true,
          imageInventory: get('image_inventory') ?? null,
          effects: [],
          isDefault: false,
          rarity: String(get('item_rarity') ?? 'common').toLowerCase(),
          nativeOverrides: itemNativeOverrides(get, game, { style: style.id, skin: style.data.skin ?? modifier.skin }),
          matchNames: [rawName, get('item_name')].filter(Boolean)
        }, get, game, style, localized));
      }
    }
  }
  for (const hero of heroes) attachStyleOptions(hero.items);
}
