const colorableEffectId = 'ethereal-flame';
export const validEffectColor = rgb =>
  Array.isArray(rgb) && rgb.length === 3 && rgb.every(n => Number.isInteger(n) && n >= 0 && n <= 255);
export function effectRow(effect, color = null) {
  return {
    effectId: effect?.id,
    effectColor: effect?.id === colorableEffectId && validEffectColor(color) ? [...color] : undefined
  };
}
export function serializePanelEffect(row) {
  return {
    effectIds: row.effectId ? [row.effectId] : [],
    ...(row.effectId === colorableEffectId && validEffectColor(row.effectColor) && {
      effectColors: { [row.effectId]: [...row.effectColor] }
    })
  };
}
export function installEffectStyles(document = globalThis.document) {
  if (!document.querySelector('link[data-panel-effect-styles]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./panel-effect-options.css', import.meta.url).href;
    link.dataset.panelEffectStyles = '';
    document.head.append(link);
  }
}
export function effectArt(effect, color, document = globalThis.document) {
  const glyph = document.createElement('div');
  glyph.className = 'panelEffectArt';
  glyph.setAttribute('aria-hidden', 'true');
  const accent = validEffectColor(color)
    ? 'rgb(' + color.join(' ') + ')'
    : /^#[\da-f]{6}$/i.test(effect?.iconTint) ? effect.iconTint : '#a9a0b7';
  glyph.style.setProperty('--effect-accent', accent);
  const namespace = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(namespace, 'svg'),
    path = document.createElementNS(namespace, 'path');
  svg.setAttribute('viewBox', '0 0 32 32');
  path.setAttribute('d', effect?.id === 'frostbloom' || effect?.id === 'snowdrift'
    ? 'M16 3v26M5 9.5l22 13M5 22.5l22-13M12 5l4 4 4-4M12 27l4-4 4 4M5 14l5-2-1-5M23 25l-1-5 5-2M5 18l5 2-1 5M23 7l-1 5 5 2'
    : 'M16 3l3.8 9.2L29 16l-9.2 3.8L16 29l-3.8-9.2L3 16l9.2-3.8L16 3Z');
  svg.append(path);
  glyph.append(svg);
  // Only the local, identifier-validated sprite route is allowed.
  if (typeof effect?.icon === 'string' && effect.icon.startsWith('/api/desktop/effect-icon?id=')) {
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.onload = () => glyph.classList.add('spriteReady');
    img.onerror = () => img.remove();
    img.src = effect.icon;
    glyph.append(img);
  }
  return glyph;
}
