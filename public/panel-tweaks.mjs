import { revealGrid } from './panel-grid-motion.mjs';
import { normalizedTweaks } from './minify-catalog.mjs';
let query='', started=null;
const el=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
const symbols={
  wave:'M2 12h3l3-7 4 14 4-14 3 7h3',
  speaker:'M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6',
  badge:'M12 2l3 5 6 1-4 5 1 7-6-3-6 3 1-7-4-5 6-1zM4 20L20 4',
  taunt:'M4 8q8-11 16 0q1 10-8 12Q3 18 4 8zm4 1v1m8-1v1m-8 4q4 4 8 0M3 21L21 3',
  bubble:'M4 3h16v13H9l-5 4zm4 5h8m-8 4h6M3 21L21 3',
  spray:'M9 10h6v10H8V10zm2-6h5v4h-5zM18 5h1m1 3h2m-5 2h2M3 21L21 3',
  weather:'M4 9q0-5 5-5 3-4 6 0 5 0 5 5v4H4zM7 16l-2 4m7-4-2 4m7-4-2 4M3 21L21 3',
  image:'M3 4h18v16H3zM5 17l5-6 4 4 3-3 3 5m-5-10h.1',
  play:'M3 4h18v16H3zm7 4v8l6-4z',
  font:'M2 20 9 4l7 16M5 14h8m3-4h5m-2 0v10m-3 0h6',
  grid:'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  hero:'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8zM4 21q0-9 8-9 8 0 8 9',
  layout:'M3 3h18v18H3zM3 8h18M3 16h18m6-8v8m5-8v8',
  link:'M8 16l8-8M9 11 5 15a4 4 0 0 0 5 5l4-4m1-3 4-4a4 4 0 0 0-5-5l-4 4',
  book:'M3 4h7l2 2 2-2h7v16h-7l-2 1-2-1H3zM12 6v15',
  sliders:'M3 6h18M3 12h18M3 18h18M7 3v6m8 0v6m-5 0v6',
  stop:'M5 5l14 14m0-14L5 19M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20z'
};
function icon(kind){
  const n=document.createElementNS('http://www.w3.org/2000/svg','svg');
  n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true');
  const p=document.createElementNS('http://www.w3.org/2000/svg','path');
  p.setAttribute('d',symbols[kind]??symbols.sliders);n.append(p);return n;
}
export function renderTweaks(root,{state,save,api,language='ru'}) {
  const ru=language!=='en', tr=(a,b)=>ru?a:b;
  const panel=el('section','tweaksPanel'), toolbar=el('header','tweakToolbar');
  const title=el('div','tweakHeading'), h=el('h2','',tr('Твики','Tweaks')),
    label=el('p','',tr('Каталог Minify · звук, эффекты и интерфейс','Minify catalogue · audio, effects and interface'));
  title.append(h,label);toolbar.append(title);
  const controls=el('div','tweakControls'), find=el('input');
  find.type='search';find.placeholder=tr('Поиск твиков','Search tweaks');find.value=query;
  controls.append(find);toolbar.append(controls);panel.append(toolbar);
  const summary=el('div','tweakSummary'), note=el('p','tweakNote'),
    warning=el('div','tweakSavedWarning'), cards=el('div','tweakCards');
  note.setAttribute('role','status');
  panel.append(summary,note,warning,cards);root.append(panel);
  let companion,external=false;
  const tabs=el('div','minifyTabs'),native=el('button','','Effect Studio'),extra=el('button','','Dota2-Minify'),
    apply=el('button','minifyApply'),result=el('span','minifyResult');
  const pick=el('button','',tr('Указать Minify.exe','Locate Minify.exe'));
  pick.onclick=async()=>{
    pick.disabled=true;
    try{companion=await api('/api/desktop/minify',{pick:true});result.textContent='';draw()}
    catch(e){result.textContent=e.message}finally{pick.disabled=false}
  };
  tabs.append(native,extra,pick,apply,result);controls.append(tabs);
  native.onclick=()=>{external=false;draw()};extra.onclick=()=>{external=true;draw()};
  const selected=()=>external?(state.minifyExternal||[]).filter(id=>companion.ids.includes(id)):normalizedTweaks(state.tweaks), set=id=>{
    const ids=new Set(selected());ids.has(id)?ids.delete(id):ids.add(id);if(ids.has(id)&&['background-image','background-video'].includes(id))ids.delete(id==='background-image'?'background-video':'background-image');
    state[external?'minifyExternal':'tweaks']=[...ids];result.textContent='';save();draw(false)
  };
  apply.onclick=async()=>{
    const ids=selected(), names=mods.filter(m=>ids.includes(m.id)).map(m=>m.name);
    if(!external||!ids.length)return;
    try{
      if(!companion.installed){
        await navigator.clipboard.writeText('Minify.exe patch --number 66 --mods-string "'+names.join(',')+'"');
        result.textContent=tr('Команда скопирована','Command copied');return;
      }
      if(!confirm(tr('Запустить Minify с его настройками? Он может изменить параметры Steam и заменить pak66_dir.vpk.','Run Minify with its settings? It may change Steam options and replace pak66_dir.vpk.')+'\n'+names.join(', ')))return;
      apply.disabled=true;result.textContent=tr('Сборка…','Building…');
      const r=await api('/api/desktop/minify',{ids});
      result.textContent='pak66_dir.vpk · '+r.count;result.title=r.file;
    }catch(error){result.textContent=error.message}finally{apply.disabled=false}
  };
  let drawn=false, mods=null, failed=false;
  function draw(animate=true){
    const chosen=selected();
    tabs.hidden=!companion;pick.hidden=apply.hidden=!external;apply.disabled=!chosen.length;
    native.setAttribute('aria-pressed',String(!external));extra.setAttribute('aria-pressed',String(external));
    apply.textContent=companion?.installed?tr('Собрать в Minify','Build in Minify'):tr('Копировать команду','Copy command');
    cards.replaceChildren();warning.replaceChildren();warning.hidden=true;
    if(mods===null){
      summary.textContent=tr('Выбрано','Selected')+' · '+chosen.length+' / …';
      note.textContent=failed
        ? tr('Не удалось проверить ресурсы. Повтори вход во вкладку.','Unable to check assets. Reopen this tab to retry.')
        : tr('Проверка игровых ресурсов…','Checking installed game resources…');
      return;
    }
    const available=mods.filter(m=>external?companion.ids.includes(m.id):m.available===true), ids=new Set(available.map(m=>m.id)),
      missing=chosen.filter(id=>!ids.has(id)), needle=query.trim().toLowerCase();
    summary.textContent=tr('Выбрано','Selected')+' · '+(chosen.length-missing.length)+' / '+available.length;
    note.textContent=tr('Показаны только твики, доступные с установленными игровыми ресурсами.','Only tweaks supported by installed game resources are shown.');
    if(external){
      note.textContent=companion.installed?tr('Отдельная сборка pak66. Используются настройки Minify.','Separate pak66 using Minify settings.'):tr('Укажи Minify.exe из полной установки или скопируй команду для запуска в папке Minify.','Install Minify and reopen the tab or copy the command to run from its folder.');
      const link=el('a','',tr(' Скачать Minify',' Download Minify'));link.href='https://github.com/egezenn/dota2-minify/releases/latest';link.target='_blank';link.rel='noopener';note.append(link);
    }
    if(missing.length){
      warning.hidden=false;
      warning.append(el('span','',tr('Недоступные сохранённые твики: ','Unavailable saved tweaks: ')+missing.length+'. '+tr('Убери их из текущего набора перед сборкой.','Remove them from the current selection before building.')));
      const clear=el('button','',tr('Убрать недоступные','Remove unavailable'));
      clear.type='button';
      clear.onclick=()=>{state.tweaks=selected().filter(id=>ids.has(id));save();draw(false)};
      warning.append(clear);
    }
    for(const group of ['sound','visual','interface','minify']){
      const rows=available.filter(m=>m.group===group &&
        (!needle || [m.title,m.name,m.description,m.descriptionEn].some(v=>v.toLowerCase().includes(needle))));
      if(!rows.length)continue;
      cards.append(el('h3','tweakGroup',({sound:tr('Звук','Sound'),visual:tr('Визуальные','Visual'),interface:tr('Интерфейс','Interface'),minify:'Dota2-Minify'})[group]));
      for(const m of rows){
        const enabled=chosen.includes(m.id), card=el('article','tweakCard card'+(enabled?' tweakSelected':''));
        card.dataset.tweakId=m.id;card.dataset.status='available';
        const art=el('div','tweakArt');art.append(icon(m.icon));
        if(m.preview){const i=el('img');i.alt='';i.loading='lazy';i.src=m.preview;
          i.onerror=()=>i.remove();art.append(i);}
        const info=el('div','tweakInfo'),name=el('h4','',ru?m.title:m.name);
        info.append(name);
        if(ru)info.append(el('small','tweakOriginal',m.name));
        info.append(el('p','',ru?m.description:m.descriptionEn));
        const status=external?'Minify CLI':m.status==='partial'?tr('Частично','Partial'):tr('Доступно','Available');
        const details=el('div','tweakMeta'),badge=el('span','tweakStatus ready',status);
        details.append(badge,el('span','',external?'pak66':m.count+' '+tr('ресурсов','resources')));
        info.append(details);card.append(art,info);
        const toggle=el('button','tweakToggle',enabled?tr('Выключить','Disable'):tr('Включить','Enable'));
        toggle.setAttribute('aria-pressed',String(enabled));toggle.setAttribute('aria-label',(ru?m.title:m.name)+' — '+(enabled?tr('Выключить','Disable'):tr('Включить','Enable')));
        toggle.onclick=()=>set(m.id);card.append(toggle);cards.append(card);
      }
    }
    if(!cards.childElementCount)cards.append(el('p','tweakEmpty',available.length
      ? tr('Ничего не найдено','No results')
      : tr('Нет доступных твиков для установленных игровых ресурсов.','No tweaks are available for the installed game resources.')));
    if(animate) revealGrid(cards,cards.querySelectorAll('.tweakCard'),{quick:drawn});
    drawn=true;
  }
  find.oninput=()=>{query=find.value;draw()};
  draw();
  // Coalesce overlapping renders (e.g. a language switch). Recheck on each tab
  // visit rather than showing stale or speculative availability from the catalogue.
  started??=Promise.resolve().then(()=>api('/api/desktop/tweaks'))
    .then(data=>{if(!Array.isArray(data?.mods))throw Error('Invalid Minify catalogue');return data})
    .catch(()=>null).finally(()=>{started=null});
  started.then(result=>{
    if(!panel.isConnected)return;
    companion=result?.companion;mods=result?.mods??null;failed=result===null;draw();
  });
}
