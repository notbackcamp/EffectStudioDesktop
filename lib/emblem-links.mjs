// Item definitions own the cosmetic association, not a guessed event/year
// string or the apparent color. Diretide has four emblems with one event ID;
// their exact item-ID association wins over the generic event-level fallback.
export function linkEmblemAttacks(items, eventById) {
  const emblems = items.filter(row => row.category === 'emblem');
  const attacks = items.filter(row => row.category === 'emblem_attack');
  const validEvent = e => typeof e === 'string' && e !== '' && e !== 'EVENT_ID_NONE';
  for (const emblem of emblems) {
    const exact = attacks.find(row => row.id === emblem.id + ':attack');
    if (exact) {
      if (exact.available) emblem.emblemAttackId = exact.id;
      continue;
    }
    const event = eventById.get(emblem.id);
    if (!validEvent(event) || emblems.filter(row => eventById.get(row.id) === event).length !== 1) continue;
    const sameEvent = attacks.filter(row => eventById.get(row.id.replace(/:attack$/, '')) === event);
    if (sameEvent.length === 1 && sameEvent[0].available) emblem.emblemAttackId = sameEvent[0].id;
  }
  return items;
}
