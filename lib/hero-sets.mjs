import { itemProperty } from './default-loadout.mjs';
import { techiesLegacyModifier } from './set-entities.mjs';
const rootId = item => item.styleGroupId ?? item.id;
const selectable = item => !item.isDefault && !item.specialKind && !item.previewUnsupported && !item.styleUnsupported;
const memberIncluded = n => !['0', 'grant_if_unowned'].includes(String(n));
const styleIndex = item => String(item.styleId ?? '0');
const setArtExists = (name, exists) => /^econ\/[a-z0-9_/-]+$/i.test(name ?? '') &&
  exists('panorama/images/' + name.toLowerCase() + '_png.vtex_c');
const styleUnlock = entry => {
  const id = entry?.unlock?.item_def;
  return /^\d+$/.test(id ?? '') ? id : null;
};

// Valve publishes full-set artwork for coordinated styles. A shared unlock
// or actual identical (non-generic) style name can also tie parts together.
// A remaining independent style still gets a set variant, explicitly changing
// only its single part. Never cross-product unrelated styles by numeric ID.
function setStyleRows(set, members, variants, game, exists) {
  const groups = members.map(({ id, data }) => ({
    variants: variants.get(id),
    definitions: itemProperty(data, 'visuals', game.prefabs ?? {})?.styles ?? {}
  }));
  const bases = groups.map(g => g.variants[0]);
  const alternatives = groups.flatMap((g, index) => g.variants.slice(1).map(item => ({
    index, item, unlock: styleUnlock(g.definitions[styleIndex(item)])
  })));
  const ids = [...new Set(alternatives.map(({ item }) => styleIndex(item)))].filter(id => id !== '0');
  const result = [], covered = new Set(), signatures = new Set();
  const add = (rows, key, label, art = set.imageInventory, id = styleIndex(rows[0].item)) => {
    const chosen = [...bases];
    for (const { index, item } of rows) chosen[index] = item;
    const signature = chosen.map(i => i.id).join('|');
    if (signatures.has(signature)) return;
    signatures.add(signature);
    for (const { item } of rows) covered.add(item.id);
    result.push({
      ...set,
      id: set.id + '-style-' + key,
      styleGroupId: set.id,
      styleId: id,
      styleName: label,
      name: set.name + ' · ' + label,
      imageInventory: art,
      items: chosen.map(setPart)
    });
  };
  for (const id of ids.sort((a, b) => Number(a) - Number(b))) {
    const art = set.imageInventory ? set.imageInventory + '_style_' + id : null;
    if (!setArtExists(art, exists)) continue;
    const rows = alternatives.filter(({ item }) => styleIndex(item) === id);
    const distinctUnlocks = new Set(rows.map(r => r.unlock).filter(Boolean));
    if (distinctUnlocks.size > 1) continue;
    const labels = [...new Set(rows.map(({ item }) => item.styleName).filter(Boolean))];
    add(rows, id, labels.length === 1 ? labels[0] : 'Style ' + (Number(id) + 1), art, id);
  }
  const styleNameKey = item => {
    const label = String(item.styleName ?? '').trim().toLowerCase();
    return label && !/^(?:style|default|variant)\s*\d*$/i.test(label) ? label : null;
  };
  for (const [prefix, keyOf] of [['unlock', r => r.unlock], ['shared', r => styleNameKey(r.item)]]) {
    const linked = new Map();
    for (const row of alternatives.filter(({ item }) => !covered.has(item.id))) {
      const key = keyOf(row);
      if (!key) continue;
      if (!linked.has(key)) linked.set(key, []);
      linked.get(key).push(row);
    }
    for (const rows of linked.values()) {
      if (rows.length < 2 || new Set(rows.map(r => r.index)).size !== rows.length ||
          new Set(rows.map(r => r.unlock).filter(Boolean)).size > 1) continue;
      const { item } = rows[0],
        id = styleIndex(item),
        key = result.some(r => r.id === set.id + '-style-' + id) ? prefix + '-' + item.gameItemId + '-' + id : id;
      add(rows, key, item.styleName ?? ('Style ' + (Number(id) + 1)));
    }
  }
  for (const row of alternatives.filter(({ item }) => !covered.has(item.id))) {
    const { item } = row;
    add([row], item.gameItemId + '-' + styleIndex(item),
      (item.baseName ?? item.name) + ': ' + (item.styleName ?? ('Style ' + (Number(styleIndex(item)) + 1))));
  }
  return result;
}
const setPart = item => ({
  itemId: item.id,
  gameItemId: item.gameItemId,
  model: item.model,
  ...(item.styleId != null ? { styleId: item.styleId } : {})
});

export function addHeroSets(heroes, game, localized = () => null, exists = () => false) {
  const byId = new Map(Object.entries(game?.items ?? {})),
    byName = new Map(
      [...byId].filter(([, d]) => d && typeof d === 'object' && d.name).map(([id, d]) => [d.name, { id, data: d }])
    );
  function expand(ref, seen = new Set()) {
    const row = byId.has(ref) ? { id: ref, data: byId.get(ref) } : byName.get(ref);
    if (!row || seen.has(row.id)) return [{ missing: true }];
    const next = new Set(seen);
    next.add(row.id);
    const bundle = itemProperty(row.data, 'bundle', game.prefabs ?? {});
    return bundle
      ? Object.entries(bundle)
          .filter(([, n]) => memberIncluded(n))
          .flatMap(([name]) => expand(name, next))
      : [row];
  }
  const definitions = [];
  const usedBundles = new Set();
  for (const [id, set] of Object.entries(game?.item_sets ?? {})) {
    const bundle = byName.get(set.store_bundle),
      members = [
        ...Object.entries(set.items ?? {})
          .filter(([, n]) => memberIncluded(n))
          .flatMap(([name]) => expand(name)),
        ...(bundle ? expand(bundle.id) : [])
      ];
    if (bundle) usedBundles.add(bundle.id);
    definitions.push({
      id: 'set-' + id,
      name: localized(set.name) ?? bundle?.data.name ?? id.replaceAll('_', ' '),
      imageInventory: set.portrait_image ?? bundle?.data.image_inventory ?? null,
      members
    });
  }
  for (const [id, data] of byId) {
    if (!data || typeof data !== 'object' || usedBundles.has(id) || !itemProperty(data, 'bundle', game.prefabs ?? {}))
      continue;
    definitions.push({
      id: 'bundle-' + id,
      name: localized(data.item_name) ?? data.name ?? id,
      imageInventory: data.image_inventory ?? null,
      members: expand(id)
    });
  }
  for (const hero of heroes) {
    const available = new Map(), variants = new Map();
    for (const item of hero.items.filter(selectable)) {
      const id = String(item.gameItemId ?? '');
      if (!id) continue;
      if (!variants.has(id)) variants.set(id, []);
      variants.get(id).push(item);
    }
    for (const [id, rows] of variants) {
      rows.sort((a, b) => Number(styleIndex(a)) - Number(styleIndex(b)));
      available.set(id, rows[0]);
    }
    const sets = [],
      seen = new Set();
    for (const definition of definitions) {
      if (definition.members.some(row => row.missing)) continue;
      const members = [
        ...new Map(
          definition.members
            .filter(
              ({ data }) => String(itemProperty(data, 'used_by_heroes', game.prefabs ?? {})?.[hero.npcName]) === '1'
            )
            .map(row => [row.id, row])
        ).values()
      ];
      const intergalactic = hero.id === 'earthshaker' && definition.id === 'set-intergalactic_orbliterator' &&
        members.some(row => row.id === '12692') && ['34308', '34309', '34310', '34311'].every(id => members.some(row => row.id === id));
      const swine = hero.id === 'techies' && definition.id === 'set-swine_of_the_sunken_galley_set' &&
        members.some(row => row.id === '6879') && ['7011', '6908', '6911', '7009', '6946', '35989'].every(id => members.some(row => row.id === id));
      const wearable = members.filter(({ id, data }) => {
        // Planetfall is a real Arcana carrier, not another cosmetic body row.
        if ((intergalactic && id === '12692') || (swine && id === '6879')) return false;
        const get = key => itemProperty(data, key, game.prefabs ?? {});
        // An automaton wears the parts of an ordinary set that its slots take.
        if (hero.personaSlotAccess?.length && !available.has(id)) return false;
        return (
          get('item_slot') !== 'persona_selector' &&
          (get('model_player') || available.get(id)?.setEntity || (hero.id === 'techies' && techiesLegacyModifier(id, get)) ||
            (get('item_slot') &&
              Object.values(get('visuals') ?? {}).some(
                v => v && typeof v === 'object' && ['entity_model', 'hero_model_change'].includes(v.type)
              )))
        );
      });
      if (wearable.length < 2 || wearable.some(row => !available.has(row.id))) continue;
      const items = wearable.map(row => available.get(row.id)),
        slots = items.map(i => i.slot);
      if (new Set(slots).size !== slots.length) continue;
      const signature = items.map(rootId).sort().join('|');
      if (seen.has(signature)) continue;
      seen.add(signature);
      const set = {
        id: definition.id,
        name: definition.name,
        imageInventory: definition.imageInventory,
        items: items.map(setPart),
        itemCount: items.length
      };
      if (intergalactic) {
        if (!exists('models/items/earthshaker/earthshaker_arcana/earthshaker_arcana.vmdl_c')) continue;
        // Planetfall maps the four ordinary wearables to actual Arcana refits;
        // their authored mesh groups depend on the selected Planetfall style.
        const parts = set.items;
        sets.push({ ...set, items: parts, rarity: 'arcana', arcana: { style: 0 } });
        const styleArt = set.imageInventory + '_style_1';
        if (setArtExists(styleArt, exists)) sets.push({
          ...set,
          id: set.id + '-style-1',
          styleGroupId: set.id,
          styleId: '1',
          styleName: 'Style 2',
          name: set.name + ' · Style 2',
          items: parts,
          imageInventory: styleArt,
          rarity: 'arcana',
          arcana: { style: 1 }
        });
      } else if (swine) {
        // The cart is the Arcana carrier. Preserve the supported Arcana
        // preparation and add all six independently authored companions.
        sets.push({ ...set, rarity: 'arcana', arcana: {
          mode: 'base', color: [255, 175, 0], customColor: true, voice: 'arcana'
        } });
      } else {
        const styles = setStyleRows(set, wearable, variants, game, exists);
        sets.push(styles.length ? { ...set, styleId: '0', styleGroupId: set.id } : set, ...styles);
      }
    }
    hero.sets = sets.sort((a, b) => a.name.localeCompare(b.name));
  }
  return heroes;
}

export function finalizeHeroSets(hero) {
  hero.sets = (hero.sets ?? []).flatMap(set => {
    const rows = set.items.map(row => {
      const item =
        hero.items.find(i => i.id === row.itemId) ??
        hero.items.find(
          i =>
            !i.isDefault &&
            (row.styleId == null || styleIndex(i) === String(row.styleId)) &&
            ((row.gameItemId && i.gameItemId === row.gameItemId) || (row.model && i.model === row.model))
        );
      return item && !item.specialKind && !item.previewUnsupported && !item.styleUnsupported
        ? { itemId: item.id }
        : null;
    });
    return rows.every(Boolean) &&
      new Set(rows.map(r => hero.items.find(i => i.id === r.itemId).slot)).size === rows.length
      ? [{ ...set, items: rows }]
      : [];
  });
  return hero;
}
