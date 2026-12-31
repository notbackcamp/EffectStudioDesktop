import { setUnsupported } from './desktop-support.mjs';
import { arcanaStyleIds, arcanaStyleName, arcanaOccupiedSlots } from './expanded-arcana-definitions.mjs';

export const isArcanaSet = id => typeof id === 'string' && id.startsWith('arc-set:');
// These legacy entries are expanded to match the variants of their own Arcana.
const syntheticVariants = new Set([
  'drow-dread-retribution', 'drow-sepulchral-stalker', 'windrunner-fluttering-breeze-arcana'
]);
const catalogArcanaSet = (hero, id) => hero.sets?.find(s => s.id === id && s.arcana);
const techiesSwine = (hero, set) => hero.id === 'techies' && set?.id === 'set-swine_of_the_sunken_galley_set' && set.arcana?.mode === 'base';

export function baseSets(hero, definition, gemName, current, available = true) {
  const ordinary = [], special = [];
  for (const set of hero.sets ?? []) {
    if (set.arcana && syntheticVariants.has(set.id)) continue;
    const problem = setUnsupported(hero, set, set.arcana && definition ? arcanaOccupiedSlots(definition) : []);
    ordinary.push({
      ...set,
      ...(set.arcana ? { rarity: 'arcana' } : {}),
      ...(techiesSwine(hero, set) && Array.isArray(current?.color)
        ? { arcana: structuredClone({ ...set.arcana, ...current }) } : {}),
      src: '/panel-art?hero=' + encodeURIComponent(hero.id) + '&kind=icon&set=' + encodeURIComponent(set.id),
      disabled: set.unavailable || set.available === false ||
        Boolean(set.arcana && !available) ||
        Boolean(problem),
      reason: set.reason || problem
    });
  }
  if ((!definition && !gemName) || ordinary.some(set => techiesSwine(hero, set))) return ordinary;
  const variants = [{ key: 'main', name: definition?.name ?? gemName, items: [] }];
  for (const set of hero.sets ?? []) {
    if (!set.arcana || !syntheticVariants.has(set.id)) continue;
    if (hero.id === 'drow_ranger' && set.arcana.weaponId === '37144') continue;
    variants.push({ ...set, key: hero.id === 'windrunner' ? 'breeze' : 'stalker' });
  }
  for (const variant of variants) {
    for (const style of definition ? arcanaStyleIds(definition) : [0]) {
      const arcana = { ...(variant.arcana ?? {}), style };
      if (hero.id === 'drow_ranger') arcana.weaponId ??= '37144';
      if (hero.id === 'rubick') arcana.stolenEffects = !!current?.stolenEffects;
      const gem = current?.color ? structuredClone(current) : {
        mode: 'base',
        color: hero.id === 'techies' ? [255, 175, 0] : [255, 60, 40],
        ...(hero.id === 'techies' ? { customColor: true, voice: 'arcana' } : {})
      };
      const styles = definition?.styles.length ?? 1;
      const label = styles > 1 ? arcanaStyleName(definition, style).replace(/^.* · Style (\d+)$/, 'Стиль $1') : '';
      const suffix = label && label !== variant.name ? ' · ' + label : '';
      const problem = setUnsupported(hero, variant, definition ? arcanaOccupiedSlots(definition) : []);
      special.push({
        id: 'arc-set:' + variant.key + ':' + style,
        name: variant.name + suffix,
        rarity: 'arcana',
        arcana: definition ? arcana : gem,
        items: variant.items,
        disabled: !available || Boolean(problem),
        reason: problem || (!available ? 'Аркана недоступна' : null),
        src: '/panel-art?hero=' + hero.id + '&kind=arcana-set&style=' + style + '&variant=' + variant.key
      });
    }
  }
  return [...special, ...ordinary];
}

// The native builder adds the matching arcana companion models for the selected style.
// Explicitly selecting their ordinary variants here would override those models.
export function equipSet(hero, previous, set) {
  const next = {};
  if (set?.arcana) next.arcana = structuredClone(set.arcana);
  else if (previous.arcana && !isArcanaSet(previous.sets) && !catalogArcanaSet(hero, previous.sets))
    next.arcana = previous.arcana;
  if (!set) return next;
  next.sets = set.id;
  for (const part of set.items) {
    const item = hero.items.find(i => i.id === part.itemId);
    if (!item || (hero.id === 'drow_ranger' && next.arcana && item.slot === 'weapon')) continue;
    const old = previous[item.slot];
    next[item.slot] = old?.kineticGemId && old.itemId === item.id ? { ...old } : { itemId: item.id };
  }
  return next;
}

export function syncSet(hero, gear) {
  if (!isArcanaSet(gear.sets)) {
    const catalogSet = catalogArcanaSet(hero, gear.sets), authored = catalogSet?.arcana;
    if (authored && (!gear.arcana || (techiesSwine(hero, catalogSet)
      ? gear.arcana.mode !== authored.mode
      : Object.entries(authored).some(([key, value]) => gear.arcana[key] !== value))))
      delete gear.sets;
    return;
  }
  if (!gear.arcana) {
    if (hero.id === 'drow_ranger') {
      for (const slot of Object.keys(gear)) if (gear[slot]?.itemId) delete gear[slot];
    }
    delete gear.sets;
    return;
  }
  const key = gear.sets.split(':')[1];
  if (hero.id === 'drow_ranger' && (key === 'stalker') !== (gear.arcana.weaponId === '34594')) {
    delete gear.sets;
    return;
  }
  gear.sets = 'arc-set:' + key + ':' + (gear.arcana.style ?? 0);
}
