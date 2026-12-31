// These slots need the original renderable, including its material groups,
// local attachment table and simulation bones. Even a metadata-only merge can
// transfer particle_cfg_list to the hero, which has a different skeleton.
export function slotOwner(hero, item) {
  if (!item?.model || item.mergeTarget || item.setEntity) return null;
  const model = item.model.replace(/_c$/, '');
  const name = [item.name, ...(item.matchNames ?? [])].join(' ').replaceAll('_', ' ');
  if (hero.id === 'terrorblade' && model === 'models/heroes/terrorblade/horns_arcana.vmdl')
    return 'fractal-horns';
  if (hero.id === 'primal_beast') {
    if (model.endsWith('/pb_2022_armor_head.vmdl')) return 'attrition-horn';
    if (model.endsWith('/frostivus_pb_legs.vmdl')) return 'snowbeast-chain';
  }
  // The loadout screen poses these pieces independently. Keep their
  // straps and cloth on the slot skeleton instead of importing extra roots.
  if (hero.id === 'antimage' && !hero.isPersona && !item.isDefault) {
    const labels = [item.name, ...(item.matchNames ?? [])]
      .filter(Boolean).map(s => s.replaceAll('_', ' '));
    if (['armor','belt'].includes(item.slot) &&
        labels.some(s => /\bfervent conscript\b/i.test(s)))
      return 'fervent-' + item.slot;
    if (/^shoulders?$/.test(item.slot) &&
        (labels.some(s => /\b(?:guilt|shoulders?) of the survivor\b/i.test(s)) ||
         /\/god_eater_shoulders?\//.test(model)))
      return 'survivor-shoulders';
  }
  // The chest has already had its duplicate clavicles remapped by applySurvivorRig.
  if (hero.id === 'antimage' && model === 'models/items/antimage/god_eater_armor/god_eater_armor')
    return 'survivor-chest';
  if (hero.id === 'luna' && /golden moonfall/i.test(name)) return 'golden-moonfall';
  if (['magnataur','magnus'].includes(hero.id) && item.slot === 'weapon' &&
      /mallet of the spiral bore/i.test(name)) return 'spiral-bore';
  return null;
}

export function localEmitter(profile) {
  return profile === 'attrition-horn' || profile === 'spiral-bore';
}
