import { createHash } from 'node:crypto';

// A standalone Phantom Advent weapon and its rigid tracks use the same
// ring0_0 bind pose. Applying the hero's +35 Z offset here would move the
// arc off the blade. Check the original tracks without rewriting them.
const tracks = {
  trace_core_fx: [33, '495cd563c412503f81e8841eecb227a8c9053c8d9238cca1c56c7186fe4004ce'],
  trace_fx_03: [20, 'b3196d8a28119ceafb2b54c804cb0970af0f7c0d2a46d5a6f7fb4119bfcdd60a'],
  glyph_fx_01: [149, '3e972eb843c1fd7f907c7f08f79c820a11396325bc94df420caaafa5137c2774'],
  glyph_fx_02: [149, 'f708d5f2da2887f1a21ec6ac2a226c9e96bb028171e827e1d29ba0a93c3f6c10']
};

export function verifyBladeTracks(packed) {
  let total = 0;
  for (const [track, [count, digest]] of Object.entries(tracks)) {
    const name = 'particles/models/items/spectre/spectre_arcana/spectre_arcana_weapon/spectre_arcana_weapon_' + track + '.vsnap_c';
    const src = packed.get(name);
    if (!src || createHash('sha256').update(src).digest('hex') !== digest)
      throw Error('Unrecognized Phantom Advent snapshot: ' + track);
    total += count;
  }
  return total;
}
