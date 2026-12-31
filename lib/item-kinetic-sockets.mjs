import { kineticCandidates } from './kinetic-catalog.mjs';
import { kineticGemDefinitions } from './kinetic-gem-definitions.mjs';
import { kineticChoiceGroups } from '../public/kinetic-gems.mjs';

const genuine = new Set(kineticGemDefinitions.filter(g => !g.disabled).map(g => g.id));

// The socket belongs to a wearable in saved loadouts. Dota applies its activity
// on the hero, so collapse sockets into exactly one internal stance per hero.
// Never copy a visual-effect selection onto a synthetic stance.
export function expandItemKinetics(builder, rows) {
  const sockets = new Map();
  for (const row of rows) {
    if (row.kineticGemId == null) continue;
    if (row.arcana || row.stanceId != null || (!row.itemId && !row.slot) ||
        !genuine.has(row.kineticGemId)) throw Error('Unavailable item kinetic gem');
    const {hero,item} = builder.cosmeticChoice(row.heroId,row.itemId,row.slot,row.styleId);
    if (hero.isPersona || item.setEntity || item.specialKind || item.slot === 'hero_base' ||
        hero.entitySlots?.[item.slot]) throw Error('Kinetic gems require a hero wearable');
    if (!sockets.has(hero.id)) sockets.set(hero.id,{hero,ids:new Set()});
    sockets.get(hero.id).ids.add(row.kineticGemId);
  }
  const result = rows.filter(r => r.stanceId == null || !sockets.has(r.heroId));
  for (const [heroId,{hero,ids}] of sockets) {
    const legacy = rows.filter(r => r.heroId===heroId && r.stanceId!=null);
    if (legacy.length>1) throw Error('Duplicate stance slot');
    const old = legacy[0]?.stanceId;
    const selected = typeof old === 'string' ? {ids:[old]} : old ?? {ids:[]};
    if (!Array.isArray(selected.ids) || new Set(selected.ids).size!==selected.ids.length)
      throw Error('Invalid kinetic gem selection');
    const entries = [...new Set([...selected.ids,...ids])];
    const catalog = builder.kineticChoices?.get(heroId) ?? kineticCandidates(hero,builder);
    const options = entries.map(id => {
      const o=catalog.find(g=>g.id===id && g.available!==false);
      if (!o) throw Error('Unavailable kinetic gem for '+heroId+': '+id);
      return o;
    });
    const items = rows.filter(r=>r.heroId===heroId && !r.arcana && r.stanceId==null && (r.itemId||r.slot))
      .map(r=>builder.cosmeticChoice(heroId,r.itemId,r.slot,r.styleId).item);
    const priorities={...selected.priorities};
    for (const [action, choices] of kineticChoiceGroups(options,items)) {
      if (choices.length<2 || choices.some(c=>c.id===priorities[action])) continue;
      const gems=choices.filter(c=>!c.id.startsWith('item:'));
      if (gems.length===1) priorities[action]=gems[0].id;
      else if(gems.length>1) throw Error('Kinetic gem conflict: '+gems.map(g=>g.name).join(' / ')+' ('+action+'). Select only one or set an explicit priority.');
    }
    result.push({heroId,stanceId:{ids:entries,priorities}});
  }
  return result;
}
