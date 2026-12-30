// A paint-safe, row-aware reveal. All cards start in the animation before
// the browser can paint the new grid; long lists never accumulate long delays.
const animatedGrids = new WeakSet();
export const GRID_REVEAL_LIMITS = Object.freeze({ openDelay: 168, filterDelay: 56, openDuration: 310, filterDuration: 180 });

export function gridRevealTiming(index, columns, quick = false) {
  const count = Math.max(1, Math.floor(columns) || 1);
  const position = Math.max(0, Math.floor(index) || 0);
  const row = Math.floor(position / count);
  const col = position % count;
  // Short stagger between adjacent columns, slightly more between rows.
  const delay = quick
    ? Math.min(GRID_REVEAL_LIMITS.filterDelay, row * 14 + col * 4)
    : Math.min(GRID_REVEAL_LIMITS.openDelay, row * 37 + col * 11);
  return { delay, duration: quick ? GRID_REVEAL_LIMITS.filterDuration : GRID_REVEAL_LIMITS.openDuration };
}
function gridColumns(grid) {
  const win = grid.ownerDocument.defaultView;
  // Edge reports resolved pixel tracks at the active responsive breakpoint.
  // Ignore collapsed auto-fit columns; they do not form visible rows.
  const tracks = win.getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(t => /^\d+(?:\.\d+)?px$/.test(t) && parseFloat(t)>0);
  return Math.max(1, tracks.length);
}
function clearReveal(card) {
  card.classList.remove('panelGridEntering');
  card.style.removeProperty('--panel-grid-delay');
  card.style.removeProperty('--panel-grid-duration');
}
export function revealGrid(grid, cards, { quick = false, only = null } = {}) {
  const children = [...cards].filter(card => !card.hidden);
  const chosen = only ? new Set(only) : null;
  const win = grid.ownerDocument.defaultView;
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const card of children) clearReveal(card);
    return;
  }
  if (!animatedGrids.has(grid)) {
    const done = event => {
      if (event.animationName === 'panel-grid-arrive' && event.target.parentElement === grid) clearReveal(event.target);
    };
    grid.addEventListener('animationend', done);
    grid.addEventListener('animationcancel', done);
    animatedGrids.add(grid);
  }
  const columns = gridColumns(grid);
  children.forEach((card, index) => {
    if (chosen && !chosen.has(card)) return;
    const timing = gridRevealTiming(index, columns, quick);
    card.style.setProperty('--panel-grid-delay', timing.delay + 'ms');
    card.style.setProperty('--panel-grid-duration', timing.duration + 'ms');
    card.classList.add('panelGridEntering');
  });
}
