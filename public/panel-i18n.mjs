import { translations as legacy } from './i18n-strings.mjs';
import { translate as legacyTranslate } from './i18n.mjs';
import { localizeBuildDiagnostic } from './build-diagnostics.mjs';

// Panel-only labels, authored once in Russian and kept by stable DOM identity.
const chrome = Object.freeze({
  "Панель": "Panel",
  "Загрузка каталога…": "Loading catalog…",
  "Состояние": "Status",
  "Повторить": "Retry",
  "Этот предмет больше не поддерживает кинетические гемы.": "This item no longer supports kinetic gems.",
  "Бездействие под контролем": "Disabled idle",
  "Пятая способность": "Fifth ability",
  "Шестая способность": "Sixth ability",
  "Появление статуи": "Statue spawn",
  "Кинетический гем": "Kinetic gem",
  "Без кинетического гема": "No kinetic gem",
  "Снять кинетический гем": "Remove kinetic gem",
  "Проверка совместимых гемов…": "Checking compatible gems…",
  "Для этого героя нет совместимых кинетических гемов.": "No compatible kinetic gems for this hero.",
  "Не удалось загрузить кинетические гемы.": "Could not load kinetic gems.",
  "Язык редактора": "Interface language",
  "Язык интерфейса": "Interface language",
  "Закрыть": "Close",
  "Герой или аркана": "Hero or Arcana",
  "Поиск героя": "Search heroes",
  "Основной атрибут героя": "Hero primary attribute",
  "С арканой": "With Arcana",
  "Без атрибута": "No attribute",
  "Все": "All",
  "Сила": "Strength",
  "Ловкость": "Agility",
  "Интеллект": "Intelligence",
  "Универсальные": "Universal",
  "Звук": "Sound",
  "Интерфейс": "Interface",
  "Мир": "World",
  "Герои": "Heroes",
  "Оружие": "Weapon",
  "Вторая рука": "Off-hand",
  "Броня": "Armor",
  "Руки": "Arms",
  "Пояс": "Belt",
  "Голова": "Head",
  "Спина": "Back",
  "Плечи": "Shoulders",
  "Ездовое животное": "Mount",
  "Тело": "Body",
  "Шея": "Neck",
  "Прочее": "Miscellaneous",
  "Хвост": "Tail",
  "Ноги": "Legs",
  "Костюм": "Costume",
  "Перчатки": "Gloves",
  "Призыв": "Summon",
  "Демон": "Demon",
  "Превращение": "Transformation",
  "Оружие II": "Weapon II",
  "Вторая рука II": "Off-hand II",
  "Базовые сеты": "Base sets",
  "Полные сеты": "Full sets",
  "Versus-экраны": "Versus screens",
  "Интерфейсы": "HUD skins",
  "Рошан": "Roshan",
  "Варды": "Wards",
  "Курьеры": "Couriers",
  "Комментаторы": "Announcers",
  "Серии убийств": "Mega kills",
  "Эмблемы": "Emblems",
  "Атаки эмблем": "Emblem attacks",
  "Музыка": "Music",
  "Ландшафты": "Terrains",
  "Шейдеры карты": "Map effects",
  "Погода": "Weather",
  "Герои не найдены": "No heroes found",
  "Поиск": "Search",
  "Поиск по названию сета": "Search by set name",
  "Арканы": "Arcanas",
  "Аркана": "Arcana",
  "По умолчанию": "Default",
  "Ничего не найдено": "Nothing found",
  "Без эффекта": "No effect",
  "Недоступно": "Unavailable",
  "Доступно": "Available",
  "Недоступно в этой панели": "Unavailable in this panel",
  "Свой цвет": "Custom color",
  "Исходный цвет": "Original color",
  "Выбрать гем": "Choose gem",
  "Не удалось подготовить аркану. Проверьте desktop.log и целостность файлов Dota 2.": "Could not prepare the Arcana. Check desktop.log and the Dota 2 game files.",
  "Заменить базового героя": "Replace base hero",
  "Перекрасить свою аркану": "Recolor owned Arcana",
  "Режим арканы": "Arcana mode",
  "Снять аркану": "Remove Arcana",
  "Цвет": "Color",
  "Выбери гем, задай свой цвет или оставь оригинальный цвет эффекта.": "Choose a gem, set a custom color, or keep the effect's original color.",
  "Назад": "Back",
  "Призматический гем": "Prismatic gem",
  "Применить гем": "Apply gem",
  "✓ Надето": "✓ Equipped",
  "Изменить": "Change",
  "Выбрать аркану": "Choose Arcana",
  "Выберите стиль": "Choose a style",
  "Доступный стиль": "Available style",
  "Арбалет": "Crossbow",
  "Эффекты украденных заклинаний": "Effects for stolen spells",
  "Изменятся также эффекты у исходных героев.": "Effects on the original heroes will also change.",
  "Редактор поддерживает вариант без питомца.": "The editor supports the version without the pet.",
  "Надеть аркану": "Equip Arcana",
  "Применить": "Apply",
  "Эффект курьера": "Courier effect",
  "Эффект варда": "Ward effect",
  "Сохранённый эффект атаки": "Saved attack effect",
  "Эффект атаки": "Attack effect",
  "Без питомца": "Without pet",
  "Призрачный стиль": "Ghost style",
  "призрачный стиль": "Ghost style",
  "Сбросить героя": "Reset hero",
  "Настройки сброшены": "Settings reset",
  "Выбор тира": "Hero tier",
  "Настройте уровень героя и опыт до следующего уровня.": "Adjust the hero level and experience toward the next level.",
  "Уровень": "Level",
  "Опыт до следующего уровня": "XP to next level",
  "Откл.": "Off",
  "Колесо чата": "Chat wheel",
  "9 фраз": "9 phrases",
  "Базовые фразы ›": "Default phrases ›",
  "Оставить стандартную": "Keep default",
  "Хорошо сыграно!": "Well played!",
  "Спасибо!": "Thank you!",
  "Отлично!": "Nice!",
  "Нужна помощь!": "Need help!",
  "Назад!": "Get back!",
  "Атакуем!": "Attack!",
  "Противник ушёл!": "Enemy missing!",
  "Пушим!": "Push!",
  "Удачи!": "Good luck!",
  "Насмешки": "Taunts",
  "При беге, бездействии и телепортации.": "While running, idle, or teleporting.",
  "Бег": "Run",
  "Покой": "Idle",
  "ТП": "Teleport",
  "Автоматически": "Automatic",
  "Тир, фразы и насмешки сохраняются только в пресете. В VPK не входят.": "Tier, chat lines, and taunts are saved in presets only. They are not included in the VPK.",
  "Предпросмотр 3D": "3D preview",
  "Превышено время ожидания": "Request timed out",
  "Подготовка модели…": "Preparing model…",
  "Модель": "Model",
  "Модель для 3D-просмотра": "Model for 3D preview",
  "Основная модель": "Base model",
  "Вращение — мышь · Масштаб — колесо": "Rotate — mouse · Zoom — mouse wheel",
  "Пресеты": "Presets",
  "Название пресета": "Preset name",
  "Сохранить": "Save",
  "Введите название": "Enter a name",
  "Сохраните текущий набор героев и косметики.": "Save the current hero and cosmetic configuration.",
  "Удалить": "Delete",
  "Подтвердить": "Confirm",
  "Скачать ZIP": "Download ZIP",
  "Скачать VPK": "Download VPK",
  "Установить последнюю сборку": "Install latest build",
  "Установить pak14_dir.vpk из Загрузок": "Install pak14_dir.vpk from Downloads",
  "Сначала создайте VPK": "Create a VPK first",
  "Установка в Dota 2…": "Installing in Dota 2…",
  "Уже установлен": "Already installed",
  "VPK установлен": "VPK installed",
  "Все VPK установлены": "All VPK files installed",
  "Все файлы уже установлены": "All files are already installed",
  "Не удалось установить VPK. Повторите через «Установить VPK».": "Could not install VPK. Retry with “Install VPK”.",
  "Установка VPK": "VPK installation",
  "Установить pak14_dir.vpk": "Install pak14_dir.vpk",
  "Создать VPK": "Create VPK",
  "Выберите предметы для сборки.": "Choose items to build.",
  "Выберите ландшафт в разделе «Мир» для сборки погоды.": "Choose a terrain in the World section to build weather effects.",
  "Собрать и установить": "Build and install",
  "Собрать VPK": "Build VPK",
  "Сборка готова. Файлы не установлены.": "Build ready. Files have not been installed.",
  "Идёт сборка…": "Building…",
  "Для установки комплекта следуйте INSTALL.txt внутри ZIP.": "Follow INSTALL.txt inside the ZIP to install the package.",
  "Исправьте недоступные позиции перед сборкой": "Resolve unavailable selections before building",
  "Снять": "Remove",
  "Кабинет · Локальный профиль": "Account · Local profile",
  "Сбросить всю сборку": "Reset entire build",
  "Подтвердить сброс": "Confirm reset",
  "Установить VPK": "Install VPK",
  "Кабинет": "Account",
  "Состояние студии": "Studio status",
  "Тир, фразы и насмешки хранятся локально. Панель использует категории и предметы из Effect Studio.": "Tier, chat lines, and taunts are stored locally. The panel uses Effect Studio's categories and items.",
  "Язык сменён": "Language changed",
  "Готов": "Ready",
  "готов": "ready",
  "недоступен": "unavailable",
  "Сбросить": "Reset",
  "Аркана недоступна": "Arcana unavailable",
  "Предмет отсутствует в текущем каталоге": "Item is no longer in the current catalog",
  "Особый предмет недоступен как обычная косметика": "Special item cannot be equipped as a regular cosmetic",
  "Герой отсутствует в текущем каталоге": "Hero is no longer in the current catalog",
  "Слот предмета изменился": "The item's slot has changed",
  "Косметика отсутствует или недоступна": "Cosmetic is missing or unavailable",
  "Стиль отсутствует в текущем каталоге": "Style is missing from the current catalog",
  "Стиль недоступен": "Style unavailable",
  "Предмет или базовая модель слота отсутствуют в текущем каталоге": "The item or its base-slot model is missing from the current catalog",
  "Предмет не принадлежит выбранной личности": "The item does not belong to the selected persona",
  "Модель арканы или персоны не поддерживается как обычный предмет": "This Arcana or persona model is unsupported as a regular cosmetic",
  "Для этого особого предмета требуется отдельный режим арканы или персоны": "This special item requires a dedicated Arcana or persona mode",
  "Базовый предмет": "Default item",
  "База героя": "Base hero",
  "Кабан": "Boar",
  "Ястреб": "Hawk",
  "Паучки": "Spiderlings",
  "Скелеты": "Skeletons",
  "Призываемое существо": "Summoned creature",
  "Духи Exorcism": "Exorcism spirits",
  "Форма дракона": "Dragon form",
  "Эйдолоны": "Eidolons",
  "Медведь": "Bear",
  "Истинная форма": "True form",
  "Волки": "Wolves",
  "Форма волка": "Wolf form",
  "Форма героя": "Hero form",
  "Треанты": "Treants",
  "Яйцо Supernova": "Supernova egg",
  "Форма голема": "Golem form",
  "Надгробие и зомби": "Tombstone and zombies",
  "Фамильяры": "Familiars",
  "Голем": "Golem",
  "Твики": "Tweaks",
  "С эффектом атаки": "With attack effect",
  "Установить последнюю успешную сборку": "Install latest successful build",
  "Настройки": "Settings",
  "Эффект": "Effect",
  "с эффектом атаки": "with attack effect",
  "Резервная копия": "Backup",
  "Папка модов": "Mods folder",
  "Загрузки": "Downloads",
  "Базовая": "Default",
  "Базовый": "Default",
  "Предметы и эффекты": "Items and effects",
  "Косметика": "Cosmetics",
  "Неизвестный герой": "Unknown hero",
  "Цвета": "Colors",
  "Осталось": "Remaining",
  "Подготовка": "Preparing",
  "Установка": "Installing",
  "Ошибка": "Error",
  "Выберите предмет": "Choose an item",
  "Сборка": "Build",
  "Вариант": "Variant",
  "Гем": "Gem",
  "Стадия роста": "Growth stage",
  "Поиск твиков": "Search tweaks",
  "Доступные": "Available",
  "Недоступные": "Unavailable",
  "Выбрано": "Selected",
  "Визуальные": "Visual",
  "Частично": "Partial",
  "Недоступно в этой версии": "Unavailable in this version",
  "Каталог Minify": "Minify catalog",
  "Включить": "Enable",
  "Выключить": "Disable",
  "Сведения": "Details",
  "Журнал сборки": "Build log",
  "Копировать лог": "Copy log",
  "Лог скопирован": "Log copied",
  "Не удалось скопировать лог": "Could not copy log",
  "Проверка выбранных предметов и эффектов": "Validating selected items and effects",
  "Сборка поставлена в очередь": "Build queued",
  "Разрешение моделей и эффектов": "Resolving models and effects",
  "Извлечение и обработка ресурсов": "Extracting and processing assets",
  "Предмет": "Item",
  "Перенос ссылок на ресурсы": "Relocating asset references",
  "Слияние моделей": "Merging models",
  "Применение дополнительной косметики": "Applying additional cosmetics",
  "Упаковка VPK": "Packing VPK",
  "Сборка завершена": "Build completed",
  "Предупреждение": "Warning",
  "Ошибка сборки": "Build error",
  "Сборка не завершена. Именно эта сборка не установлена.": "Build failed. This build was not installed.",
  "Ошибка установки.": "Installation failed.",
  "Копировать исходную диагностику": "Copy original diagnostics",
  "Проверка готового VPK": "Verifying built VPK",
  "Копирование во временный файл": "Copying to a temporary file",
  "Сохранение резервной копии": "Saving backup",
  "Установка VPK завершена": "VPK installation completed",
  "Этот VPK уже установлен": "This VPK is already installed",
  "Ошибка установки": "Installation error"
});
const ruUI = new Map([
  ['Base','База'], ['Workshop candidate changes a particle, not a wearable model','Конкурсный вариант меняет эффект, а не модель предмета'],
  ['Unknown cosmetic','Неизвестная косметика'], ['Unknown cosmetic style','Неизвестный стиль косметики'],
  ['Unavailable cosmetic effect','Эффект косметики недоступен'], ['Unavailable item style','Стиль предмета недоступен'],
  ['Unavailable effect','Эффект недоступен'], ['Unknown hero','Герой не найден'],
  ['Invalid RGB','Некорректный RGB'], ['Choose at least one cosmetic','Выберите хотя бы один предмет косметики'],
  ['No inventory image','Изображение предмета отсутствует'], ['Inventory image not found','Изображение предмета не найдено']
]);
const englishRules = [
  [/^((?:.*?:\s*)?)использован оригинальный ресурс Dota 2 вместо отсутствующего серверного шаблона\. Анимация может отличаться\.$/i,m=> m[1]+'The original Dota 2 asset replaces the missing server template. Animation may differ.'],
  [/^(Твики|Выбрано)\s*·\s*(\d+)$/,m=>chrome[m[1]]+' · '+m[2]],
  [/^(Предмет|Слияние моделей|Упаковка VPK|Сборка завершена|Предупреждение|Ошибка сборки|Ошибка установки)(\s*[·:—–(].+)$/,
    (m,c)=>chrome[m[1]]+m[2]],

  [/^(\d+) предмет(?:ов|а)?$/,m=>m[1]+(m[1]==='1'?' item':' items')],
  [/^(\d+) (?:цветов|цвета|цвет)$/,m=>m[1]+(m[1]==='1'?' color':' colors')],
  [/^Поиск по названию или HEX · (\d+) цвета$/,m=>'Search by name or HEX · '+m[1]+' colors'],
  [/^Стиль (\d+)$/,m=>'Style '+m[1]],
  [/^Способность (\d+)$/,m=>'Ability '+m[1]],
  [/^Героев в сборке — (.+)$/,m=>'Heroes in build — '+m[1]],
  [/^Героев — (.+?) · Персон — (.+?) · Косметики — (.+)$/,m=>'Heroes — '+m[1]+' · Personas — '+m[2]+' · Cosmetics — '+m[3]],
  [/^Сборщик VPK — (готов|недоступен) · Просмотр 3D — (готов|недоступен)$/,m=>'VPK builder — '+chrome[m[1]]+' · 3D viewer — '+chrome[m[2]]],
  [/^Предметы и эффекты · (\d+)\s*\/\s*Косметика · (\d+)$/,m=>'Items and effects · '+m[1]+'     /     Cosmetics · '+m[2]],
  [/^Аркана займёт слот «(.+)». После снятия вернётся выбранный предмет\.$/,
    (m,convert)=>'The Arcana occupies the “'+m[1].split(', ').map(convert).join(', ')+'” slot. The selected item will return when it is removed.'],
  [/^Сборка не завершена\. Именно эта сборка не установлена\.\s*([\s\S]*)$/, m=>'Build failed. This build was not installed. '+localizeBuildDiagnostic(m[1],'en')],
  [/^Ошибка установки\.\s*([\s\S]*)$/, m=>'Installation failed. '+localizeBuildDiagnostic(m[1],'en')],
  [/^Нет ресурсов HUD:\s*(.*)$/,m=>'Missing HUD resources: '+m[1]],
  [/^Нет ресурса Dota:\s*(.*)$/,m=>'Missing Dota resource: '+m[1].replace(/; Нет ресурса Dota:/g,'; Missing Dota resource:')],
  [/^Разные ресурсы заменяют один путь:\s*(.*)$/,m=>'Different assets replace the same path: '+m[1]],
  [/^Не найден путь базовой вещи для слота (.+?)\. Задай defaultSlotModels в каталоге\.$/,m=>'Base-slot model is missing for '+m[1]+'. Specify defaultSlotModels in the catalog.'],
  [/^Слот предмета изменился:\s*(.*)$/,m=>'The item’s slot has changed: '+m[1]],
  [/^Эффект недоступен для этого предмета:\s*(.*)$/,m=>'Effect unavailable for this item: '+m[1]],
  [/^Загрузки\s*→\s*(.*)$/,m=>'Downloads → '+m[1]],
  [/^(.+?):\s*(Предмет.*|Герой.*|Модель арканы.*|Не найден путь.*|Для этого особого предмета.*|Эффект недоступен.*|Слот предмета изменился.*)$/,
    (m,c)=>m[1]+': '+c(m[2],true)]
];
function preserveWhitespace(raw,value) {
  const match=raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return match[1]+value+match[3];
}
export function translatePanelText(raw,language,official = new Map(),technical = false) {
  if(typeof raw!=='string' || !raw.trim()) return raw;
  const text=raw.trim();
  function convert(value,tech=technical) {
    if(value.startsWith('· ')) return '· '+convert(value.slice(2),tech);
    if(language==='ru') {
      const minifyWarning=value.match(/^Minify: local cosmetic VPK \((\d+) resources\)\. Game compatibility was not tested; Valve may change mounted resources\.$/);
      if(minifyWarning) return 'Minify: локальный косметический VPK ('+minifyWarning[1]+' ресурсов). Совместимость с игрой не проверена; Valve может изменить ресурсы.';
      if(official.has(value)) return official.get(value);
      if(ruUI.has(value)) return ruUI.get(value);
      if(value.includes(' · ')) return value.split(' · ').map(s=>convert(s,tech)).join(' · ');
      return value;
    }
    if(Object.hasOwn(chrome,value)) return chrome[value];
    if(Object.hasOwn(legacy,value)) return legacy[value];
    for(const [test,rule] of englishRules) {
      const match=value.match(test);
      if(match) return rule(match,convert);
    }
    // Compound labels retain actual hero/item/effect names.
    if(value.includes(' · ')) {
      let parts=value.split(' · ');
      const out=parts.map(part=>convert(part,tech)).join(' · ');
      if(out!==value) return out;
    }
    // Native diagnostic details may include resource paths and quoted IDs.
    // Reuse the legacy technical translations only for those diagnostic nodes.
    return tech && /[А-Яа-яЁё]/.test(value) ? legacyTranslate(value,'en') : value;
  }
  return preserveWhitespace(raw,convert(text));
}
export function initPanelLanguage(doc = document, storage = localStorage) {
  let language;
  try { language=storage.getItem('editorLang'); } catch {}
  language=language==='en'?'en':'ru';
  const official = new Map(), texts=new WeakMap(), attributes=new WeakMap();
  const selectors='[placeholder],[aria-label],[title]';
  const rawSelector='[data-panel-raw],#lang';
  const techSelector='[data-panel-technical],.buildIssues,.unavailableReason,#toast,.installStatus';
  let observer;
  const watch = () => observer.observe(doc.body,{
    subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['placeholder','aria-label','title']
  });
  const apply = () => {
    observer?.disconnect();
    doc.documentElement.lang=language;
    const walker=doc.createTreeWalker(doc.body,doc.defaultView.NodeFilter.SHOW_TEXT);
    for(let node; (node=walker.nextNode());) {
      const parent=node.parentElement;
      if(!parent || parent.closest(rawSelector) || ['STYLE','SCRIPT'].includes(parent.tagName)) continue;
      const old=texts.get(node), current=node.nodeValue;
      const raw=old && current===old.output ? old.raw : current;
      const output=parent.closest('[data-panel-build-diagnostic]')
        ? localizeBuildDiagnostic(raw,language)
        : translatePanelText(raw,language,official,Boolean(parent.closest(techSelector)));
      texts.set(node,{raw,output});
      if(current!==output) node.nodeValue=output;
    }
    for(const element of doc.querySelectorAll(selectors)) {
      if(element.closest('[data-panel-raw]')) continue;
      const previous=attributes.get(element)??{};
      for(const name of ['placeholder','aria-label','title']) {
        if(!element.hasAttribute(name)) continue;
        const current=element.getAttribute(name), old=previous[name];
        const raw=old && current===old.output ? old.raw : current;
        const output=translatePanelText(raw,language,official,Boolean(element.closest(techSelector))||element.matches('.option:disabled'));
        previous[name]={raw,output};
        if(current!==output) element.setAttribute(name,output);
      }
      attributes.set(element,previous);
    }
    watch();
  };
  observer=new doc.defaultView.MutationObserver(apply);
  apply();
  return {
    get language(){return language;},
    set(next) {
      if(!['ru','en'].includes(next)) return language;
      language=next;
      try { storage.setItem('editorLang',next); } catch {}
      apply();
      return language;
    },
    setOfficialNames(entries) {
      for(const entry of entries) if(entry?.name && entry.nameRu && entry.nameRu!==entry.name)
        official.set(entry.name,entry.nameRu);
      apply();
    },
    apply
  };
}
