import { compiled } from './vpk.mjs';
import { itemNativeOverrides } from './native-overrides.mjs';
import { standaloneArcanaCompanion } from './wearable-kind.mjs';
export function itemStyleDefinitions(visuals) {
  const entries = Object.entries(visuals?.styles ?? {}).filter(
    ([id, value]) => /^\d+$/.test(id) && value && typeof value === 'object' && !value.auto_style_rule
  );
  return entries.length
    ? entries.map(([id, data]) => ({ id, data })).sort((a, b) => Number(a.id) - Number(b.id))
    : [{ id: '0', data: {} }];
}
export function attachStyleOptions(items) {
  const groups = new Map();
  for (const item of items)
    if (item.styleGroupId) {
      const list = groups.get(item.styleGroupId) ?? [];
      list.push(item);
      groups.set(item.styleGroupId, list);
    }
  for (const rows of groups.values()) {
    const options = rows.map(i => ({
      id: i.id,
      styleId: i.styleId,
      name: i.styleName,
      available: !i.styleUnsupported
    }));
    for (const item of rows) item.styleOptions = options;
  }
  return items;
}
export function styleItem(item, get, game, definition, localized = () => null) {
  const { id, data } = definition,
    visuals = get('visuals') ?? {},
    hasStyles = Object.keys(visuals.styles ?? {}).length > 0;
  if (!hasStyles) return item;
  const rootId = item.styleGroupId ?? item.id,
    first = itemStyleDefinitions(visuals)[0].id;
  const rawIcon = visuals.alternate_icons?.[String(data.alternate_icon ?? '')]?.icon_path;
  const bodyGroups = Object.entries(data.body_groups ?? {});
  // The old Valve schema describes this item as bracer=1/0, but its
  // compiled model expresses those states with default+extra mesh masks.
  // Default mask 5 already includes both; the other style hides only extra.
  const nishai = String(item.gameItemId) === '14692' &&
    item.model === 'models/items/earthshaker/shaker_chess_knight_arms/shaker_chess_knight_arms.vmdl_c' &&
    bodyGroups.length === 1 && bodyGroups[0][0] === 'bracer' && /^[01]$/.test(bodyGroups[0][1]);
  const styleName =
    localized(data.name) ?? (data.name && !data.name.startsWith('#') ? data.name : 'Style ' + (Number(id) + 1));
  return {
    ...item,
    id: id === first ? rootId : rootId + '-style-' + id,
    styleGroupId: rootId,
    styleId: id,
    styleName,
    baseName: item.baseName ?? item.name,
    name: (item.baseName ?? item.name) + ' · ' + styleName,
    imageInventory: rawIcon ?? item.imageInventory,
    styleBodyGroups: data.body_groups ?? {},
    styleUnsupported: bodyGroups.length && !nishai ? 'Этот стиль пока недоступен' : null,
    ...(nishai && bodyGroups[0][1] === '0' ? { meshGroupName: 'default_@0_#&shaker_chess_knight_arms' } : {}),
    nativeOverrides: itemNativeOverrides(get, game, { style: id, skin: data.skin ?? item.nativeOverrides?.skin })
  };
}
export function expandItemStyles(item, get, game, exists, localized) {
  const rows = [];
  for (const definition of itemStyleDefinitions(get('visuals'))) {
    let model;
    try {
      model = compiled(definition.data.model_player ?? item.model);
    } catch {
      continue;
    }
    if (!exists(model)) continue;
    const styleCompanion = !item.specialKind && standaloneArcanaCompanion(key => key === 'model_player' ? model : get(key));
    rows.push(styleItem({ ...item, model, ...(styleCompanion ? { arcanaCompanion: true, arcanaPart: true } : {}) },
      get, game, definition, localized));
  }
  return attachStyleOptions(rows);
}
export function resolveStyleItem(hero, itemId, styleId = null) {
  const item = hero?.items.find(i => i.id === itemId);
  if (!item || styleId == null) return item;
  const group = item.styleGroupId ?? item.id;
  const selected = hero.items.find(
    i => (i.styleGroupId ?? i.id) === group && String(i.styleId ?? '0') === String(styleId)
  );
  if (!selected) throw new Error('Unavailable item style');
  return selected;
}
