import { history } from './studio-history.mjs';

const key = 'effect.desktop.activity.v1';
const day = d => [d.getFullYear(), d.getMonth()+1, d.getDate()].join('-');
export function days(now = new Date()) {
  return Array.from({length:7}, (_,i) => new Date(now.getFullYear(),now.getMonth(),now.getDate()+i-6));
}
export function summary({selections=[],cosmetics=[],tweaks=[]}={}) {
  return {
    heroes: [...new Set(selections.map(i=>i.heroId))],
    items: selections.filter(i=>i.itemId).length,
    arcana: selections.filter(i=>i.arcana).length,
    effects: [...selections,...cosmetics].reduce((n,i)=>n+(i.effectIds?.length||0),0),
    world: cosmetics.length, tweaks: tweaks.length
  };
}
export function record(stats, type, job, loadout, now = new Date()) {
  const building = type==='build';
  if (building && (job?.status!=='ready' || !job.id || stats.recent?.includes(job.id))) return stats;
  const next = {...stats, [type]:(stats[type]||0)+1};
  const event = {type, time:now.getTime(), read:false};
  if (building) {
    next.recent = [job.id,...(stats.recent||[])].slice(0,64);
    next.heroes = {...stats.heroes};
    const {heroes} = summary(loadout);
    event.count = heroes.length;
    for (const id of heroes) next.heroes[id] = (next.heroes[id]||0)+1;
    next.week = Object.fromEntries(days(now).map(d=>[day(d),stats.week?.[day(d)]||0]));
    next.week[day(now)]++;
  }
  next.events = [event,...(stats.events||[])].slice(0,40);
  return next;
}

export function createCenter({data,el,btn,icon,img,art,modal,dlg,close,choose,payload,lang,presets,reset}) {
  const t = (ru,en)=>lang()==='ru'?ru:en;
  const bell = document.querySelector('#notice');
  const version = data.version;
  function read(name, fallback) {
    try { return JSON.parse(localStorage.getItem(name)) ?? fallback; } catch { return fallback; }
  }
  let stats = read(key,{});
  const events = ()=>stats.events||[];
  const unread = ()=>Number(!stats.seen?.includes(version))+events().filter(e=>!e.read).length;
  function sync() {
    const n = unread();
    bell.classList.toggle('has-news',n>0);
    bell.title = t('Уведомления','Notifications')+(n?' · '+n:'');
    bell.setAttribute('aria-label',bell.title);
  }
  function save(){
    try { localStorage.setItem(key,JSON.stringify(stats)); } catch { /* Session only */ }
    sync();
  }
  function done(...args) {
    try { stats=record(stats,...args); save(); } catch (error) { console.warn('Activity log',error); }
  }
  function open(title,cls) {
    const body = modal(title);
    dlg.classList.add('studioCenter',cls);
    const root=el('div','sc');
    root.dataset.panelRaw='';
    body.append(root);
    return root;
  }
  const label=e=>e.type==='build'?t('Сборка VPK готова','VPK build ready'):t('VPK установлен','VPK installed');
  const stamp=e=>new Date(e.time).toLocaleString(lang(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  function activity(e, interactive=false) {
    const row=interactive?btn('',()=>{e.read=true;save();row.classList.remove('fresh');updateRead();},'scRow'):el('div','scRow');
    row.classList.toggle('fresh',interactive&&!e.read);
    row.append(icon(e.type),el('span','',label(e)),el('small','',stamp(e)));
    return row;
  }
  function account() {
    const root=open(t('Кабинет','Account'),'scProfile');
    const s=summary(payload());
    const head=el('div','scRow scHead');
    head.append(icon('star'),el('strong','','Effect Studio Desktop'),btn('v'+version+'  ›',()=>notifications(true)));
    root.append(head);
    const grid=el('div','scGrid');
    for(const [name,n,id,fn] of [
      [t('Собрано VPK','VPK builds'),stats.build,'build'],
      [t('Установок','Installs'),stats.install,'install'],
      [t('Пресетов','Presets'),read('panel.presets',[]).length,'presets',presets]
    ]){
      const card=fn?btn('',fn,'scCard'):el('div','scCard');
      card.append(icon(id),el('small','',name),el('b','',String(n||0)));
      grid.append(card);
    }
    const split=el('div','scSplit'), chart=el('div','scCard'),list=el('div','scCard');
    chart.append(el('strong','',t('Сборки за 7 дней','Builds over 7 days')));
    const bars=el('div','scBars'),week=days(),values=week.map(d=>stats.week?.[day(d)]||0);
    week.forEach((d,i)=>{
      const bar=el('div'),fill=el('i');
      fill.style.height=(2+65*values[i]/Math.max(1,...values))+'px';
      bar.append(el('small','',String(values[i])),fill,el('small','',d.toLocaleDateString(lang(),{weekday:'short'})));
      bars.append(bar);
    });
    chart.append(bars);
    list.append(el('strong','',t('Чаще всего в сборках','Most built heroes')));
    for(const [id,n] of Object.entries(stats.heroes||{}).sort((a,b)=>b[1]-a[1]).slice(0,3)){
      const h=data.heroes.find(h=>h.id===id);
      if(!h) continue;
      const b=btn('',()=>{close();choose(id);},'scRow');
      b.append(img(art(id)),el('span','',h.name),el('small','',n+' ×'));
      list.append(b);
    }
    if(list.childElementCount===1) list.append(el('p','',t('Соберите VPK с героем, и он появится здесь.','Build a VPK with a hero to see them here.')));
    split.append(chart,list);
    root.append(grid,split,el('strong','',t('Текущая сборка','Current loadout')));
    const counts=el('div','scCounts');
    for(const [title,n] of [[t('Герои','Heroes'),s.heroes.length],[t('Предметы','Items'),s.items],[t('Эффекты','Effects'),s.effects],[t('Арканы','Arcanas'),s.arcana],[t('Косметика','Cosmetics'),s.world],[t('Твики','Tweaks'),s.tweaks]]){
      const cell=el('div','',title);
      cell.append(el('b','',String(n))); counts.append(cell);
    }
    root.append(counts);
    if(events().length) root.append(el('strong','',t('Последние действия','Recent activity')),...events().slice(0,3).map(e=>activity(e)));
    const foot=el('div','scFoot');
    const clear=btn(t('Сбросить сборку','Reset loadout'),()=>{
      if(clear.dataset.confirm) return reset();
      clear.dataset.confirm='yes';
      clear.textContent=t('Подтвердить сброс','Confirm reset');
    });
    foot.append(btn(t('История обновлений','Version history'),()=>notifications(true)),clear);
    root.append(foot);
  }
  function seen(){
    stats.seen=[...new Set([...(stats.seen||[]),version])];
    save();
  }
  function updateRead(){
    const mark=dlg.querySelector('.scMark');
    if(mark) mark.hidden=!unread();
  }
  function notifications(all=false){
    const root=open(t('Уведомления','Notifications'),'scBell');
    const tabs=el('div','scTabs');
    tabs.append(btn(t('События','Inbox'),()=>notifications(),all?'':'white'),
      btn(t('История обновлений','Version history'),()=>notifications(true),all?'white':''));
    root.append(tabs);
    if(!all){
      root.append(btn(t('Прочитать всё','Mark all as read'),()=>{
        events().forEach(e=>e.read=true); seen(); notifications();
      },'scMark'));
      updateRead();
    }
    const tags={fix:t('Фикс','Fix'),new:t('Новое','New'),important:t('Важное','Important'),info:t('Информация','Info'),upgrade:t('Улучшение','Improvement')};
    for(const [v,tag,ru,en] of history){
      if(!all && v!==version) continue;
      const box=el('details','scRelease'),line=el('summary','scRow');
      line.append(el('strong','','v'+v),el('small','scTag '+tag,tags[tag]));
      if(v===version){
        line.append(el('small','',t('Установлено','Installed')));
        line.classList.toggle('fresh',!stats.seen?.includes(v));
        box.ontoggle=()=>{ if(box.open){seen();line.classList.remove('fresh');updateRead();} };
      }
      box.append(line,el('p','',t(ru,en)));
      root.append(box);
    }
    if(!all) root.append(...events().map(e=>activity(e,true)));
  }
  sync();
  return {account, notifications, done, sync};
}
