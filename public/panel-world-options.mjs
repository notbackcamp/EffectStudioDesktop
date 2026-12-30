import { effectRow, serializePanelEffect, validEffectColor } from './panel-effect-options.mjs';

const find = (items, id) => items.find(i => i.id === id);
const firstStyle = row => row.styles?.find(s => s.available)?.id ?? row.styleId ?? '0';

// A legacy separate attack is converted only when the mounted catalog proves
// a link to a real emblem. Standalone saved attacks remain visible and usable
// until the user chooses another emblem, but are never marketed as rings.
export function migrateWorldSelections(state, items) {
  const globals = (state.globals ??= {});
  const legacy = globals.emblem_attack;
  if (!legacy) return;
  const existing = find(items, globals.emblem?.id);
  if (!globals.emblem) {
    const emblem = items.find(i => i.category === 'emblem' && i.available && i.emblemAttackId === legacy.id);
    const attack = find(items, legacy.id);
    if (emblem) globals.emblem = { id: emblem.id, styleId: firstStyle(emblem) };
    else if (attack?.category === 'emblem_attack') globals.emblem = { id: attack.id, styleId: '0' };
  }
  // Existing real emblem remains authoritative, even if an old preset chose
  // a different attack separately. Preserve the old color only on the same pair.
  const selected = existing ?? find(items, globals.emblem?.id);
  if (selected && (selected.emblemAttackId === legacy.id || selected.id === legacy.id) && validEffectColor(legacy.color))
    globals.emblem.attackColor = [...legacy.color];
  delete globals.emblem_attack;
}
export function emblemPanelItems(items, current) {
  const emblems = items.filter(i => i.category === 'emblem');
  const standalone = find(items, current?.id);
  if (standalone?.category === 'emblem_attack')
    emblems.push({ ...standalone, category: 'emblem', legacyAttack: true });
  return emblems;
}
export function defaultWard(items) {
  return items.find(i => i.category === 'ward' && i.isDefaultWard && i.available);
}
export function pickWorldItem(globals, category, item, items) {
  const previous = globals[category];
  if (item) {
    const next = { id: item.source, styleId: item.styleId };
    if (category === 'ward' && previous?.effectId)
      Object.assign(next, effectRow({ id: previous.effectId }, previous.effectColor));
    if (category === 'emblem' && previous?.id === next.id && validEffectColor(previous.attackColor))
      next.attackColor = [...previous.attackColor];
    globals[category] = next;
  } else if (category === 'ward' && previous?.effectId && defaultWard(items)) {
    const base = defaultWard(items);
    globals.ward = { id: base.id, styleId: firstStyle(base), ...effectRow({ id: previous.effectId }, previous.effectColor) };
  } else delete globals[category];
}
export function pickWardEffect(globals, items, effect, color) {
  let ward = globals.ward;
  if (!ward && effect) {
    const base = defaultWard(items);
    if (!base) return;
    ward = globals.ward = { id: base.id, styleId: firstStyle(base) };
  }
  if (!ward) return;
  Object.assign(ward, effectRow(effect, color));
  if (!effect && find(items, ward.id)?.isDefaultWard) delete globals.ward;
}
export function serializeWorldSelections(globals, items) {
  const rows = [];
  for (const [k, s] of Object.entries(globals)) {
    if (k === 'emblem_attack' || (k === 'terrain' && globals.weather)) continue;
    const item = find(items, s.id);
    if (k === 'ward' && item?.isDefaultWard && !s.effectId) continue;
    const row = {
      id: s.id,
      styleId: s.styleId || '0',
      heroIds: [],
      ...serializePanelEffect(s),
      terrainId: k === 'weather' ? globals.terrain?.id || items.find(i => i.category === 'terrain' && i.available)?.id : null
    };
    if (k !== 'emblem') {
      rows.push(row);
      continue;
    }
    if (item?.category === 'emblem_attack') {
      // Old standalone attack preset.
      if (validEffectColor(s.attackColor)) row.color = [...s.attackColor];
      rows.push(row);
      continue;
    }
    rows.push(row);
    const attack = find(items, item?.emblemAttackId);
    if (attack?.category === 'emblem_attack' && attack.available) {
      rows.push({
        id: attack.id,
        styleId: '0',
        heroIds: [],
        effectIds: [],
        terrainId: null,
        ...(validEffectColor(s.attackColor) ? { color: [...s.attackColor] } : {})
      });
    }
  }
  return rows;
}
