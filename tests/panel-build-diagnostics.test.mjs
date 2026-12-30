import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeBuildDiagnostic as t } from '../public/build-diagnostics.mjs';
import { formatBuildLogEntry as line } from '../public/build-console.mjs';
import { translatePanelText } from '../public/panel-i18n.mjs';
import { command, decodeNativeOutput } from '../lib/build.mjs';

const native='System.InvalidOperationException: Invalid asset <maps/dota.vmap_c>\n   at Dota2UnusualPatcher.MapCompiler.Write(String path)';
const raw='Процесс завершился с кодом 1: '+native;
const expected='Process exited with code 1: '+native;
test('multiline real native process exception is translated only at the wrapper',async()=>{
  assert.equal(t(raw,'en'),expected);
  assert.equal(t(raw,'ru'),raw);
  const err=await command(process.execPath,['-e','process.stderr.write('+JSON.stringify(native)+');process.exit(1)']).then(()=>null,e=>e);
  assert(err);
  assert.equal(err.message,raw);
  assert.equal(t(err.message,'en'),expected);
  assert.equal(translatePanelText('Сборка не завершена. Именно эта сборка не установлена. '+raw,'en',new Map(),true),'Build failed. This build was not installed. '+expected);
});
test('authored errors and warnings keep exact filenames, names, IDs, and nested process output',()=>{
  const rows=[
    ['Не хватает зависимостей: models/heroes/axe/axe.vmdl_c','Missing dependencies: models/heroes/axe/axe.vmdl_c'],
    ['Не найден архив ландшафта','Terrain archive is missing'],
    ['Путь партикла Ethereal Flame не найден. Подключи игровые VPK с items_game.txt.','Particle path Ethereal Flame was not found. Mount the game VPKs containing items_game.txt.'],
    ['Axe · The King’s Axe · weapon [game-12345]: Предмет не принадлежит выбранной личности','Axe · The King’s Axe · weapon [game-12345]: The item does not belong to the selected persona'],
    ['Общий эффект двух предметов взят от «Меч», а не от «Arcana».','The shared effect of two items was taken from “Меч”, not “Arcana”.'],
    ['Axe: использован оригинальный ресурс Dota 2 вместо отсутствующего серверного шаблона. Анимация может отличаться.','Axe: The original Dota 2 asset replaces the missing server template. Animation may differ.'],
    ['Копия не прошла проверку: pak14_dir.vpk Внесённые изменения отменены.','Copy verification failed: pak14_dir.vpk Changes have been rolled back.'],
    ['Запущен старый или несовместимый патчер: C:/Temp/patcher.exe. Закрой приложение и запусти update.bat из папки обновления 1.1. '+raw,'An outdated or incompatible patcher was started: C:/Temp/patcher.exe. Close the application and run update.bat from the 1.1 update folder. '+expected]
  ];
  rows.forEach(([a,b])=>assert.equal(t(a,'en'),b));
});
test('unknown localized prose cannot leak into English; exact input is not modified',()=>{
  const x='System.IO.IOException: Неизвестная ошибка библиотеки';
  const output=t(x,'en');
  assert.match(output,/^System\.IO\.IOException: Untranslated native diagnostic/);
  assert(!/[А-Яа-яЁё]/u.test(output));
  assert.equal(t(x,'ru'),x);
});
test('copied journal uses chosen language and keeps stage/item names and explicit original',()=>{
  const entry={at:0,elapsedMs:2500,code:'failed',level:'error',detail:raw};
  assert(line(entry,'en').includes('Build error · '+expected));
  assert(line(entry,'ru').includes('Ошибка сборки · '+raw));
  assert(line(entry,'en',true).includes('Build error · '+raw));
  assert(line({...entry,code:'item',level:'info',detail:'1/2 · Меч · Frostbloom'},'en').includes('Item · 1/2 · Меч · Frostbloom'));
  assert.equal(t('Unknown cosmetic','ru'),'Неизвестная косметика');
});


test('native output decodes split UTF-8 streams and actual Windows OEM 866 losslessly',async()=>{
  const text='Файл «Меч»';
  const utf=Buffer.from(text,'utf8');
  assert.equal(decodeNativeOutput([
    {stream:'stdout',data:utf.subarray(0,1)},
    {stream:'stderr',data:Buffer.from('native: ')},
    {stream:'stdout',data:utf.subarray(1)}
  ],'win32'),'native: '+text);
  const bytes=Buffer.from([148,160,169,171,32,34,140,165,231,34]);
  assert.equal(decodeNativeOutput([{stream:'stderr',data:bytes}],'win32'),'Файл "Меч"');
  if(process.platform==='win32'){
    const e=await command(process.execPath,['-e','process.stderr.write(Buffer.from('+JSON.stringify([...bytes])+'));process.exit(1)']).then(()=>null,e=>e);
    assert(e.message.includes('Файл "Меч"'));
  }
  const russianDotnet="System.IO.FileNotFoundException: Файл 'qa-model.vmdl_c' не найден.\nИмя файла: 'qa-model.vmdl_c'\n   в Test.Native.Run()";
  assert.equal(t(russianDotnet,'en'),"System.IO.FileNotFoundException: Could not find file 'qa-model.vmdl_c'.\nFile name: 'qa-model.vmdl_c'\n   at Test.Native.Run()");
  assert.equal(t(russianDotnet.replaceAll('\n',' '),'en'),"System.IO.FileNotFoundException: Could not find file 'qa-model.vmdl_c'. File name: 'qa-model.vmdl_c'    at Test.Native.Run()");
});
