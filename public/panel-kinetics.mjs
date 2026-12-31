import { kineticGroups, kineticPriorityLabel } from './kinetic-gems.mjs';
import { itemUnsupported } from './desktop-support.mjs';
import { effectRow, serializePanelEffect } from './panel-effect-options.mjs';

const validId = id => typeof id === 'string' && /^kinetic-\d+$/.test(id);
export function kineticSlotAvailable(hero, slot, item) {
  if (!hero?.hasKineticGems || hero.isPersona || hero.entitySlots?.[slot] ||
      /^(?:ability|summon|taunt|persona_selector|costume|hero_base)/i.test(slot)) return false;
  if (item?.isDefault && hero.defaultCosmeticUnsupported?.[slot]) return false;
  if (item) return !item.setEntity && !item.entityKind && !itemUnsupported(item);
  return Boolean(hero.defaultSlotModels?.[slot] && !hero.defaultCosmeticUnsupported?.[slot]);
}
export function kineticOptions(options) {
  return (options ?? []).filter(o => validId(o.id) && o.available === true).map(o => ({
    ...o, name: (o.name || o.id).replace(/^(?:Кинетический|Kinetic):\s*/i,'')
  }));
}
export function kineticSummary(option) {
  const labels = [...new Set([...kineticGroups([option]).keys()].map(kineticPriorityLabel))];
  if (!labels.length && option.native?.particles?.length) labels.push('Эффект способности');
  return labels;
}
export function kineticCatalog(fetchStances) {
  const cache = new Map();
  return id => {
    if (!cache.has(id)) {
      const task = Promise.resolve().then(() => fetchStances(id))
        .then(response => kineticOptions(response.options))
        .catch(error => { cache.delete(id); throw error; });
      cache.set(id,task);
    }
    return cache.get(id);
  };
}
export function withKinetic(row, gem) {
  const { kineticGemId, kineticGemName, ...rest } = row;
  return gem && validId(gem.id) ? { ...rest, kineticGemId: gem.id, kineticGemName: gem.name } : rest;
}
export function replaceWearable(row, item, selectedId) {
  // A socket is attached to its item; an unrelated replacement must not inherit it.
  const same = (row.itemId || null) === (selectedId || null);
  return { ...(same ? row : {}), itemId:selectedId || undefined,
    ...(item?.effects?.includes(row.effectId) ? effectRow({id:row.effectId},row.effectColor) : effectRow(null)) };
}
export function serializeWearable(row) {
  const gem = validId(row.kineticGemId);
  if (!row.itemId && !row.effectId && !gem) return null;
  return { itemId:row.itemId || null, ...serializePanelEffect(row), ...(gem && {kineticGemId:row.kineticGemId}) };
}
