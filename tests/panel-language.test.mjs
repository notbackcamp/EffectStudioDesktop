import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeDesktopHeroes, localizeDesktopGems, localizeDesktopEffects } from '../lib/desktop-language.mjs';
import { translatePanelText } from '../public/panel-i18n.mjs';
const utf16 = text => Buffer.concat([Buffer.from([255,254]), Buffer.from(text,'utf16le')]);
const fixture = {
  files: new Map([
    ['resource/localization/dota_english.txt',Buffer.from(
      '"npc_dota_hero_tidehunter__name_alias" "Tidehunter;th;Leviathan"\n' +
      '"DOTA_STATUE_name_model_tidehunter" "Tidehunter"\n' +
      '"UnusualRed" "Red"\n"Attrib_Particle15" "Ethereal Flame"\n'
    )],
    ['resource/localization/dota_russian.txt',utf16(
      '"npc_dota_hero_tidehunter__name_alias" "Tidehunter;тайдхантер;арбуз"\n' +
      '"DOTA_STATUE_name_model_tidehunter" "Tidehunter"\n' +
      '"UnusualRed" "Красный"\n"Attrib_Particle15" "Ethereal Flame"\n'
    )]
  ]),
  read(name) {return this.files.get(name)??null;}
};

test('desktop aliases and official game labels use mounted Valve localization without fabrication',()=>{
  const heroes=localizeDesktopHeroes(fixture,[
    {id:'tidehunter',name:'Tidehunter'},
    {id:'unknown',name:'Unknown'},
    {id:'tidehunter_persona',name:'Persona',baseHeroId:'tidehunter',isPersona:true}
  ]);
  assert.deepEqual(heroes[0].searchAliases,['Tidehunter','th','Leviathan','тайдхантер','арбуз']);
  assert.equal(heroes[0].nameRu,'Tidehunter');
  assert.deepEqual(heroes[1].searchAliases,[]);
  assert.equal(heroes[1].nameRu,undefined);
  assert.equal(heroes[2].nameRu,undefined);
  assert(heroes[2].searchAliases.includes('арбуз'));
  assert.deepEqual(localizeDesktopGems(fixture,[{id:'red',name:'Red'}]),[{id:'red',name:'Red',nameRu:'Красный'}]);
  assert.deepEqual(localizeDesktopEffects(fixture,[{id:'ethereal',name:'Ethereal Flame'},{id:'missing',name:'Authored title'}]),[
    {id:'ethereal',name:'Ethereal Flame',nameRu:'Ethereal Flame'},
    {id:'missing',name:'Authored title'}
  ]);
});

test('panel translations use exact labels and dynamic templates, preserving actual names',()=>{
  assert.equal(translatePanelText('Звук','en'),'Sound');
  assert.equal(translatePanelText('Звук','ru'),'Звук');
  assert.equal(translatePanelText('Аркана · Tidehunter','en'),'Arcana · Tidehunter');
  assert.equal(translatePanelText('21 предмет','en'),'21 items');
  assert.equal(translatePanelText('1 предмет','en'),'1 item');
  assert.equal(translatePanelText('Ethereal Flame · Red','ru',new Map([['Red','Красный']])),'Ethereal Flame · Красный');
  assert.equal(translatePanelText('Ethereal Flame','en'),'Ethereal Flame');
  assert.equal(translatePanelText('Path: E:/Steam/game/pak01_dir.vpk','en'),'Path: E:/Steam/game/pak01_dir.vpk');
  assert.equal(translatePanelText('Героев — 127 · Персон — 11 · Косметики — 600','en'),'Heroes — 127 · Personas — 11 · Cosmetics — 600');
  assert.equal(translatePanelText('Нет ресурса Dota: model_a; Нет ресурса Dota: model_b','en'),'Missing Dota resource: model_a; Missing Dota resource: model_b');
  assert.equal(translatePanelText('Сборка не завершена. Именно эта сборка не установлена. Timed out','en'),'Build failed. This build was not installed. Timed out');
});


test('new native build warnings follow the selected UI language',()=>{
  const minify='Minify: local cosmetic VPK (76 resources). Game compatibility was not tested; Valve may change mounted resources.';
  assert.match(translatePanelText(minify,'ru'),/локальный косметический VPK \(76 ресурсов\)/);
  assert.equal(translatePanelText(minify,'en'),minify);
  assert.match(translatePanelText(' · '+minify,'ru'),/локальный косметический VPK/);
  const item='Invoker · Dark Artistry Cape: использован оригинальный ресурс Dota 2 вместо отсутствующего серверного шаблона. Анимация может отличаться.';
  assert.match(translatePanelText(item,'en'),/Animation may differ/);
});

test('new multi-package install actions and status have English labels',()=>{
  assert.equal(translatePanelText('Собрать VPK','en'),'Build VPK');
  assert.equal(translatePanelText('Сборка готова. Файлы не установлены.','en'),'Build ready. Files have not been installed.');
  assert.equal(translatePanelText('Все VPK установлены','en'),'All VPK files installed');
  assert.equal(translatePanelText('Все файлы уже установлены','en'),'All files are already installed');
});
