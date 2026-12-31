export function morphlingArms(hero, slot) {
  return (hero.baseHeroId || hero.id) === 'morphling' && slot === 'arms';
}
