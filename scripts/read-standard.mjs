import {asar} from './asar.mjs';
import {standardPath,pin} from './build.mjs';
console.log(asar(process.argv[2],read=>{
  if(JSON.parse(read('dsh/package.json')).version!==pin.harnessVersion)throw Error('Unsupported version');
  return read(standardPath);
}));
