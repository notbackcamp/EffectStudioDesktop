export function itemUnsupported(item) {
  if (!item) return 'Предмет отсутствует в текущем каталоге';
  return item.cosmeticUnsupported || item.previewUnsupported || item.styleUnsupported ||
    (item.specialKind ? 'Особый предмет недоступен как обычная косметика' : null);
}
export function setUnsupported(hero, set, ignoredSlots = []) {
  for (const part of set.items ?? []) {
    const item = hero.items.find(i => i.id === part.itemId);
    if (item && ignoredSlots.includes(item.slot)) continue;
    const reason = itemUnsupported(item);
    if (reason) return (item?.name ?? part.itemId) + ': ' + reason;
  }
  return null;
}
export function migrateLegacySlots(state, heroes) {
  const rows = state?.gear?.drow_ranger;
  const old = rows?.Legs;
  if (!old || rows.legs) return;
  const item = heroes.find(h => h.id === 'drow_ranger')?.items.find(i => i.id === old.itemId);
  if (item?.slot === 'legs') {
    rows.legs = old;
    delete rows.Legs;
  }
}
export function desktopBuildIssues(data, rows, arcTitle) {
  const issues = [];
  for (const row of rows.selections) {
    const hero = data.heroes.find(h => h.id === row.heroId);
    const item = hero?.items.find(i => i.id === row.itemId);
    const label = (hero?.name ?? row.heroId) + ' · ' +
      (row.arcana ? (arcTitle(row.heroId) ?? 'Аркана') : (item?.name ?? row.itemId ?? row.slot)) +
      (row.itemId ? ' [' + row.itemId + ']' : '');
    let reason;
    if (!hero) reason = 'Герой отсутствует в текущем каталоге';
    else if (row.arcana) {
      if (!arcTitle(row.heroId) || data.arcanas?.[row.heroId] === false) reason = 'Аркана недоступна';
    } else if (row.itemId) {
      reason = itemUnsupported(item);
      if (!reason && item.slot !== row.slot) reason = 'Слот предмета изменился: ' + item.slot;
    } else reason = hero.defaultCosmeticUnsupported?.[row.slot];
    if (!reason)
      for (const id of row.effectIds ?? []) {
        const effect = data.effects?.find(e => e.id === id);
        if (!effect || effect.available === false ||
            (item && !item.isDefault && !item.setEntity && !item.effects?.includes(id))) {
          reason = 'Эффект недоступен для этого предмета: ' + (effect?.name ?? id);
          break;
        }
      }
    if (reason) issues.push({ kind: 'hero', label, reason, row });
  }
  for (const row of rows.cosmetics) {
    const item = data.world.items.find(i => i.id === row.id);
    const style = item?.styles?.find(s => String(s.id) === String(row.styleId));
    let reason;
    if (!item?.available) reason = item?.reason || 'Косметика отсутствует или недоступна';
    else if (item.styles?.length && !style) reason = 'Стиль отсутствует в текущем каталоге';
    else if (style?.available === false) reason = style.reason || 'Стиль недоступен';
    if (reason) issues.push({ kind: 'global', label: (item?.name ?? row.id) + ' [' + row.id + ']', reason, row });
  }
  return issues;
}
