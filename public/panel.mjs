import {morphlingArms} from './morphling-scope.mjs';
import {createCenter} from './studio-center.mjs';
import { revealGrid } from './panel-grid-motion.mjs';
import { createBuildConsole } from './build-console.mjs';
import { initPanelLanguage } from './panel-i18n.mjs';
import { desktopBuildIssues, itemUnsupported, migrateLegacySlots } from './desktop-support.mjs';
import { renderTweaks } from './panel-tweaks.mjs';
import { normalizedTweaks, minifyMods } from './minify-catalog.mjs';
import {baseSets, equipSet, syncSet} from './panel-sets.mjs';
import { kineticSummary, kineticCatalog, kineticSlotAvailable, withKinetic, replaceWearable, serializeWearable } from './panel-kinetics.mjs';
import { effectArt, effectRow, installEffectStyles, validEffectColor } from './panel-effect-options.mjs';
import { defaultWard, emblemPanelItems, migrateWorldSelections, pickWorldItem, pickWardEffect, serializeWorldSelections } from './panel-world-options.mjs';
import { publicArcanaDefinitions } from './public-arcana-controls.mjs';
import { arcanaStyleIds, arcanaStyleName, arcanaOccupiedSlots } from './expanded-arcana-definitions.mjs';
sessionStorage.setItem('desktopPanel', '1');
import { heroAttributes, normalizeHeroAttribute } from './hero-attributes.mjs';
installEffectStyles();
import { createViewerMetadataProvider } from './viewer/metadata-provider.mjs';
const panelLanguage = initPanelLanguage();
const $ = s => document.querySelector(s),
  el = (tag, cls = '', txt = '') => {
    let e = document.createElement(tag);
    e.className = cls;
    e.textContent = txt;
    return e;
  };
const btn = (txt, fn, cls = '') => {
  let b = el('button', cls, txt);
  b.onclick = fn;
  return b;
};
const paths = {
  sound: 'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
  tweaks: 'M3 6h18M3 12h18M3 18h18M7 3v6m8 0v6m-5 0v6',
  ui: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  world: 'M3 18L16 5l3 3L6 21zM12 9l3 3M5 3v5M2.5 5.5h5M19 14v6m-3-3h6',
  kinetic: 'M3 9l5-6h8l5 6-9 12zM3 9h18M8 3l4 18 4-18',
  star: 'M10 4l2.4 7 6.6 2-6.6 2-2.4 7-2.3-7L1 13l6.7-2zM19 1v7m-3.5-3.5h7',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  build: 'M2 7l10-5 10 5v10l-10 5-10-5zM2 7l10 5 10-5M12 12v10M7 4.5l10 5',
  install: 'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
  presets: 'M3 3h14l4 4v14H3zM7 3v7h9V3M7 21v-7h10v7',
  account: 'M21 12H3m7-7-7 7 7 7',
  notice: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0',
  lang: 'M3 6h12M9 3v3M5 9q2 5 7 7M13 6q-2 7-10 11M13 21l4-10 5 10m-7-4h5'
};
function icon(id, cls = '') {
  let t = el('template');
  t.innerHTML = '<svg class="' + cls + '" viewBox="0 0 24 24"><path d="' + paths[id] + '"/></svg>';
  return t.content.firstChild;
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function enter(node, i = 0, dist = 13) {
  if (!reduce)
    node.animate(
      [
        { opacity: 0, transform: 'translateY(' + dist + 'px) scale(.975)' },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 380, delay: Math.min(i, 11) * 29, easing: 'cubic-bezier(.16,.85,.25,1)', fill: 'backwards' }
    );
}
let timer;
function toast(msg) {
  clearTimeout(timer);
  $('#toast').textContent = msg;
  $('#toast').className = 'show';
  timer = setTimeout(() => ($('#toast').className = ''), 3200);
}
const dlg = $('dialog'),
  body = $('#body');
let preview,
  revision = 0;
function modal(name) {
  revision++;
  preview?.dispose();
  preview = null;
  dlg.classList.remove('closing','studioCenter','scProfile','scBell');
  dlg.classList.toggle('setsDialog', name === names.sets || name === names.fullSets);
  $('h2').textContent = name;
  body.replaceChildren();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  return body;
}
function close() {
  let r = ++revision;
  dlg.classList.add('closing');
  setTimeout(
    () => {
      if (r !== revision) return;
      preview?.dispose();
      preview = null;
      dlg.close();
      body.replaceChildren();
    },
    reduce ? 0 : 160
  );
}
$('#close').onclick = close;
dlg.oncancel = e => {
  e.preventDefault();
  close();
};
dlg.onclick = e => {
  if (e.target !== dlg) return;
  let r = dlg.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
};
async function api(url, data) {
  const res = await fetch(
    url,
    data
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : { cache: 'no-store' }
  );
  const val = await res.json();
  if (!res.ok) throw Error(val.error || res.statusText);
  return val;
}
const data = await api('/panel-data.json'),
  heroes = data.heroes.filter(h => !h.isPersona),
  get = id => data.heroes.find(h => h.id === id),
  family = h => h.baseHeroId || h.id;
panelLanguage.setOfficialNames([...data.heroes, ...data.gems, ...data.effects, ...(data.world.courierEffects ?? [])]);
const key = 'effect.desktop.1';
function initialPanelState(saved, heroes) {
  const fresh = () => ({
    page: 'sound', id: heroes[0].id, gear: {}, globals: {}, extras: {}, defaultsVersion: 1
  });
  if (!saved) return fresh();
  if (!saved.defaultsVersion) {
    // Older builds saved the demo on first render, even without user interaction.
    const slots = saved.gear?.tidehunter;
    if (slots) {
      const demo = new Map([['belt', 'game-34484'], ['offhand_weapon', 'game-34485'], ['weapon', 'game-34483']]);
      if (Object.keys(slots).length === demo.size &&
          [...demo].every(([slot, id]) => slots[slot]?.itemId === id && Object.keys(slots[slot]).length === 1)) {
        delete saved.gear.tidehunter;
        if (saved.id === 'tidehunter' && saved.page === 'hero') saved.page = 'sound';
      }
    }
    saved.defaultsVersion = 1;
  }
  return saved;
}
let state = initialPanelState(JSON.parse(localStorage.getItem(key) || 'null'), heroes);
migrateLegacySlots(state, data.heroes);
migrateWorldSelections(state, data.world.items);
if (!get(state.id)) state.id = heroes[0].id;
let hero,
  gear,
  lastJob,
  language = panelLanguage.language;
function save() {
  localStorage.setItem(key, JSON.stringify(state));
}
const names = {
  sound: 'Звук',
  tweaks: 'Твики',
  ui: 'Интерфейс',
  world: 'Мир',
  hero: 'Герои',
  weapon: 'Оружие',
  offhand_weapon: 'Вторая рука',
  armor: 'Броня',
  arms: 'Руки',
  belt: 'Пояс',
  head: 'Голова',
  back: 'Спина',
  shoulder: 'Плечи',
  mount: 'Ездовое животное',
  body_head: 'Тело',
  hero_base: 'Тело',
  neck: 'Шея',
  misc: 'Прочее',
  tail: 'Хвост',
  legs: 'Ноги',
  Legs: 'Ноги',
  costume: 'Костюм',
  gloves: 'Перчатки',
  summon: 'Призыв',
  demon: 'Демон',
  shapeshift: 'Превращение',
  weapon2: 'Оружие II',
  offhand_weapon2: 'Вторая рука II',
  sets: 'Базовые сеты',
  fullSets: 'Полные сеты',
  versus_screen: 'Versus-экраны',
  hud_skin: 'Интерфейсы',
  roshan: 'Рошан'
};
const tinyStages = { shoulder: 'Tiny', belt: 'Small', neck: 'Medium', back: 'Large' };
const slotLabel = (owner, slot) =>
  (owner.id === 'tiny' ? tinyStages[slot] : null) ??
  owner.entitySlots?.[slot]?.name ?? names[slot] ?? slot.replace('ability', 'Способность ');
const previewFormByHero = new Map();
const pages = {
  sound: ['announcer', 'mega_kills', 'music'],
  ui: ['versus_screen', 'hud_skin'],
  world: ['courier', 'ward', 'terrain', 'roshan', 'map_effect', 'weather', 'emblem'],
  tweaks: []
};
const art = (id, kind = 'icon') => '/panel-art?hero=' + encodeURIComponent(id) + '&kind=' + kind;
function img(src, lazy = false) {
  const im = el('img');
  im.alt = '';
  if (lazy) im.loading = 'lazy';
  im.onload = () => im.classList.add('ready');
  im.onerror = () => im.remove();
  im.src = src;
  return im;
}
function pic(src, count) {
  let p = el('div', 'pic');
  p.innerHTML =
    '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" stroke-width="4"/><path d="M12 12l96 96M108 12L12 108"/><g fill="#c1c1c1" stroke-width="2.4"><path d="M60 17l4 8 6-3 3 6-7 7-1 6-5 4-6-4-1-6-7-7 3-6 6 3zM54 33l6 3 6-3M53 42l7 5 7-5 13 3-3 8-7 2-4 12H54l-4-12-7-2-3-8zM54 68l6 5 6-5 4 10-10 8-10-8zM37 54l5 4-5 10 4 4-4 4-7-7zM83 54l-5 4 5 10-4 4 4 4 7-7zM49 79l7 6-6 15-10-3 5-6zM71 79l-7 6 6 15 10-3-5-6z"/></g></svg>';
  if (src) p.append(img(src, true));
  if (count != null)
    p.append(
      el(
        'div',
        'tag',
        count +
          ' ' +
          (count % 100 >= 11 && count % 100 <= 14
            ? 'предметов'
            : count % 10 === 1
              ? 'предмет'
              : count % 10 >= 2 && count % 10 <= 4
                ? 'предмета'
                : 'предметов')
      )
    );
  return p;
}
const pick = $('#pick'),
  toggle = $('#toggle'),
  fold = $('#fold'),
  find = $('#find'),
  filter = $('#arcsOnly'),
  attributeFilter = $('#heroAttribute'),
  heroesBox = $('#heroes');
// Measure the fixed controls independently of the animated fold and page scroll.
const sidebarParts = [document.querySelector('body > header'), pick.previousElementSibling,
  toggle, find, document.getElementById('heroFilters')];
function fitHeroList() {
  const margin = getComputedStyle(pick.closest('main'));
  let reserved = parseFloat(margin.marginTop) + parseFloat(margin.marginBottom);
  for (const part of sidebarParts) {
    const style = getComputedStyle(part);
    reserved += part.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
  }
  heroesBox.style.setProperty('--hero-reserved', Math.ceil(reserved + 2) + 'px');
}
const sidebarObserver = new ResizeObserver(fitHeroList);
for (const part of sidebarParts) sidebarObserver.observe(part);
window.addEventListener('resize', fitHeroList);
fitHeroList();
const attributeGroupOrder = [...heroAttributes.slice(1), ['unknown', 'Без атрибута']];
let arcsOnly = false;
let shownHeroes = [];
for (const [id, label] of heroAttributes) attributeFilter.add(new Option(label, id));
filter.onclick = () => {
  arcsOnly = !arcsOnly;
  filter.setAttribute('aria-pressed', String(arcsOnly));
  list();
};
attributeFilter.onchange = () => list();
// Match the typed query and the same physical keys on a US keyboard.
const ruKeys = 'ёйцукенгшщзхъфывапролджэячсмитьбю.';
const enKeys = "`qwertyuiop[]asdfghjkl;'zxcvbnm,./";
const keyboard = new Map([...ruKeys].map((letter, i) => [letter, enKeys[i]]));
function searchHeroes(input, onlyArcana, attribute) {
  const raw = input.trim().toLowerCase();
  const latin = [...raw].map(c => keyboard.get(c) ?? c).join('');
  const matches = text => text.includes(raw) || text.includes(latin);
  const names = [], aliases = [], arcanas = [];
  for (const h of heroes) {
    if (attribute !== 'all' && normalizeHeroAttribute(h.primaryAttribute) !== attribute) continue;
    const title = arcTitle(h.id);
    if (onlyArcana && !title) continue;
    if (matches((h.name + ' ' + h.id + ' ' + (h.nameRu ?? '')).toLowerCase())) names.push(h);
    else if (h.searchAliases?.some(alias => matches(alias.toLowerCase()))) aliases.push(h);
    else if (title && matches(title.toLowerCase())) arcanas.push(h);
  }
  return names.concat(aliases, arcanas);
}
function scrollHero(button) {
  const row = button?.closest('.heroRow');
  if (row) heroesBox.scrollTop = row.offsetTop - (heroesBox.clientHeight - row.offsetHeight) / 2;
}
function list(centerSelected = false) {
  shownHeroes = searchHeroes(find.value, arcsOnly, attributeFilter.value);
  const groups = new Map(attributeGroupOrder.map(([id]) => [id, []]));
  for (const h of shownHeroes) groups.get(normalizeHeroAttribute(h.primaryAttribute) ?? 'unknown')?.push(h);
  heroesBox.replaceChildren();
  let selected, index = 0;
  for (const [id, label] of attributeGroupOrder) {
    const matches = groups.get(id);
    if (!matches.length) continue;
    const group = el('section', 'heroGroup');
    group.dataset.attribute = id;
    const title = el('h3', 'heroGroupLabel', label);
    title.id = 'hero-attribute-' + id;
    group.setAttribute('aria-labelledby', title.id);
    const rows = el('ul', 'heroBranches');
    for (const h of matches) {
      const row = el('li', 'heroRow');
      const current = family(hero) === h.id;
      const b = btn(h.name, () => choose(h.id), 'hero' + (current ? ' chosen' : ''));
      b.dataset.heroId = h.id;
      if (current) {
        b.setAttribute('aria-current', 'true');
        selected = b;
      }
      b.prepend(img(art(h.id), true));
      if (arcTitle(h.id)) {
        b.title = arcTitle(h.id);
        b.append(icon('star', 'arcMark'));
      }
      row.append(b);
      rows.append(row);
      if (index++ < 9 && !centerSelected) enter(b, index, 7);
    }
    group.append(title, rows);
    heroesBox.append(group);
  }
  if (!shownHeroes.length) heroesBox.append(el('p', 'heroEmpty', 'Герои не найдены'));
  heroesBox.scrollTop = 0;
  if (centerSelected) scrollHero(selected);
}
function expand(on) {
  if (!on && fold.contains(document.activeElement)) toggle.focus({ preventScroll: true });
  pick.classList.toggle('open', on);
  toggle.setAttribute('aria-expanded', String(on));
  fold.inert = !on;
  if (on) {
    find.value = '';
    arcsOnly = false;
    filter.setAttribute('aria-pressed', 'false');
    attributeFilter.value = 'all';
    list(true);
    requestAnimationFrame(() => {
      if (!pick.classList.contains('open')) return;
      scrollHero(heroesBox.querySelector('.hero.chosen'));
      find.focus({ preventScroll: true });
    });
  }
}
toggle.onclick = () => expand(!pick.classList.contains('open'));
find.oninput = () => list();
find.onkeydown = e => {
  if (e.key === 'Enter' && shownHeroes.length) {
    e.preventDefault();
    choose(shownHeroes[0].id);
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const buttons = heroesBox.querySelectorAll('.hero');
    if (!buttons.length) return;
    e.preventDefault();
    buttons[e.key === 'ArrowDown' ? 0 : buttons.length - 1].focus({ preventScroll: true });
    scrollHero(document.activeElement);
  }
};
heroesBox.onkeydown = e => {
  if (!e.target.matches('.hero') || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
  const buttons = Array.from(heroesBox.querySelectorAll('.hero'));
  const index = buttons.indexOf(e.target);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : index + (e.key === 'ArrowUp' ? -1 : 1);
  e.preventDefault();
  if (next < 0) find.focus({ preventScroll: true });
  else if (buttons[next]) {
    buttons[next].focus({ preventScroll: true });
    scrollHero(buttons[next]);
  }
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !dlg.open && pick.classList.contains('open')) {
    e.preventDefault();
    expand(false);
  }
});
function choose(id) {
  state.id = id;
  state.page = 'hero';
  expand(false);
  window.scrollTo(0, 0);
  draw();
}
function sidebar() {
  const active = state.page === 'hero';
  $('nav').replaceChildren();
  for (const id in pages) {
    const b = btn(
      names[id],
      () => {
        state.page = id;
        expand(false);
        window.scrollTo(0, 0);
        draw();
      },
      state.page === id ? 'chosen' : ''
    );
    const box = el('div', 'box');
    box.append(icon(id));
    b.dataset.page=id;
    b.prepend(box);
    if (state.page === id) {
      b.setAttribute('aria-current', 'page');
      b.append(icon('right', 'chev'));
    }
    $('nav').append(b);
  }
  pick.classList.toggle('active', active);
  const box = el('div', 'box');
  box.append(icon('star'));
  toggle.replaceChildren(
    active ? img(art(family(hero))) : box,
    active ? get(family(hero)).name : 'Герои',
    icon('down', 'chev')
  );
  toggle.title = 'Герои';
  const area = $('#art');
  area.replaceChildren();
  if (active) {
    const v = el('video');
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    v.autoplay = !reduce;
    v.poster = art(hero.id, 'portrait');
    v.onloadeddata = () => {
      if (reduce) v.currentTime = 0.1;
    };
    v.onerror = () => {
      if (v.isConnected) v.replaceWith(img(art(family(hero), 'portrait')));
    };
    v.src = art(hero.id, 'movie');
    area.append(v);
  }
}
function picker(title, entries, selected, apply, { kinetic = false, effects = false, pickedColor = null, defaultSrc = null, emblems = false, worldCategory = null } = {}) {
  modal(title);
  let search = el('input');
  search.placeholder = 'Поиск';
  search.type = 'search';
  const sets = title === names.sets || title === names.fullSets;
  if (effects || emblems || kinetic) search.classList.add('panelFxSearch');
  const grid = el('div', sets ? 'options setOptions' : 'options');
  if (worldCategory) grid.dataset.worldCategory = worldCategory;
  let arcOnly = false;
  const toolbar = el('div','setToolbar');
  if (sets) {
    search.placeholder = 'Поиск по названию сета';
    toolbar.append(search);
    if (entries.some(i=>i.arcana)) {
      const filter=btn('Арканы',()=>{
        arcOnly=!arcOnly;
        filter.setAttribute('aria-pressed',String(arcOnly));
        dlg.scrollTop=0;
        update(true);
      },'arcFilter');
      filter.setAttribute('aria-pressed','false');
      filter.prepend(icon('star'));
      toolbar.append(filter);
    }
    body.append(toolbar,grid);
  } else body.append(search, grid);
  function update(quick = false) {
    const cards = [];
    for (const item of [{ id: null, name: kinetic ? 'Без кинетического гема' : 'По умолчанию', src: defaultSrc }, ...entries].filter(i =>
      (!arcOnly || i.arcana) && (i.name + ' ' + (i.nameRu ?? '') + (i.arcana ? ' аркана arcana' : '')).toLowerCase().includes(search.value.toLowerCase().trim())
    )) {
      let b = btn(
        '',
        () => {
          if (apply(item.id ? item : null) === false) return;
          close();
          draw(false);
        },
        'option ' + (effects ? 'effectOption ' : emblems ? 'emblemOption ' : '') + (item.id === (selected || null) ? 'chosen ' : '') + (item.rarity || '')
      );
      const image = kinetic ? el('div', 'kineticPic') : effects ? effectArt(item, item.id === selected ? pickedColor : null) : pic(item.src);
      if (kinetic) {
        image.append(icon(item.id ? 'kinetic' : 'reset'));
        b.classList.add('kineticOption');
        b.dataset.kineticId = item.id || '';
        b.setAttribute('aria-pressed', String(item.id === (selected || null)));
      }
      if (sets) {
        const labels = [item.arcana ? 'Аркана' : '', item.styleGroupId && item.styleName].filter(Boolean);
        if (labels.length) image.append(el('div', 'tag' + (item.arcana ? '' : ' setStyleBadge'), labels.join(' · ')));
        b.setAttribute('aria-pressed', String(item.id === (selected || null)));
      }
      if (emblems && item.emblemAttackId) image.append(el('div', 'tag emblemAttackBadge', 'С эффектом атаки'));
      b.append(image, el('span', '', item.name));
      b.title = item.reason || item.name;
      if (kinetic && item.id) {
        const actions = kineticSummary(item);
        if (actions.length) {
          const summary = el('small','kineticActions', actions.slice(0,2).join(' · '));
          if (actions.length > 2) summary.append(el('span','','…'));
          b.append(summary);
          b.title = [item.name,...actions].join(' · ');
        }
      }
      b.disabled = !!item.disabled;
      if (item.disabled && item.reason) b.append(el('small', 'unavailableReason', item.reason));
      cards.push(b);
    }
    // Seed every detached card before inserting any of them, including
    // lower rows outside the visible part of the scrollable picker.
    revealGrid(grid, cards, { quick });
    grid.replaceChildren(...(cards.length ? cards : [el('p', '', 'Ничего не найдено')]));
  }
  search.oninput = () => update(true);
  update();
  search.focus();
}
function card(grid, title, items, chosen, onPick, effect, defaultSrc = null, pickerOptions = {}) {
  const c = el('article', 'card'),
    b = btn('', () => picker(title, items, chosen?.id, onPick, { defaultSrc, ...pickerOptions })),
    info = el('div', 'info');
  info.append(el('small', '', title), el('b', chosen?.rarity || '', chosen?.name || 'По умолчанию'));
  b.title = chosen?.name || title;
  b.append(pic(chosen ? chosen.src : defaultSrc, items.length), info);
  c.append(b);
  if (effect !== undefined) {
    const label = effect?.name || (effect ? 'Без эффекта' : 'Недоступно'),
      f = btn('', effect?.open, 'fx');
    f.disabled = !effect;
    f.title = label;
    f.append(effect?.selected ? effectArt(effect.selected, effect.color) : icon('star'), el('span', 'effectLabel', label));
    if (effect) f.append(el('span', '', effect.selected ? '›' : '+'));
    c.append(f);
  }
  grid.append(c);
}
function payload() {
  const selections = [];
  for (const [id, slots] of Object.entries(state.gear))
    for (const [slot, s] of Object.entries(slots)) {
      if (slot === 'arcana') {
        selections.push({ heroId: id, slot, arcana: structuredClone(s) });
        continue;
      }
      if (slots.arcana && lockedSlots(id).includes(slot)) continue;
      if (slot === 'sets') continue;
      const wearable = serializeWearable(s);
      if (wearable) selections.push({ heroId:id, slot, ...wearable });
    }
  const cosmetics = serializeWorldSelections(state.globals, data.world.items);
  return { mode: 'set', selections, cosmetics, tweaks:normalizedTweaks(state.tweaks) };
}
function selectVariant() {
  for (const h of data.heroes) if (h.id !== hero.id && family(h) === family(hero)) delete state.gear[h.id];
}
const arcanaNames = { terrorblade: 'Fractal Horns of Inner Abysm', techies: 'Swine of the Sunken Galley' };
const asHex = rgb =>
  '#' +
  rgb
    .map(n => n.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
const asRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function diamond(hex) {
  const t = el('template');
  t.innerHTML =
    '<svg class="diamond" viewBox="0 0 32 32" aria-hidden="true"><path fill="' +
    hex +
    '" d="M2 12 9 4H23L30 12 16 29Z"/><path fill="white" opacity=".3" d="M2 12 9 4H23L16 12Z"/><path fill="black" opacity=".27" d="M30 12H21L16 29Z"/><path d="M2 12H30M9 4 11 12 16 29 21 12 23 4M11 12 16 4 21 12" opacity=".5"/></svg>';
  return t.content.firstChild;
}
function gemName(hex) {
  return data.gems.find(g => g.hex === hex)?.name || hex;
}
function gemCard(grid) {
  const id = hero.id;
  if (!arcanaNames[id]) return;
  const active = gear.arcana,
    hex = active ? asHex(active.color) : null;
  const c = el('article', 'card gemCard'),
    main = btn('', openGem),
    info = el('div', 'info');
  info.append(el('small', '', 'Аркана · ' + hero.name), el('b', active ? 'arcana' : '', arcanaNames[id]));
  main.title = arcanaNames[id];
  main.append(arcPicture(id), info);
  const foot = btn(active ? gemName(hex) : 'Выбрать гем', openGem, 'fx');
  foot.prepend(diamond(hex || '#898989'));
  foot.append(el('span', '', active ? '›' : '+'));
  c.append(main, foot);
  grid.append(c);
}
function openGem() {
  const id = hero.id,
    tb = id === 'terrorblade';
  modal(arcanaNames[id]);
  if (!data.arcanas[id]) {
    body.append(el('p', '', 'Не удалось подготовить аркану. Проверьте desktop.log и целостность файлов Dota 2.'));
    return;
  }
  const mode = el('select');
  if (tb) {
    mode.add(new Option('Заменить базового героя', 'base'));
    mode.add(new Option('Перекрасить свою аркану', 'owned'));
    mode.value = gear.arcana?.mode || 'base';
    mode.setAttribute('aria-label', 'Режим арканы');
  }
  renderGemPalette({
    initial: gear.arcana ? asHex(gear.arcana.color) : tb ? '#FF3C28' : '#FFAF00',
    secondary: tb ? mode : null,
    actions: [btn('Снять аркану', () => {
      delete gear.arcana;
      close();
      draw(false);
    })],
    onApply: rgb => {
      selectVariant();
      gear.arcana = {
        mode: tb ? mode.value : 'base',
        color: rgb,
        ...(tb ? {} : { customColor: true, voice: 'arcana' })
      };
      close();
      draw(false);
    }
  });
}
function effectControl(title, entries, row, onPick) {
  const selected = entries.find(e => e.id === row.effectId),
    color = selected?.colorable && validEffectColor(row.effectColor) ? row.effectColor : null,
    decorated = entries.map(e => ({ ...e, disabled: e.available === false }));
  function open() {
    picker(title, decorated, row.effectId, effect => {
      if (!effect?.colorable) {
        onPick(effect, null);
        return;
      }
      modal(effect.name + ' · Цвет');
      const finish = rgb => {
        onPick(effect, rgb);
        close();
        draw(false);
      };
      body.append(el('p', 'muted', 'Выбери гем, задай свой цвет или оставь оригинальный цвет эффекта.'));
      renderGemPalette({
        initial: effect.id === row.effectId && color ? asHex(color) : '#FF922E',
        actions: [btn('Назад', open), btn('Исходный цвет', () => finish(null))],
        onApply: finish
      });
      return false;
    }, { effects: true, pickedColor: color });
  }
  return {
    name: selected ? selected.name + (color ? ' · ' + gemName(asHex(color)) : '') : null,
    selected,
    color,
    open
  };
}
function renderGemPalette({ initial, secondary = null, actions = [], onApply }) {
  let hex = initial;
  const top = el('div', 'gemTop'),
    preview = el('div', 'gemPreview'),
    caption = el('div'),
    label = el('strong');
  caption.append(el('small', 'muted', 'Призматический гем'), label);
  top.append(preview, caption);
  if (secondary) top.append(secondary);
  const editor = el('div', 'gemEdit'),
    color = el('input'),
    code = el('input');
  color.type = 'color';
  color.setAttribute('aria-label', 'Свой цвет');
  code.placeholder = '#RRGGBB';
  code.maxLength = 7;
  code.setAttribute('aria-label', 'HEX');
  editor.append(color, code);
  const rgb = ['R', 'G', 'B'].map(channel => {
    const l = el('label', '', channel),
      input = el('input');
    input.type = 'number';
    input.min = 0;
    input.max = 255;
    input.step = 1;
    l.append(input);
    editor.append(l);
    return input;
  });
  const search = el('input', 'gemSearch');
  search.placeholder = 'Поиск по названию или HEX · ' + data.gems.length + ' цвета';
  search.type = 'search';
  const grid = el('div', 'gems'),
    buttons = el('div', 'line');
  const apply = btn(
    'Применить гем',
    () => onApply(asRgb(hex)),
    'white applyGem'
  );
  buttons.append(...actions, apply);
  const choices = data.gems.map(g => {
    const b = btn(g.name, () => update(g.hex), 'gem');
    b.prepend(diamond(g.hex));
    b.title = g.name + ' · ' + g.hex;
    grid.append(b);
    return { g, b };
  });
  function update(value, source) {
    hex = value.toUpperCase();
    apply.disabled = false;
    label.textContent = gemName(hex);
    preview.replaceChildren(diamond(hex));
    enter(preview);
    color.value = hex;
    if (source !== code) code.value = hex;
    const bytes = asRgb(hex);
    rgb.forEach((v, i) => {
      if (v !== source) v.value = bytes[i];
    });
    for (const { g, b } of choices) {
      b.classList.toggle('picked', g.hex === hex);
      b.setAttribute('aria-pressed', g.hex === hex);
    }
  }
  color.oninput = () => update(color.value);
  code.oninput = () => {
    if (!/^#?[0-9a-f]{6}$/i.test(code.value)) {
      apply.disabled = true;
      return;
    }
    update('#' + code.value.replace('#', ''), code);
  };
  for (const v of rgb)
    v.oninput = () => {
      if (rgb.some(a => a.value === '' || !a.validity.valid)) {
        apply.disabled = true;
        return;
      }
      update(asHex(rgb.map(a => Number(a.value))), v);
    };
  search.oninput = () => {
    const newlyVisible = [];
    for (const { g, b } of choices) {
      const wasHidden = b.hidden;
      b.hidden = !(g.name + ' ' + (g.nameRu ?? '') + ' ' + g.hex).toLowerCase().includes(search.value.trim().toLowerCase());
      if (wasHidden && !b.hidden) newlyVisible.push(b);
    }
    revealGrid(grid, choices.map(({b}) => b), { quick: true, only: newlyVisible });
  };
  body.append(top, editor, search, grid, buttons);
  revealGrid(grid, choices.map(({b}) => b));
  update(hex);
}

const arcDefs = {
  ...publicArcanaDefinitions,
  drow_ranger: {
    name: 'Dread Retribution',
    styles: ['Dread Retribution', 'Master of Madness'],
    occupiedSlots: ['weapon']
  }
};
function arcTitle(id) {
  return arcDefs[id]?.name || arcanaNames[id];
}
function lockedSlots(id) {
  return arcDefs[id] ? arcanaOccupiedSlots(arcDefs[id]) : [];
}
function styleLabel(id, style) {
  const label = arcanaStyleName(arcDefs[id], style);
  return label.replace(/^.* · Style (\d+)$/, 'Стиль $1').replace(' · Without pet', ' · Без питомца');
}
function arcSummary(id, selection) {
  const title = arcTitle(id);
  const variant = arcDefs[id] ? styleLabel(id, selection.style) : gemName(asHex(selection.color));
  return title === variant ? title : title + ' · ' + variant;
}
function arcPicture(id) {
  const p = pic(art(id, 'arcana'));
  const image = p.querySelector('img');
  image.onerror = () => {
    image.onerror = null;
    image.src = art(id, 'portrait');
  };
  return p;
}
function arcCard(grid) {
  const id = hero.id,
    d = arcDefs[id];
  if (!d) return gemCard(grid);
  const active = gear.arcana;
  const c = el('article', 'card arcCard' + (active ? ' equipped' : '')),
    main = btn('', openArcana),
    info = el('div', 'info');
  info.append(el('small', '', 'Аркана · ' + hero.name), el('b', 'arcana', d.name));
  const image = arcPicture(id);
  image.append(el('div', 'tag', active ? '✓ Надето' : 'Аркана'));
  main.title = d.name;
  main.append(image, info);
  const foot = btn(
    active ? (d.styles.length > 1 ? styleLabel(id, active.style) : 'Изменить') : 'Выбрать аркану',
    openArcana,
    'fx'
  );
  foot.prepend(icon('star'));
  foot.append(el('span', '', active ? '›' : '+'));
  c.append(main, foot);
  grid.append(c);
}
function openArcana() {
  const id = hero.id,
    d = arcDefs[id],
    active = gear.arcana;
  modal(d.name);
  const box = el('div', 'arcChooser'),
    controls = el('div', 'arcControls'),
    picture = arcPicture(id);
  const choice = active ? structuredClone(active) : { style: arcanaStyleIds(d)[0] };
  const ids = arcanaStyleIds(d);
  controls.append(
    el('strong', '', hero.name),
    el('small', 'muted', ids.length > 1 ? 'Выберите стиль' : 'Доступный стиль')
  );
  const styles = el('div', 'arcStyles');
  for (const [index, value] of ids.entries()) {
    const b = btn(
      styleLabel(id, value),
      () => {
        choice.style = value;
        for (const other of styles.children) other.setAttribute('aria-pressed', String(other === b));
        enter(picture);
      },
      'arcStyle'
    );
    b.setAttribute('aria-pressed', String(choice.style === value));
    b.dataset.style = String(value);
    styles.append(b);
  }
  controls.append(styles);
  if (id === 'drow_ranger') {
    const select = el('select');
    select.setAttribute('aria-label', 'Арбалет');
    select.add(new Option('Dread Retribution', '37144'));
    select.add(new Option('Sepulchral Stalker', '34594'));
    choice.weaponId ??= '37144';
    select.value = choice.weaponId;
    select.onchange = () => (choice.weaponId = select.value);
    controls.append(el('small', 'muted', 'Арбалет'), select);
  }
  if (id === 'rubick') {
    const label = el('label', 'row'),
      input = el('input');
    input.type = 'checkbox';
    input.checked = choice.stolenEffects === true;
    input.onchange = () => (choice.stolenEffects = input.checked);
    label.append(input, 'Эффекты украденных заклинаний');
    controls.append(label, el('small', 'muted', 'Изменятся также эффекты у исходных героев.'));
  }
  if (d.withoutPet) controls.append(el('small', 'muted', 'Редактор поддерживает вариант без питомца.'));
  const occupied = lockedSlots(id);
  if (occupied.length)
    controls.append(
      el(
        'p',
        '',
        'Аркана займёт слот «' +
          occupied.map(k => names[k] || k).join(', ') +
          '». После снятия вернётся выбранный предмет.'
      )
    );
  box.append(picture, controls);
  const actions = el('div', 'line');
  const remove = btn(
    'Снять аркану',
    () => {
      delete gear.arcana;
      close();
      draw(false);
    },
    'removeArcana'
  );
  remove.disabled = !active;
  actions.append(
    remove,
    btn(
      active ? 'Применить' : 'Надеть аркану',
      () => {
        selectVariant();
        gear.arcana = choice;
        close();
        draw(false);
      },
      'white applyArcana'
    )
  );
  body.append(box, actions);
  enter(picture);
}

const loadKinetics = kineticCatalog(id => api('/api/stances?heroId=' + encodeURIComponent(id)));
function appendKineticSocket(card, owner, slot, row, title, eligible) {
  const chosen = row.kineticGemName || row.kineticGemId;
  const button = btn('', open, 'fx kineticSocket');
  button.dataset.kineticSlot = slot;
  button.title = 'Кинетический гем · ' + title;
  button.append(icon('kinetic'), el('span','effectLabel',chosen || 'Кинетический гем'), el('span','',chosen ? '›' : '+'));
  card.append(button);
  function apply(gem) {
    selectVariant();
    gear[slot] = withKinetic(gear[slot] || {},gem);
  }
  async function open() {
    const heading = 'Кинетический гем · ' + title;
    modal(heading);
    const ticket = revision;
    body.append(el('p','muted','Проверка совместимых гемов…'));
    // Even if the mounted catalogue is offline a previously saved gem can be removed.
    if (row.kineticGemId) body.append(btn('Снять кинетический гем', () => { apply(null); close(); draw(false); }));
    if (!eligible) {
      body.firstElementChild.textContent = 'Этот предмет больше не поддерживает кинетические гемы.';
      return;
    }
    try {
      const gems = await loadKinetics(owner.id);
      if (ticket !== revision || !dlg.open || hero.id !== owner.id) return;
      picker(heading,gems,row.kineticGemId,apply,{kinetic:true});
      if (!gems.length) body.prepend(el('p','muted','Для этого героя нет совместимых кинетических гемов.'));
    } catch {
      if (ticket !== revision || !dlg.open) return;
      body.firstElementChild.textContent = 'Не удалось загрузить кинетические гемы.';
      body.append(btn('Повторить',open));
    }
  }
}
function heroCards(grid) {
  arcCard(grid);
  syncSet(hero,gear);
  const sets = baseSets(hero,arcDefs[hero.id],arcanaNames[hero.id],gear.arcana,data.arcanas[hero.id] !== false);
  card(
    grid, hero.id === 'tiny' ? names.fullSets : names.sets, sets, sets.find(s => s.id === gear.sets),
    set => {
      selectVariant();
      gear = state.gear[hero.id] = equipSet(hero,gear,set);
    }, null
  );
  grid.lastElementChild.classList.add('baseSetCard');
  const order =
    hero.id === 'tidehunter'
      ? ['weapon', 'belt', 'offhand_weapon', 'arms', 'costume', 'back', 'head']
      : ['armor', 'belt', 'arms', 'head', 'offhand_weapon', 'shoulder', 'weapon'];
  const rank = s => (order.includes(s) ? order.indexOf(s) : 99);
  function modelCards() {
    const persona = data.heroes.find(h => h.baseHeroId === hero.id);
    if (persona)
      card(
        grid,
        'Костюм',
        [{ id: persona.id, name: persona.name, src: art(persona.id, 'portrait') }],
        null,
        v => {
          if (v) choose(v.id);
        },
        null
      );
  }
  const slots = hero.id === 'tiny'
    ? ['weapon', ...Object.keys(tinyStages)].filter(slot => hero.slots.includes(slot) || hero.entitySlots?.[slot])
    : [...hero.slots].sort((a, b) => rank(a) - rank(b));
  for (const slot of slots) {
    if (hero.id === 'tidehunter' && slot === 'back') modelCards();
    if (gear.arcana && lockedSlots(hero.id).includes(slot)) continue;
    const title = slotLabel(hero, slot),
      row = gear[slot] || {};
    const items = hero.items
      .filter(i => i.slot === slot && !i.isDefault)
      .map(i => ({
        ...i,
        src: i.imageInventory ? '/api/item-icon?heroId=' + hero.id + '&itemId=' + encodeURIComponent(i.id) : null,
        disabled: Boolean(itemUnsupported(i)),
        reason: itemUnsupported(i)
      }));
    const current = items.find(i => i.id === row.itemId),
      defaultItem = hero.items.find(i => i.slot === slot && i.isDefault),
      base = current || defaultItem;
    const defaultSrc = hero.id === 'tiny' && hero.entitySlots?.[slot] && defaultItem?.imageInventory
      ? '/api/item-icon?heroId=tiny&itemId=' + encodeURIComponent(defaultItem.id)
      : null;
    const effects = data.effects.filter(e => base?.effects?.includes(e.id)),
      nextEffect = (e, color) => {
        selectVariant();
        gear[slot] = { ...row, ...effectRow(e, color) };
      };
    card(
      grid,
      title,
      items,
      current,
      i => {
        selectVariant();
        delete gear.sets;
        if (hero.entitySlots?.[slot]) previewFormByHero.set(hero.id, 'entity:' + slot);
        const item = i ?? hero.items.find(i => i.slot === slot && i.isDefault);
        gear[slot] = replaceWearable(row, item, i?.id);
      },
      effects.length ? effectControl(morphlingArms(hero, slot) ? (language==='en'?'Whole body effect · Arms':'Эффект на всё тело · Руки') : 'Эффект · ' + title, effects, row, nextEffect) : null,
      defaultSrc
    );
    const eligible = (!row.itemId || !!current) && kineticSlotAvailable(hero,slot,base);
    if (eligible || row.kineticGemId) appendKineticSocket(grid.lastElementChild,hero,slot,row,title,eligible);
  }
}
function globals(grid) {
  for (const k of pages[state.page]) {
    let current = state.globals[k],
      title = names[k] || data.world.categories.find(c => c.id === k)?.name || k;
    const baseWard = k === 'ward' ? defaultWard(data.world.items) : null,
      candidates = k === 'emblem'
        ? emblemPanelItems(data.world.items, current)
        : data.world.items.filter(i => i.category === k && !i.isDefaultWard);
    let items = candidates
      .flatMap(i =>
        (i.styles?.length ? i.styles : [{ id: i.styleId || '0' }]).map(s => ({
          id: i.id + '_' + s.id,
          source: i.id,
          styleId: s.id,
          name: (i.legacyAttack ? 'Сохранённый эффект атаки · ' : '') + i.name +
            (i.styles?.length > 1 ? ' · ' + s.name : ''),
          emblemAttackId: i.emblemAttackId,
          disabled: !i.available || s.available === false,
          reason: s.reason || i.reason,
          src: '/api/cosmetic-icon?id=' + i.id + '&styleId=' + s.id
        }))
      );
    const effects = data.world.courierEffects || [];
    card(
      grid,
      title,
      items,
      items.find(i => i.id === current?.id + '_' + current?.styleId),
      i => {
        pickWorldItem(state.globals, k, i, data.world.items);
      },
      k === 'ward' && (current || baseWard) && effects.length
        ? effectControl('Эффект варда', effects, current ?? {}, (e, color) => pickWardEffect(state.globals, data.world.items, e, color))
        : k === 'courier' && current && effects.length
          ? effectControl('Эффект курьера', effects, current, (e, color) => Object.assign(current, effectRow(e, color)))
          : undefined,
      baseWard ? '/api/cosmetic-icon?id=' + encodeURIComponent(baseWard.id) + '&styleId=' + encodeURIComponent(baseWard.styleId || '0') : null,
      { emblems: k === 'emblem', worldCategory: k }
    );
    grid.lastElementChild.dataset.worldCategory = k;
  }
}
function panel(right, title, desc) {
  let p = el('section', 'panel');
  p.append(el('h3', '', title), el('p', '', desc));
  right.append(p);
  return p;
}
function controls(right) {
  const x = (state.extras[hero.id] ??= { level: 0, xp: 0, chat: [], taunts: [] });
  right.append(
    btn('Сбросить героя', () => {
      delete state.gear[hero.id];
      delete state.extras[hero.id];
      draw(false);
      toast('Настройки сброшены');
    })
  );
  right.firstChild.prepend(icon('reset'));
  const p = panel(right, 'Выбор тира', 'Настройте уровень героя и опыт до следующего уровня.');
  function slider(label, key, max) {
    let l = el('label'),
      line = el('div', 'line', label),
      v = el('span'),
      r = el('input');
    r.type = 'range';
    r.max = max;
    r.value = x[key];
    line.append(v);
    l.append(line, r);
    p.append(l);
    r.oninput = () => {
      x[key] = +r.value;
      refresh();
      save();
    };
    return [v, r];
  }
  const [level, lv] = slider('Уровень', 'level', 30),
    [xp, exp] = slider('Опыт до следующего уровня', 'xp', 1000);
  function refresh() {
    level.textContent = x.level || 'Откл.';
    exp.disabled = !x.level || x.level === 30;
    xp.textContent = exp.disabled ? '0 / 0' : x.xp + ' / 1000';
    exp.parentNode.style.opacity = exp.disabled ? 0.5 : 1;
  }
  refresh();
  const chat = panel(right, 'Колесо чата', '9 фраз'),
    line = el('div', 'line');
  chat.prepend(line);
  line.append(
    chat.querySelector('h3'),
    btn('Базовые фразы ›', () => {
      x.chat = [];
      draw(false);
    })
  );
  function select(parent, items, array, i, mark, clr) {
    let r = el('div', 'row'),
      s = el('select'),
      m = el('i', '', mark);
    m.style.color = clr;
    for (let a of items) s.add(new Option(a, a));
    s.value = array[i] || items[0];
    s.onchange = () => {
      array[i] = s.value;
      save();
    };
    s.setAttribute('aria-label', mark + ' ' + (i + 1));
    r.append(m, s);
    parent.append(r);
  }
  const phrases = [
    'Оставить стандартную',
    'Хорошо сыграно!',
    'Спасибо!',
    'Отлично!',
    'Нужна помощь!',
    'Назад!',
    'Атакуем!',
    'Противник ушёл!',
    'Пушим!',
    'Удачи!'
  ];
  ['#b0682f', '#b0682f', '#a4d6e0', '#a4d6e0', '#e9c344', '#e9c344', '#688fda', '#b065cd', '#db5554'].forEach((c, i) =>
    select(chat, phrases, x.chat, i, '▼▼◆◆✦✦✪◉✪'[i], c)
  );
  const ta = panel(right, 'Насмешки', 'При беге, бездействии и телепортации.');
  ['Бег', 'Покой', 'ТП'].forEach((m, i) => select(ta, ['Откл.', 'Автоматически'], x.taunts, i, m, '#aaa'));
  ta.append(el('p', '', 'Тир, фразы и насмешки сохраняются только в пресете. В VPK не входят.'));
  right.append(btn('Предпросмотр 3D', show3d));
}
function draw(animate = true) {
  hero = get(state.id);
  gear = state.gear[hero.id] ??= {};
  if (animate) sidebar();
  const root = $('#content');
  root.replaceChildren();
  if (state.page === 'hero') {
    const variants = data.heroes.filter(h => family(h) === family(hero));
    if (variants.length > 1 && hero.id !== 'tidehunter') {
      let tabs = el('div', 'tabs');
      for (const v of variants) {
        let b = btn(
          v.isPersona ? (v.id === 'antimage_persona1' ? 'The Disciple’s Path' : v.name) : 'Base',
          () => choose(v.id),
          v.id === hero.id ? 'chosen' : ''
        );
        b.prepend(img(art(v.id)));
        tabs.append(b);
      }
      root.append(tabs);
    }
    let layout = el('div', 'layout'),
      grid = el('div', 'cards'),
      right = el('div', 'right');
    layout.append(grid, right);
    root.append(layout);
    heroCards(grid);
    controls(right);
  } else if (state.page === 'tweaks') {
    renderTweaks(root,{state,save,api,language});
  } else {
    let grid = el('div', 'cards global');
    root.append(grid);
    globals(grid);
  }
  if (animate) {
    root.querySelectorAll('.cards').forEach(grid => revealGrid(grid, grid.querySelectorAll(':scope > .card')));
    root.querySelectorAll('.right>*').forEach((n, i) => enter(n, i + 2));
  }
  save();
}
async function waitJob(url, values, path, active = () => true, onUpdate = () => {}) {
  let j = await api(url, values);
  for (let i = 0; i < 600; i++) {
    if (!active()) return null;
    onUpdate(j);
    if (j.status === 'error') throw Error(j.error);
    if (j.status === 'ready') return j;
    await new Promise(r => setTimeout(r, 450));
    if (!active()) return null;
    j = await api(path + j.id);
  }
  throw Error('Превышено время ожидания');
}
function show3d() {
  const subject = hero;
  modal('3D · ' + subject.name);
  const r = revision;
  const status = el('p', '', 'Подготовка модели…'), stage = el('div');
  status.dataset.panelTechnical = '';
  stage.id = 'stage';
  const forms = subject.id === 'tiny'
    ? Object.keys(tinyStages).filter(slot => subject.entitySlots?.[slot])
    : Object.keys(subject.entitySlots ?? {});
  let form;
  if (forms.length) {
    const label = el('label', 'previewForm', 'Модель');
    form = el('select');
    form.setAttribute('aria-label', 'Модель для 3D-просмотра');
    form.add(new Option(subject.id === 'tiny' ? 'Основная модель' : subject.name, 'normal'));
    for (const slot of forms) form.add(new Option(slotLabel(subject, slot), 'entity:' + slot));
    const previous = previewFormByHero.get(subject.id);
    if (previous && [...form.options].some(o => o.value === previous)) form.value = previous;
    else if (subject.id === 'tiny') form.value = 'entity:' + forms[0];
    label.append(form);
    body.append(label);
  }
  body.append(status, stage);
  const selections = payload().selections.filter(s => s.heroId === subject.id);
  if (!selections.length)
    selections.push({
      heroId: subject.id,
      itemId: null,
      slot: Object.keys(subject.defaultSlotModels || {})[0] || subject.slots[0]
    });
  const active = () => r === revision;
  async function load() {
    const canvas = el('canvas');
    const previewForm = form?.value;
    if (form) form.disabled = true;
    preview?.dispose();
    preview = null;
    status.textContent = 'Подготовка модели…';
    stage.hidden = false;
    stage.replaceChildren(canvas);
    try {
      const job = await waitJob('/api/preview', {
        mode: 'set',
        partsOnly: true,
        selections,
        ...(previewForm?.startsWith('entity:') ? { previewForm } : {})
      }, '/api/previews/', active);
      if (!active()) return;
      const { ModelPreview } = await import('./preview.mjs');
      if (!active()) return;
      preview = new ModelPreview(canvas, stage, { metadataProvider: createViewerMetadataProvider(api, get) });
      await preview.loadScene(job, '/api/previews/' + job.id, '');
      if (active()) status.textContent = 'Вращение — мышь · Масштаб — колесо';
    } catch (e) {
      if (active()) {
        status.textContent = e.message;
        stage.hidden = true;
      }
    } finally {
      if (active() && form) form.disabled = false;
    }
  }
  if (form) form.onchange = () => {
    previewFormByHero.set(subject.id, form.value);
    load();
  };
  load();
}
function presets() {
  modal('Пресеты');
  let name = el('input'),
    line = el('div', 'line');
  name.placeholder = 'Название пресета';
  name.maxLength = 80;
  line.append(
    name,
    btn(
      'Сохранить',
      () => {
        try {
          const n = name.value.trim();
          if (!n) throw Error('Введите название');
          const all = JSON.parse(localStorage.getItem('panel.presets') || '[]');
          all.unshift({ id: crypto.randomUUID(), name: n, state });
          localStorage.setItem('panel.presets', JSON.stringify(all));
          presets();
        } catch (e) {
          name.placeholder = e.message;
          name.focus();
        }
      },
      'white'
    )
  );
  body.append(line);
  let all = JSON.parse(localStorage.getItem('panel.presets') || '[]');
  if (!all.length) body.append(el('p', '', 'Сохраните текущий набор героев и косметики.'));
  for (let entry of all) {
    let row = el('div', 'line');
    const presetButton = btn(entry.name, () => {
        state = structuredClone(entry.state);
        state.defaultsVersion = 1;
        migrateLegacySlots(state, data.heroes);
        migrateWorldSelections(state, data.world.items);
        expand(false);
        draw();
        close();
      });
    presetButton.dataset.panelRaw = '';
    row.append(presetButton,
      btn('Удалить', e => {
        if (e.currentTarget.dataset.confirm !== 'true') {
          e.currentTarget.dataset.confirm = 'true';
          e.currentTarget.textContent = 'Подтвердить';
          return;
        }
        localStorage.setItem('panel.presets', JSON.stringify(all.filter(i => i.id !== entry.id)));
        presets();
      })
    );
    body.append(row);
  }
}
function download(job) {
  let a = el('a', 'white', job.packageType?.endsWith('-zip') ? 'Скачать ZIP' : 'Скачать VPK');
  a.href = '/api/jobs/' + job.id + '/download';
  a.download = '';
  return a;
}

let installing = false, building = false;
function showPanelBuildFailure(target, heading, error) {
  // A separate heading and native diagnostic avoids multiline template
  // mismatches and lets the locale change while a job is in progress.
  const detail=el('span','buildFailureDetail',' '+(error?.message ?? String(error)));
  detail.dataset.panelBuildDiagnostic='';
  target.replaceChildren(el('span','',heading),detail);
}
function panelBuildWarning(message) {
  const warning=el('p','',message);
  warning.dataset.panelBuildDiagnostic='';
  return warning;
}
const buildBell = new Audio('/09279.mp3');
buildBell.preload = 'auto';
let lastBellJob;
function ringWhenReady(job) {
  if (job?.status !== 'ready' || !job.id || lastBellJob === job.id) return;
  lastBellJob = job.id;
  try {
    buildBell.currentTime = 0;
    buildBell.play().catch(error => console.warn('Build sound unavailable', error));
  } catch (error) { console.warn('Build sound unavailable', error); }
}
function refreshInstall() {
  const b = $('#install');
  b.disabled = building || installing || (!lastJob && !data.previous);
  b.title = lastJob
    ? 'Установить последнюю успешную сборку'
    : data.previous
      ? 'Установить pak14_dir.vpk из Загрузок'
      : 'Сначала создайте VPK';
}
async function installVpk(job, msg, journal = null) {
  if (installing) return;
  installing = true;
  refreshInstall();
  msg.textContent = 'Установка в Dota 2…';
  let pending = true;
  const poll = async final => {
    if (!job || !journal) return;
    try {
      const current = await api('/api/jobs/' + job.id);
      if (pending || final) journal.update(current.logs);
    } catch {}
  };
  if (job && journal) journal.update(job.logs);
  const pollTimer = job && journal ? setInterval(() => poll(false), 350) : null;
  let installFailed = false, installError = "";
  try {
    const result = await api('/api/desktop/install', job ? { jobId: job.id } : { previous: true });
    if (!result.unchanged) center.done('install',job);
    const files = result.files ?? [result];
    const label = files.length > 1
      ? (result.unchanged ? 'Все файлы уже установлены' : 'Все VPK установлены')
      : (result.unchanged ? 'Уже установлен' : 'VPK установлен');
    msg.replaceChildren(el('strong', 'installed', label));
    for (const file of files) {
      if (files.length > 1) msg.append(el('p', '', file.unchanged ? 'Уже установлен' : 'VPK установлен'));
      msg.append(el('p', 'destination', file.target));
      if (file.backup) msg.append(el('p', 'destination', 'Резервная копия · ' + file.backup));
    }
    if (!msg.isConnected || !dlg.open) toast(label);
  } catch (e) {
    installFailed = true;
    installError=e.message;
    showPanelBuildFailure(msg,'Ошибка установки.',e);
    if (job) msg.append(el('br'), download(job));
    if (!msg.isConnected || !dlg.open) toast('Не удалось установить VPK. Повторите через «Установить VPK».');
  } finally {
    pending = false;
    if (pollTimer !== null) clearInterval(pollTimer);
    await poll(true);
    if (installFailed) journal?.fail('install-failed',installError);
    installing = false;
    refreshInstall();
  }
}
function installLatest() {
  const job = lastJob;
  modal('Установка VPK');
  const message = el('div', 'installStatus');
  body.append(message);
  if (job) {
    const journal = createBuildConsole();
    body.append(journal.node);
    journal.reset();
    installVpk(job, message, journal);
  }
  else {
    const journal = createBuildConsole();
    message.append(
      el('p', 'destination', 'Загрузки → ' + data.destination + '\\pak14_dir.vpk'),
      btn('Установить pak14_dir.vpk', () => { journal.reset(); installVpk(null, message, journal); }, 'white')
    );
    body.append(journal.node);
  }
}
function build(previousVpk = null) {
  if (building) return;
  modal('Создать VPK');
  const dataOut = payload(),
    sel = el('select'),
    line = el('div', 'line'),
    msg = el('p'),
    journal = createBuildConsole();
  for (let n = 2; n < 100; n++) sel.add(new Option('pak' + String(n).padStart(2, '0') + '_dir.vpk', n));
  sel.value = typeof previousVpk === 'string' ? previousVpk : '14';
  const issues = desktopBuildIssues(data, dataOut, arcTitle);
  body.append(
    el(
      'p',
      '',
      'Предметы и эффекты · ' + dataOut.selections.length + '     /     Косметика · ' + dataOut.cosmetics.length
    )
  );
  if (!dataOut.selections.length && !dataOut.cosmetics.length && !dataOut.tweaks.length) {
    body.append(el('p', '', 'Выберите предметы для сборки.'));
    return;
  }
  if (!issues.length && state.globals.weather && !state.globals.terrain) {
    body.append(el('p', '', 'Выберите ландшафт в разделе «Мир» для сборки погоды.'));
    return;
  }
  msg.dataset.panelTechnical = '';
  const runBuild = async installAfter => {
      if (building || installing) return;
      building = true;
      journal.reset();
      refreshInstall();
      run.disabled = runInstall.disabled = sel.disabled = true;
      msg.textContent = 'Идёт сборка…';
      $('#build').disabled = true;
      try {
        lastJob = await waitJob('/api/build', { ...dataOut, vpkNumber: Number(sel.value) }, '/api/jobs/',
          () => true, job => journal.update(job.logs));
        const finishedJob = lastJob;
        center.done('build',finishedJob,dataOut);
        ringWhenReady(finishedJob);
        if (installAfter) await installVpk(finishedJob, msg, journal);
        else {
          msg.replaceChildren(
            el('p', '', 'Сборка готова. Файлы не установлены.'),
            download(finishedJob),
            btn('Установить VPK', () => installVpk(finishedJob, msg, journal), 'white')
          );
        }
        const notes=[...(finishedJob.stockProjectiles??[]),...(finishedJob.animationFallbacks??[])];
        if(notes.length){
          const details=el('details','');
          details.append(el('summary','',(language==='en'?'Stock effects and animations retained':'Сохранены стандартные эффекты и анимации')+' · '+notes.length));
          for(const n of notes)details.append(panelBuildWarning(n.hero+' · '+n.item+' · '+(n.detail??n.modifier)));
          msg.append(details);
        }
        for (const warning of [...(lastJob.unsupportedNative || []), ...(lastJob.warnings || [])])
          msg.append(panelBuildWarning(warning));
        refreshInstall();
      } catch (e) {
        journal.fail('failed',e.message);
        showPanelBuildFailure(msg,'Сборка не завершена. Именно эта сборка не установлена.',e);
      } finally {
        building = false;
        run.disabled = runInstall.disabled = sel.disabled = false;
        $('#build').disabled = false;
        refreshInstall();
      }
  };
  const run = btn('Собрать VPK', () => runBuild(false), 'white');
  const runInstall = btn('Собрать и установить', () => runBuild(true));
  run.disabled = runInstall.disabled = issues.length > 0;
  line.append(sel, run, runInstall);
  body.append(el('p', 'destination', 'Папка модов · ' + data.destination), line, msg, journal.node);
  if (issues.length) {
    const issueBox = el('div', 'buildIssues');
    issueBox.append(el('strong', '', 'Исправьте недоступные позиции перед сборкой'));
    for (const issue of issues) {
      const row = el('div', 'buildIssue');
      const text = el('div');
      text.append(el('b', '', issue.label), el('p', '', issue.reason));
      row.append(text, btn('Снять', () => {
        if (issue.kind === 'hero') {
          const slots = state.gear[issue.row.heroId];
          if (slots) {
            delete slots[issue.row.slot];
            delete slots.sets;
          }
        } else {
          const key = Object.keys(state.globals).find(k => state.globals[k]?.id === issue.row.id);
          if (key) delete state.globals[key];
        }
        draw(false);
        build(sel.value);
      }));
      issueBox.append(row);
    }
    body.append(issueBox);
  }
  for (const s of dataOut.selections) {
    const h = get(s.heroId);
    body.append(
      el(
        'p',
        '',
        (h?.name ?? s.heroId) +
          ' · ' +
          (s.arcana
            ? (h && arcTitle(h.id) ? arcSummary(h.id, s.arcana) : 'Аркана')
            : h?.items.find(i => i.id === s.itemId)?.name || s.itemId || names[s.slot] || s.slot) +
          (s.effectIds?.length ? ' + FX' : '') +
          (s.kineticGemId ? ' + ' + (state.gear[s.heroId]?.[s.slot]?.kineticGemName || s.kineticGemId) : '')
      )
    );
  }
  for (const s of dataOut.cosmetics) body.append(el('p', '', data.world.items.find(i => i.id === s.id)?.name || s.id));
  if(dataOut.tweaks.length) {
    body.append(el('p','','Твики · '+dataOut.tweaks.length));
    for (const id of dataOut.tweaks) body.append(el('p','',minifyMods.find(m=>m.id===id)?.name||id));
  }
}
const center=createCenter({data,el,btn,icon,art,img,modal,dlg,close,choose,payload,lang:()=>language,presets,
  reset(){
    state.gear={}; state.extras={}; state.globals={};
    state.tweaks=[]; state.minifyExternal=[];
    draw();
    close();
  }
});
for (const [id, title, fn] of [
  ['install', 'Установить VPK', installLatest],
  ['build', 'Создать VPK', build],
  ['presets', 'Пресеты', presets],
  ['account', 'Кабинет', center.account],
  ['notice', '', () => center.notifications()],
  [
    'lang',
    language.toUpperCase(),
    () => {
      language = panelLanguage.set(language === 'ru' ? 'en' : 'ru');
      center.sync();
      $('#lang').replaceChildren(icon('lang'), language.toUpperCase());
      if (state.page === 'tweaks') draw(false);
      toast('Язык сменён · ' + language.toUpperCase());
    }
  ]
]) {
  const b = $('#' + id);
  b.append(icon(id), title);
  b.onclick = fn;
}
draw();
refreshInstall();
