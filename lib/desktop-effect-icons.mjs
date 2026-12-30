import { compiled } from './vpk.mjs';

// Representative textures from the mounted Source 2 particle definitions, not
// third-party images. The tiny icon is an emblem for the effect, not a 3D preview.
const sprites = new Map(Object.entries({
  frostbloom: ['particle_flares/anam_white_cross', '#9AE7FF'],
  snowdrift: ['snowflake/snowflakes_01', '#D6EBFF'],
  'gold-drop': ['particle_flares/aircraft_white_v3', '#FFD16F'],
  'gold-glow': ['particle_glow_08', '#FFE17E'],
  'candy-caster': ['impact/fleks4', '#F6A0D7'],
  smoke: ['smoke1/smoke1', '#A8A2C0'],
  ravenblight: ['feathers/crownfall_feathers_v2_color_psd_24e152a2', '#AE93EF'],
  featherfall: ['feathers/crownfall_feathers_color_psd_54241113', '#EBDCCD'],
  lava: ['lava_blasts/lava_drops', '#FF793C'],
  'bleak-hallucination': ['particle_flares/aircraft_blue2', '#917DFA'],
  'desert-sands': ['dirt/ground_dirt/ground_dirt', '#DBAD78'],
  'winter-2012': ['crystal/crystal', '#94D7FF'],
  'diretide-ghost': ['beam_jagged_01', '#7BDC9C'],
  'ionic-vapor': ['electrical_arc_white/electrical_arc_white', '#A6C8FF'],
  'affliction-of-vermin': ['smoke/maya_wispy/wispy_v2', '#A4D583'],
  'burning-animus': ['fire_burning_character/fire_burning_character', '#FF6C4E'],
  'ethereal-flame': ['wisp/particle_swirl', '#FF922E'],
  'felicitys-blessing': ['nature/grass_long', '#99DF81'],
  'luminous-gaze': ['particle_flares/particle_flare_002', '#A9EBFC'],
  'piercing-beams': ['beam_hotwhite', '#F4EBB9'],
  'resonant-energy': ['particle_ring_wave_8', '#95D6FE'],
  'searing-essence': ['spin_generic_01', '#FF9C65'],
  sunfire: ['particle_flares/particle_flare_004b_mod', '#FFE68A'],
  'diretide-corruption': ['web/web', '#B4E5A6'],
  'trail-of-the-lotus-blossom': ['flower/flower', '#F7A1E7'],
  'crystal-rift': ['bluespark', '#8DCBFF'],
  'cursed-essence': ['beam_plasma_06', '#CC9BF2'],
  'divine-essence': ['spark_glow_01', '#FFEDAA'],
  'trail-of-the-amanita': ['wisp/particle_swirl', '#93D19C'],
  'champions-aura-2013': ['wisp_int_13', '#A6CF73'],
  'rubiline-sheen': ['yellowflare2', '#F174CE'],
  'emerald-ectoplasm': ['beam_plasma_03', '#63DEA3'],
  'diretide-blight': ['beam_plasma_05', '#B6CA62'],
  'orbital-decay': ['beam_noise05', '#BAA5FF'],
  'spirit-of-ember': ['sparks/sparks', '#FF834D'],
  'spirit-of-earth': ['softglow', '#A6D791'],
  'touch-of-midas': ['particle_flares/aircraft_white', '#FFCB79'],
  'champions-aura-2012': ['fire_particle_10/fire_particle_10_low', '#88C8FF'],
  'triumph-of-champions': ['spark_02', '#FF977A'],
  'new-bloom-celebration': ['impact/fleks', '#FF86A5'],
  'touch-of-frost': ['frost/frost', '#AAEBFF'],
  'touch-of-flame': ['fire/scenes/ground_ember', '#FF7E4B'],
  'butterfly-romp': ['particle_glow_04', '#E7B5F8'],
  'champions-aura-2014': ['smoke/maya_wispy/wispy_v2', '#D8A5FF']
}));
const gem = 'panorama/images/econ/sockets/gem_effect_png.vtex_c';

export function desktopEffectInfo(store, effect) {
  const available = !!(effect.particle && effect.selectable !== false && store.has(compiled(effect.particle)));
  return {
    id: effect.id,
    name: effect.name,
    available,
    reason: available ? '' : 'Ресурс эффекта недоступен в подключённых файлах Dota 2',
    colorable: available && effect.id === 'ethereal-flame' && effect.ethereal === true,
    iconTint: sprites.get(effect.id)?.[1] ?? '#CFBFFF',
    ...(available && { icon: '/api/desktop/effect-icon?id=' + encodeURIComponent(effect.id) })
  };
}

export function desktopEffectTextureCandidates(store, effect) {
  const sprite = sprites.get(effect.id)?.[0],
    source = sprite ? 'materials/particle/' + sprite + '.vtex_c' : null;
  return [source, gem].filter(name => name && store.has(name));
}
