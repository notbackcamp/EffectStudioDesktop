import { nativeOverrides } from './native-overrides.mjs';
// An explicitly selected Valve model override is an existing activity host,
// not a second independent replacement created by the activity patch.
export function nativeHeroActivitySource(choices, model) {
  const sources = new Set(
    choices
      .flatMap(c => [
        ...((c.item.nativeOverrides ?? nativeOverrides(c.item.visuals)).entries ?? []),
        // A selected growth stage is a complete Tiny body. Apply native
        // activity changes on that body instead of treating it as a conflict.
        ...(c.hero?.id === 'tiny' && c.item.entityKind === 'growth' && !c.item.isDefault
          ? (c.item.entityReplacements ?? []).map(row => ({ ...row, type: 'entity_model' }))
          : [])
      ])
      .filter(e => e.target === model && ['model', 'entity_model'].includes(e.type) && e.source.endsWith('.vmdl_c'))
      .map(e => e.source)
  );
  if (sources.size > 1) throw Error('Conflicting hero model replacement: ' + model);
  return [...sources][0];
}
