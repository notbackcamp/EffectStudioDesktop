import { localizeBuildDiagnostic } from './build-diagnostics.mjs';

// Real build events, supplied by the owning local server job; no simulated progress.
export const buildLogLabels = Object.freeze({
  'stock-projectiles':'Сохранены общие эффекты предметов',
  'stock-animations':'Использованы стандартные анимации',
  queued: 'Сборка поставлена в очередь',
  validate: 'Проверка выбранных предметов и эффектов',
  resolve: 'Разрешение моделей и эффектов',
  extract: 'Извлечение и обработка ресурсов',
  item: 'Предмет',
  relocate: 'Перенос ссылок на ресурсы',
  merge: 'Слияние моделей',
  cosmetics: 'Применение дополнительной косметики',
  pack: 'Упаковка VPK',
  ready: 'Сборка завершена',
  warning: 'Предупреждение',
  failed: 'Ошибка сборки',
  'install-check': 'Проверка готового VPK',
  'install-copy': 'Копирование во временный файл',
  'install-backup': 'Сохранение резервной копии',
  'install-ready': 'Установка VPK завершена',
  'install-unchanged': 'Этот VPK уже установлен',
  'install-failed': 'Ошибка установки'
});
const buildLogLabelsEn = Object.freeze({
  'stock-projectiles':'Shared item effects preserved',
  'stock-animations':'Default animations retained',
  queued:'Build queued', validate:'Validating selected items and effects',
  resolve:'Resolving models and effects', extract:'Extracting and processing assets',
  item:'Item', relocate:'Relocating asset references', merge:'Merging models',
  cosmetics:'Applying additional cosmetics', pack:'Packing VPK', ready:'Build completed',
  warning:'Warning', failed:'Build error', 'install-check':'Verifying built VPK',
  'install-copy':'Copying to a temporary file', 'install-backup':'Saving backup',
  'install-ready':'VPK installation completed', 'install-unchanged':'This VPK is already installed',
  'install-failed':'Installation error'
});
const diagnosticEntry = entry => ['warning','failed','install-failed'].includes(entry.code)
  || entry.level === 'error' || entry.level === 'warn';
export function formatBuildLogEntry(entry, language='ru', original=false) {
  const title = language==='en' ? (buildLogLabelsEn[entry.code] ?? 'Build') : (buildLogLabels[entry.code] ?? 'Сборка');
  const detail = entry.detail && (diagnosticEntry(entry) && !original ? localizeBuildDiagnostic(entry.detail,language) : entry.detail);
  return buildLogTime(entry)+'  '+title+(detail ? ' · '+detail : '');
}
export function buildLogTime(entry) {
  const date = new Date(entry.at);
  const two = n => String(n).padStart(2, '0');
  return two(date.getHours()) + ':' + two(date.getMinutes()) + ':' +
    two(date.getSeconds()) + '  +' + (entry.elapsedMs / 1000).toFixed(1) + 's';
}

export function createBuildConsole(doc = document) {
  const node = doc.createElement('details');
  node.className = 'buildConsole';
  const heading = doc.createElement('summary');
  heading.textContent = 'Журнал сборки';
  const copy = doc.createElement('button');
  copy.type = 'button';
  copy.className = 'buildLogCopy';
  copy.textContent = 'Копировать лог';
  const originalCopy = doc.createElement('button');
  originalCopy.type = 'button';
  originalCopy.className = 'buildLogCopy';
  originalCopy.textContent = 'Копировать исходную диагностику';
  originalCopy.style.marginLeft = '6px';
  originalCopy.style.display = 'none';
  const lines = doc.createElement('div');
  lines.className = 'buildLogLines';
  lines.setAttribute('role','log');
  lines.setAttribute('aria-live','polite');
  lines.tabIndex=0;
  node.append(heading, copy, originalCopy, lines);
  let entries = [], started = Date.now(), originalError = '';
  const timers = new Map();
  const refreshOriginal = () => originalCopy.style.display =
    (originalError || entries.some(entry=>diagnosticEntry(entry) && entry.detail)) ? '' : 'none';
  function paint() {
    const top = lines.scrollTop;
    const follow = lines.scrollHeight - top - lines.clientHeight < 36;
    const children = entries.map(entry => {
      const row = doc.createElement('div');
      row.className = 'buildLogRow ' + (entry.level === 'error' ? 'logError' : entry.level === 'warn' ? 'logWarn' : '');
      row.dataset.code = entry.code;
      const timestamp = doc.createElement('span');
      timestamp.className = 'buildLogTime';
      timestamp.textContent = buildLogTime(entry);
      const label = doc.createElement('span');
      label.className = 'buildLogText';
      const stage = doc.createElement('b');
      stage.textContent = buildLogLabels[entry.code] ?? 'Сборка';
      label.append(stage);
      if (entry.detail) {
        const detail = doc.createElement('span');
        detail.className = 'buildLogDetail';
        // Info rows contain actual names/paths/counts. Only warnings and
        // errors are diagnostic prose eligible for template translation.
        if (diagnosticEntry(entry)) detail.dataset.panelBuildDiagnostic = '';
        else detail.dataset.panelRaw = '';
        detail.textContent = ' · ' + entry.detail;
        label.append(detail);
      }
      row.append(timestamp,label);
      return row;
    });
    lines.replaceChildren(...children);
    lines.scrollTop = follow ? lines.scrollHeight : top;
    refreshOriginal();
  }
  async function copyLog(button, original = false) {
    // Format from stable entries using the active locale, not DOM timing.
    const language=doc.documentElement.lang === 'en' ? 'en' : 'ru';
    const rows=entries.map(entry=>formatBuildLogEntry(entry,language,original));
    if (original && originalError && !entries.some(entry=>entry.detail===originalError))
      rows.push(originalError);
    const text=rows.join('\n');
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const area=doc.createElement('textarea');
        area.value=text;
        area.className='buildLogCopyFallback';
        node.append(area);
        area.select();
        const result=doc.execCommand('copy');
        area.remove();
        if (!result) throw new Error('copy failed');
      }
      button.textContent='Лог скопирован';
    } catch { button.textContent='Не удалось скопировать лог'; }
    clearTimeout(timers.get(button));
    timers.set(button,setTimeout(()=>button.textContent=original?'Копировать исходную диагностику':'Копировать лог',1800));
  }
  copy.onclick = () => copyLog(copy);
  originalCopy.onclick = () => copyLog(originalCopy,true);
  return {
    node, lines,
    reset() {
      entries=[]; originalError=""; started=Date.now(); lines.replaceChildren(); refreshOriginal(); node.open=true;
    },
    update(logs) {
      if (!logs?.length || (entries.length && entries.at(-1).seq >= logs.at(-1).seq)) return;
      entries=logs.slice(-128);
      paint();
    },
    fail(code='failed', detail='') {
      if (detail) originalError=String(detail);
      refreshOriginal();
      if (entries.at(-1)?.code === code) return;
      const at=Date.now();
      entries=[...entries,{seq:(entries.at(-1)?.seq??0)+1,at,elapsedMs:at-started,code,level:'error',detail}].slice(-128);
      paint();
    }
  };
}
