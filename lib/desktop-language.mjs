// Authoritative Valve text from the mounted game; no synthetic Russian names.
const localeCache = new WeakMap();
function decode(bytes) {
  if (!bytes) return '';
  return bytes[0] === 255 && bytes[1] === 254
    ? bytes.subarray(2).toString('utf16le')
    : bytes.toString('utf8').replace(/^\uFEFF/, '');
}
function localeData(store) {
  if (localeCache.has(store)) return localeCache.get(store);
  const tokens = {};
  for (const language of ['english','russian']) {
    const map = new Map();
    for (const file of ['resource/localization/dota_'+language+'.txt','resource/dota_'+language+'.txt']) {
      const text = decode(store.read(file));
      for (const [, token, value] of text.matchAll(/^\s*"((?:npc_dota_hero_[a-z0-9_]+__name_alias|DOTA_STATUE_name_model_[a-z0-9_]+|Unusual\w+|Attrib_Particle\d+))"\s*"([^"\r\n]+)"/gim))
        map.set(token.toLowerCase(), value.trim());
    }
    tokens[language] = map;
  }
  localeCache.set(store,tokens);
  return tokens;
}
export function localizeDesktopHeroes(store, heroes) {
  const tokens = localeData(store);
  return heroes.map(hero => {
    const id = (hero.baseHeroId ?? hero.id).toLowerCase();
    const key = 'npc_dota_hero_' + id + '__name_alias';
    const aliases = [...new Set([tokens.english.get(key),tokens.russian.get(key)]
      .filter(Boolean).flatMap(s => s.split(';').map(x => x.trim())).filter(Boolean))];
    const statue = 'dota_statue_name_model_' + id;
    const en = tokens.english.get(statue), ru = tokens.russian.get(statue);
    const sameName = en?.toLowerCase() === hero.name.toLowerCase();
    return { ...hero, searchAliases: aliases,
      ...(!hero.isPersona && sameName && ru ? { nameRu: ru } : {}) };
  });
}
export function localizeDesktopGems(store, gems) {
  const tokens = localeData(store);
  const names = new Map();
  for (const [key,en] of tokens.english)
    if (key.startsWith('unusual') && tokens.russian.has(key))
      names.set(en,tokens.russian.get(key));
  return gems.map(gem => ({ ...gem, ...(names.has(gem.name) ? {nameRu:names.get(gem.name)} : {}) }));
}
export function localizeDesktopEffects(store,effects) {
  const tokens = localeData(store);
  const names = new Map();
  for (const [key,en] of tokens.english)
    if (key.startsWith('attrib_particle') && tokens.russian.has(key))
      names.set(en,tokens.russian.get(key));
  return effects.map(effect => ({ ...effect, ...(names.has(effect.name) ? {nameRu:names.get(effect.name)} : {}) }));
}
