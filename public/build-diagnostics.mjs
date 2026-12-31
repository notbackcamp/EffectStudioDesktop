// Build diagnostics are technical data, not ordinary UI labels. Translate only
// known message templates; never translate item names, paths, IDs or native
// exception/stack text by arbitrary word substitutions.
const exact = new Map([
  ['Превышено время работы патчера','Patcher timed out'],
  ['Слишком большой вывод процесса','Process output exceeded the limit'],
  ['Предмет не принадлежит выбранной личности','The item does not belong to the selected persona'],
  ['Недоступная комбинация героя, предмета и эффекта','Unavailable hero, item and effect combination'],
  ['Арканы и персоны исключены из добавления эффектов','Effects cannot be added to Arcanas or personas'],
  ['Модель предмета отсутствует','Item model is missing'],
  ['Дождитесь окончания текущей сборки.','Wait for the current build to finish.'],
  ['Очередь сборок заполнена. Попробуй позже.','The build queue is full. Try again later.'],
  ['Патчер не собран. Запусти build-patcher.bat (.NET 10 SDK).','Patcher is not built. Run build-patcher.bat (.NET 10 SDK).'],
  ['Один courier-эффект в VPK должен иметь один цвет','A courier effect must use one color per VPK'],
  ['Не найден материал призрачного стиля Valve','Valve ghost-style material is missing'],
  ['Герой отсутствует в текущем каталоге','Hero is missing from the current catalog'],
  ['Предмет или базовая модель слота отсутствуют в текущем каталоге','Item or base-slot model is missing from the current catalog'],
  ['Для этого особого предмета требуется отдельный режим арканы или персоны','This special item requires a dedicated Arcana or persona mode'],
  ['Модель арканы или персоны не поддерживается как обычный предмет','Arcana or persona model is unsupported as a regular cosmetic'],
  ['Карта для погоды недоступна','Terrain for the weather effect is unavailable'],
  ['Не найдены партиклы атаки','Attack particles are missing'],
  ['Не найден звуковой банк','Sound bank is missing'],
  ['Не найден архив ландшафта maps/*.vpk','Terrain archive maps/*.vpk is missing'],
  ['Нет подтверждённых путей замены','No verified replacement paths'],
  ['Не найден эффект эмблемы','Emblem effect is missing'],
  ['Пустой VPK-шаблон HUD','Empty HUD VPK template'],
  ['Не найдены базовые партиклы атак','Base attack particles are missing'],
  ['Нет идентификатора HUD','HUD identifier is missing'],
  ['Не найдены файлы Panorama этого HUD','This HUD’s Panorama files are missing'],
  ['Не найден архив ландшафта','Terrain archive is missing'],
  ['В архиве ландшафта нет maps/dota.vmap_c','Terrain archive lacks maps/dota.vmap_c'],
  ['Этот вариант требует изменения масштаба башни','This option requires changing tower scale'],
  ['В установленной Dota не найдены пути замены башен','Tower replacement paths are missing from the installed Dota'],
  ['Этот стиль пока недоступен','This style is not available yet'],
  ['Этот предмет использует события Древних; прямой замены модели в items_game нет','This item uses Ancient events; items_game has no direct model replacement'],
  ['Файл не является корректным VPK.','The file is not a valid VPK.'],
  ['Папка модов занята ссылкой или файлом.','The mod folder is occupied by a link or file.'],
  ['Дождитесь окончания установки.','Wait for the installation to finish.'],
  ['Не найдена папка game/dota.','The game/dota folder was not found.'],
  ['Закройте Dota 2 и проверьте доступ к папке game/dota_russian.','Close Dota 2 and check access to the game/dota_russian folder.'],
  ['Файл не найден. Проверьте путь к игре и повторите сборку.','File not found. Check the game path and rebuild.'],
  ['Внесённые изменения отменены.','Changes have been rolled back.'],
  ['Некорректный комплект VPK. Повторите сборку.','Invalid VPK package. Rebuild it.'],
  ['Для установки нужен готовый файл VPK.','Installation requires a completed VPK file.'],
  ['Недопустимое имя файла. Номер 01 зарезервирован для игры.','Invalid filename. Number 01 is reserved for the game.'],
  ['Недопустимое имя файла.','Invalid filename.'],
  ['Не найдена модель скрытия базовой части','Base-part hiding model is missing'],
  ['Недопустимый путь ресурса','Invalid asset path'],
  ['Неверная сигнатура VPK','Invalid VPK signature'],
  ['Поддерживаются VPK v1/v2','Only VPK v1/v2 is supported'],
  ['Слишком большой каталог VPK','VPK directory is too large'],
  ['Повреждён каталог VPK','Corrupt VPK directory'],
  ['Обрезанная запись VPK','Truncated VPK entry'],
  ['Неверный терминатор VPK','Invalid VPK terminator'],
  ['Обрезанные preload-данные','Truncated preload data'],
  ['Повторный путь VPK','Duplicate VPK path'],
  ['Ресурс превышает 128 MiB','Asset exceeds 128 MiB'],
  ['Для split-VPK нужен файл *_dir.vpk','A split VPK requires its *_dir.vpk file'],
  ['Превышен лимит размера VPK','VPK size limit exceeded'],
  ['Обрезанный Source 2 resource','Truncated Source 2 resource'],
  ['Повреждён каталог Source 2 resource','Corrupt Source 2 resource directory'],
  ['Блок за пределами Source 2 resource','Block outside the Source 2 resource'],
  ['Обрезанный RERL','Truncated RERL'],
  ['Неверный RERL','Invalid RERL'],
  ['Неверная строка RERL','Invalid RERL string'],
  ['Незавершённая строка RERL','Unterminated RERL string'],
  ['Ресурс слишком большой','Asset is too large'],
  ['Превышен размер дерева зависимостей','Dependency tree size limit exceeded'],
  ['Замена базовой вещи для персоны или призываемого существа пока не поддерживается.','Base-item replacement for a persona or summoned entity is not yet supported.'],
  ['Цвет должен содержать три целых числа 0–255','Color must contain three integers from 0 to 255'],
  ['Выбери от 1 до 16 эффектов для вещи','Choose 1 to 16 effects for the item'],
  ['Превышено время ожидания','Request timed out'],
  ['Сборка не найдена','Build not found'],
  ['Файл не найден','File not found'],
  ['Маршрут не найден','Route not found'],
  ['Герой отсутствует','Unknown hero'],
  ['Неизвестный герой','Unknown hero'],
  ['Базовый предмет','Default item'],
  ['База героя','Base hero'],
  ['Недоступная косметика','Unsupported cosmetic'],
  ['Некорректный RGB','Invalid RGB'],
  ['Не удалось прочитать файл.','Could not read the file.'],
  ['Сбой сборки','Build failed'],
  ['Сборка не найдена.','Build not found.'],
  ['Готовая сборка не найдена','Completed build not found'],
  ['Сборка ещё не готова','Build is not ready yet'],
  ['Сборка не готова','Build is not ready'],
  ['Доступно только из локальной панели.','Available only from the local panel.'],
  ['Установка доступна только из локальной панели.','Installation is available only from the local panel.'],
  ['Только для локального приложения','Local application only'],
  ['Origin не разрешён','Origin not allowed'],
  ['Нужна сессия виджета','Widget session required']
]);

// A matched prefix is authored UI prose; its remaining payload is data and
// stays byte-for-byte unchanged (models, filenames, item names, feature IDs).
const prefixes = [
  ['Не найдена модель личности: ','Persona model is missing: '],
  ['Две вещи заменяют один базовый слот: ','Two items replace the same base slot: '],
  ['Не хватает зависимостей дополнения: ','Missing add-on dependencies: '],
  ['Не хватает зависимостей основы слияния: ','Missing model-merge base dependencies: '],
  ['Не хватает зависимостей косметики: ','Missing cosmetic dependencies: '],
  ['Не хватает зависимостей: ','Missing dependencies: '],
  ['Не найдена модель оружия: ','Weapon model is missing: '],
  ['Конфликт ресурса между предметами: ','Asset conflict between items: '],
  ['Не найден партикл замены: ','Replacement particle is missing: '],
  ['Не найдена модель героя: ','Hero model is missing: '],
  ['После переноса не найдены ресурсы: ','Missing assets after relocation: '],
  ['Не найден необязательный ресурс: ','Optional asset is missing: '],
  ['Нет ресурса Dota: ','Missing Dota resource: '],
  ['В Dota не найден базовый путь модели: ','Base model path is missing from Dota: '],
  ['Не найден исходный материал ','Original material is missing: '],
  ['Конфликт косметики: ','Cosmetic conflict: '],
  ['Недопустимый ресурс в HUD: ','Invalid HUD asset: '],
  ['Обнови патчер: требуется ','Update the patcher: required '],
  ['Не найдено кольцо выделения Dota: ','Dota selection ring is missing: '],
  ['Сохранены стандартные реплики без аналога: ','Default voice lines without replacements retained: '],
  ['Нет ресурсов HUD: ','Missing HUD assets: '],
  ['Некорректный архив карты: ','Invalid map archive: '],
  ['Путь назначения занят ссылкой или папкой: ','Destination is occupied by a link or directory: '],
  ['Копия не прошла проверку: ','Copy verification failed: '],
  ['Не удалось проверить резервную копию: ','Could not verify backup: '],
  ['Файл назначения изменился во время установки: ','Destination file changed during installation: '],
  ['Проверка установленного файла не прошла: ','Installed file failed verification: '],
  ['Нет подходящих локальных ресурсов: ','No suitable local assets: '],
  ['Не найдена основа для слияния: ','Model merge base is missing: '],
  ['Не найден скелет героя: ','Hero skeleton is missing: '],
  ['Не найдена модель для слияния: ','Model for merging is missing: '],
  ['Не найдена внешняя геометрия модели: ','External model geometry is missing: '],
  ['Обрезанный VPK: ','Truncated VPK: '],
  ['Восстановлен путь snapshot: ','Restored snapshot path: '],
  ['Путь замены должен находиться в models/heroes/: ','Replacement path must be under models/heroes/: '],
  ['Слот предмета изменился: ','Item slot has changed: '],
  ['Эффект недоступен для этого предмета: ','Effect unavailable for this item: '],
  ['Разные ресурсы заменяют один путь: ','Different assets replace the same path: '],
  ['Запущен старый или несовместимый патчер: ','An outdated or incompatible patcher was started: ']
].sort((a,b)=>b[0].length-a[0].length);
const engToRu = new Map([...exact].map(([ru,en])=>[en,ru]));
const englishNative = new Map([
  ['Unavailable item kinetic gem','Кинетический гем предмета недоступен'],
  ['Kinetic gems require a hero wearable','Кинетический гем можно поставить только в предмет героя'],
  ['Build failed','Сбой сборки'], ['Unknown cosmetic','Неизвестная косметика'],
  ['Unknown cosmetic style','Неизвестный стиль косметики'],
  ['Unknown hero','Герой не найден'], ['Unknown item','Предмет не найден'],
  ['Unsupported cosmetic','Недоступная косметика'],
  ['Unavailable cosmetic effect','Эффект косметики недоступен'],
  ['Unavailable effect','Эффект недоступен'],
  ['Build queue is closed','Очередь сборок закрыта'],
  ['Version mismatch','Несоответствие версии'],
  ['Invalid RGB','Некорректный RGB'], ['This gem has no visual effect','Этот гем не имеет визуального эффекта'],
  ['Build not found','Сборка не найдена']
]);
const untranslated = 'Untranslated native diagnostic. Use “Copy original diagnostics” for the exact text.';
const hasCyrillic = text => /[А-Яа-яЁё]/u.test(text);

function convertEn(value, depth = 0) {
  if (/^Kinetic gem conflict: /.test(value)) return value.replace(/Кинетический:\s*/gi,'');
  if (!value) return value;
  if (depth > 8) return hasCyrillic(value) ? untranslated : value;
  if (exact.has(value)) return exact.get(value);
  let m;
  // Multiline native process diagnostics are common. Keep the actual output
  // (stack, exception name and IDs), not a regex-cropped first line.
  if ((m=value.match(/^Процесс завершился с кодом ([-\w]+):[ \t]*([\s\S]*)$/u)))
    return 'Process exited with code '+m[1]+': '+convertEn(m[2],depth+1);
  if ((m=value.match(/^Запущен старый или несовместимый патчер: ([\s\S]*?)\. Закрой приложение и запусти update\.bat из папки обновления 1\.1\. ([\s\S]*)$/u)))
    return 'An outdated or incompatible patcher was started: '+m[1]+'. Close the application and run update.bat from the 1.1 update folder. '+convertEn(m[2],depth+1);
  if ((m=value.match(/^Путь партикла ([\s\S]+?) не найден\. Подключи игровые VPK с items_game\.txt\.$/u)))
    return 'Particle path '+m[1]+' was not found. Mount the game VPKs containing items_game.txt.';
  if ((m=value.match(/^Не найден путь базовой вещи для слота ([\s\S]+?)\. Задай defaultSlotModels в каталоге\.$/u)))
    return 'Base-slot model is missing for '+m[1]+'. Specify defaultSlotModels in the catalog.';
  if ((m=value.match(/^Выбери от 1 до (\d+) предметов$/u))) return 'Choose 1 to '+m[1]+' items';
  if ((m=value.match(/^У «([\s\S]+?)» нет эффекта: игра на него ссылается, но самого файла в ней нет\.$/u)))
    return '“'+m[1]+'” has no effect: the game references it but the file is absent.';
  if ((m=value.match(/^Общий эффект двух предметов взят от «([\s\S]+?)», а не от «([\s\S]+?)»\.$/u)))
    return 'The shared effect of two items was taken from “'+m[1]+'”, not “'+m[2]+'”.';
  if ((m=value.match(/^Предметы разных героев меняют один общий эффект игры, он остался стандартным: ([\s\S]*)$/u)))
    return 'Items on different heroes change one shared game effect; it remains default: '+m[1];
  if ((m=value.match(/^([\s\S]*?:\s*)?использован оригинальный ресурс Dota 2 вместо отсутствующего серверного шаблона\. Анимация может отличаться\.$/iu)))
    return (m[1]??'')+'The original Dota 2 asset replaces the missing server template. Animation may differ.';
  if ((m=value.match(/^Minify: local cosmetic VPK \((\d+) resources\)\. Game compatibility was not tested; Valve may change mounted resources\.$/u)))
    return value;
  if ((m=value.match(/^([\s\S]+?) Не удалось откатить: ([\s\S]+?)\. Проверьте папку модов и резервные копии\.$/u)))
    return convertEn(m[1],depth+1)+' Could not roll back: '+m[2]+'. Check the mod folder and backups.';
  if ((m=value.match(/^([\s\S]+?) Внесённые изменения отменены\.$/u)))
    return convertEn(m[1],depth+1)+' Changes have been rolled back.';
  // Bilingual validation reasons are the same message, not two errors.
  if ((m=value.match(/^([^А-Яа-яЁё\r\n]+?) \/ ([А-Яа-яЁё][\s\S]*)$/u))) return m[1];
  for (const [ru,en] of prefixes) if (value.startsWith(ru)) {
    const payload=value.slice(ru.length);
    // Repeated Dota resources may come from joined validation warnings.
    return en+payload.replace(/; Нет ресурса Dota: /gu,'; Missing Dota resource: ')
      .replace(/ \(совместимые числа KV3, build-patcher\.bat\)/gu,' (compatible KV3 numbers, build-patcher.bat)');
  }
  // The cosine selection validator's context consists of actual hero/item
  // names and an identity, followed by a known diagnostic reason.
  if (value.includes(' · ')) {
    for (let i=value.indexOf(': '); i>=0; i=value.indexOf(': ',i+2)) {
      const prefix=value.slice(0,i), reason=value.slice(i+2), translated=convertEn(reason,depth+1);
      if (translated!==reason && translated!==untranslated)
        return prefix.replace(/^Неизвестный герой(?= · )/u,'Unknown hero').replace(/ · Базовый предмет(?= · |:|$)/u,' · Default item')+': '+translated;
    }
  }
  // A native exception's English lines must not be modified. Unknown
  // localized prose has a localized fallback, never silently leaked into EN;
  // the source remains available through the explicit original-copy action.
  if (!hasCyrillic(value)) return value;
  // The actual Windows .NET runtime localizes file errors and stack prefixes.
  // Capture quoted filenames exactly; this works for the multiline banner
  // and for the compact, sanitized journal entry.
  if ((m=value.match(/^Файл (['"][\s\S]*?['"]) не найден\.([\s\S]*)$/u)))
    return 'Could not find file '+m[1]+'.'+(m[2] ? localizeBuildDiagnostic(m[2],'en') : '');
  if ((m=value.match(/^Имя файла: (['"][\s\S]*?['"])([\s\S]*)$/u)))
    return 'File name: '+m[1]+(m[2] ? localizeBuildDiagnostic(m[2],'en') : '');
  if (/^\s*в [\w.]+\(/u.test(value))
    return value.replace(/(^|\s)в (?=[\w.]+\()/gu,'$1at ');
  if ((m=value.match(/^([\w.]+(?:Exception|Error)):\s*([\s\S]*)$/u)))
    return m[1]+': '+convertEn(m[2],depth+1);
  if (value.includes('\n')) return value.split(/\r?\n/u).map(line=>hasCyrillic(line) ? convertEn(line,depth+1) : line).join('\n');
  return untranslated;
}
function convertRu(value) {
  const kineticConflict=value.match(/^Kinetic gem conflict: (.+) \((.+)\)\. Select only one or set an explicit priority\.$/);
  if(kineticConflict) return 'Конфликт кинетических гемов: '+kineticConflict[1]+' ('+kineticConflict[2]+'). Сними один из конфликтующих гемов.';
  const missingGem=value.match(/^Unavailable kinetic gem for ([\w-]+): ([\w-]+)$/);
  if(missingGem) return 'Кинетический гем недоступен для героя '+missingGem[1]+': '+missingGem[2];
  if (englishNative.has(value)) return englishNative.get(value);
  if (engToRu.has(value)) return engToRu.get(value);
  const bilingual=value.match(/^([^А-Яа-яЁё\r\n]+?) \/ ([А-Яа-яЁё][\s\S]*)$/u);
  if (bilingual) return bilingual[2];
  const m=value.match(/^Minify: local cosmetic VPK \((\d+) resources\)\. Game compatibility was not tested; Valve may change mounted resources\.$/u);
  if (m) return 'Minify: локальный косметический VPK ('+m[1]+' ресурсов). Совместимость с игрой не проверена; Valve может изменить игровые ресурсы.';
  return value;
}
export function localizeBuildDiagnostic(raw, language='ru') {
  if (typeof raw !== 'string' || !raw.trim()) return raw;
  const m=raw.match(/^(\s*(?:·\s*)?)([\s\S]*?)(\s*)$/u);
  return m[1]+(language==='en' ? convertEn(m[2]) : convertRu(m[2]))+m[3];
}

