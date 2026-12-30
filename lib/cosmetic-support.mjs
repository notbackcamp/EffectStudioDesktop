import { personaItemAllowed } from './personas.mjs';
import { replacementTarget } from './replacement.mjs';

// The same validator drives the native builder and the desktop catalog. No
// unsupported item is made installable merely by exposing it in the panel.
export function defaultCosmetic(hero, slot) {
  if (slot === 'hero_base')
    return {
      id: 'default:hero_base', name: 'База героя', slot, model: hero.model,
      replacesModel: hero.model, isDefault: true
    };
  if (Object.hasOwn(hero.defaultSlotModels ?? {}, slot ?? ''))
    return {
      ...hero.items.find(i => i.isDefault && i.slot === slot),
      id: 'default:' + slot, name: 'Базовый предмет', slot,
      model: hero.defaultSlotModels[slot], isDefault: true,
      ...(hero.entitySlots?.[slot] ? { setEntity: true, entityKind: hero.entitySlots[slot].kind } : {})
    };
  if (hero.mergeSlots?.[slot])
    return {
      id: 'default:' + slot, name: 'Базовый предмет', slot, model: hero.model,
      replacesModel: hero.model, isDefault: true, mergeDefault: true
    };
  return null;
}
export function cosmeticProblem(hero, item) {
  if (!hero) return 'Герой отсутствует в текущем каталоге';
  if (!item) return 'Предмет или базовая модель слота отсутствуют в текущем каталоге';
  if (hero.isPersona && !personaItemAllowed(hero, item)) return 'Предмет не принадлежит выбранной личности';
  if (item.styleUnsupported) return item.styleUnsupported;
  if (item.specialKind) return item.previewUnsupported || 'Для этого особого предмета требуется отдельный режим арканы или персоны';
  if (item.previewUnsupported) return item.previewUnsupported;
  if (!item.arcanaCompanion && !item.requiresDrowArcana &&
      !personaItemAllowed(hero, item) && /arcana|persona/i.test(item.slot + ' ' + item.model))
    return 'Модель арканы или персоны не поддерживается как обычный предмет';
  try {
    replacementTarget(hero, item);
    return null;
  } catch (error) {
    return error.message;
  }
}
export function cosmeticError(hero, item, { heroId, itemId, slot }, reason) {
  const name = item?.name || itemId || 'Базовый предмет';
  const id = itemId || item?.id;
  return new Error((hero?.name || heroId || 'Неизвестный герой') + ' · ' + name +
    (slot || item?.slot ? ' · ' + (slot || item?.slot) : '') +
    (id && id !== name ? ' [' + id + ']' : '') + ': ' + reason);
}
const projections = new WeakMap();
export function desktopCosmeticHeroes(catalog) {
  if (projections.has(catalog)) return projections.get(catalog);
  const heroes = catalog.heroes.map(hero => {
    const slots = new Set(hero.items.filter(i => i.slot).map(i => i.slot));
    const defaultCosmeticUnsupported = {};
    for (const slot of slots) {
      const problem = cosmeticProblem(hero, defaultCosmetic(hero, slot));
      if (problem) defaultCosmeticUnsupported[slot] = problem;
    }
    const items = hero.items.map(item => {
      const problem = cosmeticProblem(hero, item);
      return problem ? { ...item, cosmeticUnsupported: problem } : item;
    });
    return { ...hero, items, defaultCosmeticUnsupported };
  });
  projections.set(catalog, heroes);
  return heroes;
}
