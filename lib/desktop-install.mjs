import { recordBuildLog } from './build-log.mjs';
import { desktopInstallPlan, stageZipMember } from './desktop-package.mjs';
import fs from 'node:fs/promises';
import { constants, createReadStream } from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
async function checkVpk(file) {
  const handle = await fs.open(file, 'r');
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, 12, 0);
    const size = (await handle.stat()).size;
    const version = header.readUInt32LE(4), tree = header.readUInt32LE(8);
    if (bytesRead !== 12 || header.readUInt32LE() !== 0x55aa1234 ||
        ![1, 2].includes(version) || tree < 1 || tree + (version === 1 ? 12 : 28) > size)
      throw Error('Файл не является корректным VPK.');
  } finally { await handle.close(); }
}
async function ensureDirectory(directory) {
  await fs.mkdir(directory,{recursive:true});
  const stat=await fs.lstat(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('Папка модов занята ссылкой или файлом.');
}
async function targetDigest(target) {
  const current=await fs.lstat(target).catch(e=>{
    if(e.code!=='ENOENT')throw e;
    return null;
  });
  if(current&&!current.isFile())throw Error('Путь назначения занят ссылкой или папкой: '+path.basename(target));
  return current ? digest(target) : null;
}
function temporary(directory) {
  return path.join(directory,'.effect-'+randomUUID()+'.tmp');
}
function failureMessage(e) {
  if (['EBUSY','EACCES','EPERM'].includes(e.code))
    return 'Закройте Dota 2 и проверьте доступ к папке game/dota_russian.';
  if (e.code==='ENOENT') return 'Файл не найден. Проверьте путь к игре и повторите сборку.';
  return e.message??String(e);
}

export function desktopInstaller(archive, backupRoot, previous) {
  let busy=false;
  return async function install(job) {
    if (busy) throw Error('Дождитесь окончания установки.');
    busy=true;
    const report=(code,detail,level)=>recordBuildLog(job,code,detail,level);
    const rows=[], committed=[], staged=new Set();
    async function reserve(directory) {
      // Exclusive ownership prevents cleanup from ever deleting another file.
      const file=temporary(directory), handle=await fs.open(file,'wx');
      staged.add(file);
      await handle.close();
      return file;
    }
    let directory;
    try {
      if (!archive || path.basename(archive).toLowerCase()!=='pak01_dir.vpk' ||
          path.basename(path.dirname(archive)).toLowerCase()!=='dota')
        throw Error('Не найдена папка game/dota.');
      await fs.access(archive);
      directory=path.join(path.dirname(path.dirname(archive)),'dota_russian');
      const plan=await desktopInstallPlan(job,previous);
      await ensureDirectory(directory);

      // Stage and verify EVERY member before any destination VPK is replaced.
      for (const entry of plan) {
        const target=path.join(directory,...entry.filename.split('/')), parent=path.dirname(target);
        if(parent!==directory)await ensureDirectory(parent);
        const row={...entry,target,parent,oldSha:await targetDigest(target)};
        rows.push(row);
        report('install-check',entry.filename);
        if(entry.offset===undefined)await checkVpk(entry.source);
        report('install-copy',entry.filename);
        row.temp=await reserve(parent);
        const expected=entry.offset===undefined
          ? await digest(entry.source)
          : await stageZipMember(entry,row.temp);
        if(entry.offset===undefined)await fs.copyFile(entry.source,row.temp);
        await checkVpk(row.temp);
        row.sha=await digest(row.temp);
        if(row.sha!==expected)throw Error('Копия не прошла проверку: '+entry.filename);
        row.unchanged=row.oldSha===row.sha;
      }

      // Back up all changed, existing targets (including the map or attack layer).
      for(const row of rows.filter(r=>!r.unchanged&&r.oldSha!==null)) {
        report('install-backup',row.filename);
        await ensureDirectory(backupRoot);
        row.backup=path.join(backupRoot,Date.now()+'-'+randomUUID()+'-'+row.filename.replaceAll('/','-'));
        await fs.copyFile(row.target,row.backup,constants.COPYFILE_EXCL);
        if(await digest(row.backup)!==row.oldSha)
          throw Error('Не удалось проверить резервную копию: '+row.filename);
      }

      // Detect another writer before committing and again before each rename.
      const verifyTarget=async row=>{
        await ensureDirectory(directory);
        if(row.parent!==directory)await ensureDirectory(row.parent);
        if(await targetDigest(row.target)!==row.oldSha)
          throw Error('Файл назначения изменился во время установки: '+row.filename);
      };
      for(const row of rows) await verifyTarget(row);
      for(const row of rows) {
        if(row.unchanged)continue;
        await verifyTarget(row);
        await fs.rename(row.temp,row.target);
        staged.delete(row.temp);
        committed.push(row);
      }
      for(const row of rows)
        if(await targetDigest(row.target)!==row.sha)
          throw Error('Проверка установленного файла не прошла: '+row.filename);

      const files=rows.map(({filename,target,backup,unchanged})=>({filename,target,backup,unchanged}));
      for(const row of files) report(row.unchanged?'install-unchanged':'install-ready',row.filename);
      return {
        target:files[0].target, backup:files[0].backup,
        unchanged:files.every(row=>row.unchanged), files
      };
    } catch (e) {
      // Windows cannot atomically rename multiple files together. Restore any
      // already committed members in reverse order, never overwriting a file
      // that changed after our successful rename.
      const unrestored=[];
      for(const row of committed.reverse()) {
        try {
          await ensureDirectory(directory);
          if(row.parent!==directory)await ensureDirectory(row.parent);
          if(await targetDigest(row.target)!==row.sha)throw Error('Destination changed');
          if(row.backup) {
            const restore=await reserve(row.parent);
            await fs.copyFile(row.backup,restore);
            if(await digest(restore)!==row.oldSha)throw Error('Backup changed');
            await fs.rename(restore,row.target);
            staged.delete(restore);
          } else await fs.unlink(row.target);
        } catch { unrestored.push(row.filename); }
      }
      let message=failureMessage(e);
      if(unrestored.length) {
        message+=' Не удалось откатить: '+unrestored.join(', ')+'. Проверьте папку модов и резервные копии.';
      } else if(committed.length) {
        message+=' Внесённые изменения отменены.';
      }
      report('install-failed',message,'error');
      throw Error(message);
    } finally {
      for(const file of staged) await fs.unlink(file).catch(()=>{});
      busy=false;
    }
  };
}
