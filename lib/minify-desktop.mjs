import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {minifyMods} from '../public/minify-catalog.mjs';
import {Vpk} from './vpk.mjs';

const external=minifyMods.filter(m=>m.status==='external');
const preference=()=>path.join(process.env.LOCALAPPDATA,'EffectStudioPanel','minify-path.txt');
export async function pickMinify(root){
  if(!process.env.EFFECT_PYTHON||!process.env.LOCALAPPDATA)throw Error('Use Start.cmd');
  const {stdout}=await promisify(execFile)(process.env.EFFECT_PYTHON,[path.join(root,'studio.py'),'--pick-minify'],{cwd:root,windowsHide:true});
  const exe=JSON.parse(stdout.trim());
  if(!exe)return minifyInfo();
  if(!path.isAbsolute(exe)||path.basename(exe).toLowerCase()!=='minify.exe'||!fs.statSync(exe).isFile()||
      !external.some(m=>fs.existsSync(path.join(path.dirname(exe),'mods',m.name))))
    throw Error('Select Minify.exe in the full Dota2-Minify installation with mods/');
  fs.mkdirSync(path.dirname(preference()),{recursive:true});
  fs.writeFileSync(preference(),exe,'utf8');
  return minifyInfo();
}
function location(){
  const local=process.env.LOCALAPPDATA;
  const saved=local&&fs.existsSync(preference())?fs.readFileSync(preference(),'utf8').trim():null;
  return [saved,process.env.EFFECT_MINIFY_EXE,local&&path.join(local,'Dota2-Minify','Minify.exe')]
    .find(p=>p&&path.isAbsolute(p)&&path.basename(p).toLowerCase()==='minify.exe'&&fs.statSync(p,{throwIfNoEntry:false})?.isFile());
}
export function minifyInfo(){
  const exe=location();
  return {installed:!!exe,ids:external.filter(m=>!exe||fs.existsSync(path.join(path.dirname(exe),'mods',m.name))).map(m=>m.id)};
}
export function minifyArgs(ids,info=minifyInfo()){
  if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(x=>!info.ids.includes(x)||!external.some(m=>m.id===x)))
    throw Error('Invalid Minify selection');
  if(ids.includes('background-image')&&ids.includes('background-video'))throw Error('Choose one Minify background');
  return ['patch','--number','66','--mods-string',external.filter(m=>ids.includes(m.id)).map(m=>m.name).join(',')];
}
function packages(){
  const game=path.dirname(path.dirname(process.env.EFFECT_ARCHIVE)), files=new Map();
  for(const entry of fs.readdirSync(game,{withFileTypes:true})){
    if(!entry.isDirectory()||!/^dota(?:_[a-z0-9_]+)?$/i.test(entry.name))continue;
    const file=path.join(game,entry.name,'pak66_dir.vpk'), stat=fs.statSync(file,{throwIfNoEntry:false});
    if(stat)files.set(file,stat.mtimeMs);
  }
  return files;
}
let busy=false;
export async function runMinify(ids){
  const exe=location(),args=minifyArgs(ids);
  if(!exe||busy)throw Error('Minify is missing or already running');
  const before=packages();
  busy=true;
  try {
    await promisify(execFile)(exe,args,{cwd:path.dirname(exe),windowsHide:true,maxBuffer:16*1024*1024});
    for(const [file,mtime] of packages())if(before.get(file)!==mtime){
      const count=new Vpk(file).entries.size;
      if(count)return {count,file};
    }
    throw Error('No updated pak66_dir.vpk found. Check Minify logs, settings and Workshop Tools.');
  }finally{busy=false}
}
