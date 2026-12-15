import {openSync,readSync,closeSync,fstatSync} from 'node:fs';

function readBytes(fd,offset,length) {
  const bytes=Buffer.alloc(length);
  if(readSync(fd,bytes,0,length,offset)!==length) throw new Error('Truncated ASAR');
  return bytes;
}

export function asar(path,callback) {
  const fd=openSync(path,'r');
  try {
    const total=fstatSync(fd).size;
    const header=readBytes(fd,0,16);
    const textLength=header.readUInt32LE(12);
    const payload=8+header.readUInt32LE(4);
    if(textLength>32*1024*1024 || 16+textLength>payload || payload>total) throw new Error('Invalid ASAR header');
    const tree=JSON.parse(readBytes(fd,16,textLength).toString('utf8'));
    return callback(name=>{
      const entry=name.split('/').reduce((node,part)=>node?.files?.[part],tree);
      const offset=payload+Number(entry?.offset), length=entry?.size;
      if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||length<0||length>4e6||
        offset<payload||offset+length>total) throw new Error('Missing or unsupported ASAR entry '+name);
      return readBytes(fd,offset,length).toString('utf8');
    });
  } finally { closeSync(fd); }
}
