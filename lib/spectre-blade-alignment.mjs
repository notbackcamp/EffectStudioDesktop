import { createHash } from 'node:crypto';

// These two Phantom Advent templates share the same four rigid tracks.
// ring0_0 has the same orientation, but different model-space bind origins.
// Keep (point - bind origin) constant when the hero resolves the bone.
const delta = [2.2078438 - 2.20778, -79.10591 + 79.10531, 126.67751 - 91.67517];
const tracks = {
  trace_core_fx: [33, '495cd563c412503f81e8841eecb227a8c9053c8d9238cca1c56c7186fe4004ce'],
  trace_fx_03: [20, 'b3196d8a28119ceafb2b54c804cb0970af0f7c0d2a46d5a6f7fb4119bfcdd60a'],
  glyph_fx_01: [149, '3e972eb843c1fd7f907c7f08f79c820a11396325bc94df420caaafa5137c2774'],
  glyph_fx_02: [149, 'f708d5f2da2887f1a21ec6ac2a226c9e96bb028171e827e1d29ba0a93c3f6c10']
};

// Source 2 BlockCompress, as in vrf/ValveResourceFormat/Compression/BlockCompress.cs.
function expand(src) {
  const size = src.readUInt32LE();
  const out = Buffer.alloc(size);
  let cursor = 4, written = 0;
  while (written < size) {
    const mask = src.readUInt16LE(cursor);
    cursor += 2;
    for (let bit = 0; bit < 16 && written < size; bit++) {
      if (!(mask & (1 << bit))) {
        out[written++] = src.readUInt8(cursor++);
        continue;
      }
      const code = src.readUInt16LE(cursor);
      cursor += 2;
      const distance = (code >> 4) + 1, count = (code & 15) + 3;
      if (distance > written || written + count > size) throw Error('Invalid blade track');
      for (let i = 0; i < count; i++, written++) out[written] = out[written - distance];
    }
  }
  return out;
}

export function alignBladeTracks(packed) {
  const updates = new Map();
  for (const [track, [count, digest]] of Object.entries(tracks)) {
    const name = 'particles/models/items/spectre/spectre_arcana/spectre_arcana_weapon/spectre_arcana_weapon_' + track + '.vsnap_c';
    const src = packed.get(name);
    // Only the pinned layouts have position as their first float3 array and SNAP last.
    if (!src || createHash('sha256').update(src).digest('hex') !== digest)
      throw Error('Unrecognized Phantom Advent snapshot: ' + track);
    const entry = src.indexOf('SNAP') + 4;
    const start = entry + src.readUInt32LE(entry);
    const data = expand(src.subarray(start));
    for (let i = 0; i < count * 3; i++)
      data.writeFloatLE(data.readFloatLE(i * 4) + delta[i % 3], i * 4);
    const result = Buffer.concat([src.subarray(0, start + 4), data]);
    result.writeUInt32LE(result.length, 0);
    result.writeUInt32LE(data.length + 4, entry + 4);
    result.writeUInt32LE(data.length + 0x80000000, start);
    updates.set(name, result);
  }
  for (const [name, data] of updates) packed.set(name, data);
  return updates.size;
}
