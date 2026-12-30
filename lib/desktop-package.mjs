// Read only the fixed STORE ZIP format produced by cosmeticZip(). Never expand
// arbitrary paths from a downloaded archive: the installer receives a local
// build-job package with a strict expected manifest.
import fs from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { createHash } from 'node:crypto';
import * as zlib from 'node:zlib';
import path from 'node:path';

export const vpkName = /^pak(?:0[2-9]|[1-9]\d)_dir\.vpk$/;
const zipName = /^pak(?:0[2-9]|[1-9]\d)_dir\.zip$/;
const fail = () => { throw Error('Некорректный комплект VPK. Повторите сборку.'); };
const table = Array.from({length: 256}, (_, n) => {
  for (let i=0;i<8;i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function checksum(buffer, seed) {
  if (typeof zlib.crc32 === 'function') return zlib.crc32(buffer, seed);
  let crc = seed ^ 0xffffffff;
  for (const byte of buffer) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function parseZip(file) {
  const handle = await fs.open(file, 'r');
  try {
    const {size} = await handle.stat();
    async function read(offset, length) {
      if (!Number.isSafeInteger(offset) || offset < 0 || length < 0 || offset + length > size) fail();
      const bytes=Buffer.alloc(length);
      let done=0;
      while(done<length) {
        const {bytesRead}=await handle.read(bytes,done,length-done,offset+done);
        if (!bytesRead) fail();
        done+=bytesRead;
      }
      return bytes;
    }
    const e=await read(size-22,22);
    const count=e.readUInt16LE(10), start=e.readUInt32LE(16), dirSize=e.readUInt32LE(12);
    if (e.readUInt32LE()!==0x06054b50 || e.readUInt16LE(4)!==0 || e.readUInt16LE(6)!==0 ||
        e.readUInt16LE(8)!==count || count<2 || count>4 || e.readUInt16LE(20)!==0 ||
        start+dirSize!==size-22) fail();
    let cursor=start;
    const entries=[], seen=new Set(), spans=[];
    for (let n=0;n<count;n++) {
      const c=await read(cursor,46);
      const crc=c.readUInt32LE(16), length=c.readUInt32LE(20), nameSize=c.readUInt16LE(28);
      if (c.readUInt32LE()!==0x02014b50 || c.readUInt16LE(8)!==0x800 || c.readUInt16LE(10)!==0 ||
          length!==c.readUInt32LE(24) || !nameSize || nameSize>64 || c.readUInt16LE(30)!==0 ||
          c.readUInt16LE(32)!==0 || c.readUInt16LE(34)!==0) fail();
      const name=(await read(cursor+46,nameSize)).toString('utf8');
      if (!(vpkName.test(name)||name==='maps/dota.vpk'||name==='INSTALL.txt') || seen.has(name)) fail();
      seen.add(name);
      const local=c.readUInt32LE(42), h=await read(local,30);
      if (h.readUInt32LE()!==0x04034b50 || h.readUInt16LE(6)!==0x800 || h.readUInt16LE(8)!==0 ||
          h.readUInt32LE(14)!==crc || h.readUInt32LE(18)!==length || h.readUInt32LE(22)!==length ||
          h.readUInt16LE(26)!==nameSize || h.readUInt16LE(28)!==0 ||
          !(await read(local+30,nameSize)).equals(Buffer.from(name))) fail();
      const offset=local+30+nameSize;
      if (offset+length>start) fail();
      spans.push([local,offset+length]);
      if (name!=='INSTALL.txt') {
        if (length<12) fail();
        entries.push({filename:name, source:file, offset, length, crc});
      }
      cursor+=46+nameSize;
    }
    spans.sort((a,b)=>a[0]-b[0]);
    if (cursor!==start+dirSize || !seen.has('INSTALL.txt') ||
        spans[0][0]!==0 || spans.at(-1)[1]!==start ||
        spans.some((span,i)=>i && span[0]!==spans[i-1][1])) fail();
    return entries;
  } finally { await handle.close(); }
}

export async function desktopInstallPlan(job, previous) {
  const source=job ? job.file : previous, filename=job ? job.filename : 'pak14_dir.vpk';
  if (!source || (job && job.status!=='ready')) throw Error('Для установки нужен готовый файл VPK.');
  if (path.basename(source)!==filename) throw Error('Недопустимое имя файла.');
  if (!job?.packageType?.endsWith('-zip')) {
    if (!vpkName.test(filename)) throw Error('Недопустимое имя файла. Номер 01 зарезервирован для игры.');
    return [{filename,source}];
  }
  if (!['terrain-zip','cosmetics-zip'].includes(job.packageType) || !zipName.test(filename)) fail();
  const entries=await parseZip(source), names=new Set(entries.map(e=>e.filename));
  const primary=filename.replace(/\.zip$/,'.vpk'), n=Number(primary.match(/\d+/)[0]);
  const attack='pak'+String(n===99?98:n+1).padStart(2,'0')+'_dir.vpk';
  const map='maps/dota.vpk';
  if (job.packageType==='terrain-zip') {
    if (!names.has(map)||[...names].some(name=>name!==primary&&name!==map)) fail();
  } else {
    if (!names.has(attack)||(!names.has(primary)&&!names.has(map))||
        [...names].some(name=>![primary,attack,map].includes(name))) fail();
    if (job.packages) {
      const declared=job.packages.map(row=>row.filename).sort().join('\0');
      if (declared!==[...names].filter(name=>name!==map).sort().join('\0')) fail();
    }
  }
  return entries;
}

// Stage a package member without allocating the whole terrain in memory.
// CRC binds it to the generated ZIP entry; SHA is checked again after copy.
export async function stageZipMember(entry, destination) {
  let crc=0, size=0;
  const hash=createHash('sha256');
  const check=new Transform({transform(chunk,_,done){
    crc=checksum(chunk,crc);
    size+=chunk.length;
    hash.update(chunk);
    done(null,chunk);
  }});
  await pipeline(createReadStream(entry.source,{start:entry.offset,end:entry.offset+entry.length-1}),
    check,createWriteStream(destination,{flags:'r+'}));
  if (size!==entry.length || crc!==entry.crc) fail();
  return hash.digest('hex');
}
