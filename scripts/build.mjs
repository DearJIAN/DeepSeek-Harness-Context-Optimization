import {cpSync,mkdirSync,readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {asar} from './asar.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const pin=JSON.parse(readFileSync(join(root,'presets/compatibility.json'),'utf8'));
const scope='dsh/node_modules/@deepseek-ai';
export const standardPath=scope+'/dsh-web-app/presets/standard.patch.yml';
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

export function generatePresets(standard,app) {
  const text=standard.replace(/\r\n/g,'\n');
  const start=text.indexOf('- insert:');
  if(start<0) throw new Error('Expected Standard insert declaration');
  const source=text.slice(start);
  const skill='            name: \'@deepseek-ai/dsh-tool-skill\'';
  const roots=/^                - !!js process\.getBuiltinModule.*$/gm;
  if(source.split(skill).length!==2||[...source.matchAll(roots)].length!==1||
     !source.includes('id: preset-standard')||!source.includes('id: standard')) throw new Error('Standard preset layout changed');
  const paths=['dsh-agent-preset/skills','dsh-skill-office/assets']
    .map(path=>'                - '+JSON.stringify(app.replaceAll('\\','/')+'/'+scope+'/'+path)).join('\n');
  const derive=(id,label,order,search)=>source.replace('id: preset-standard','id: preset-'+id)
    .replace('id: standard','id: '+id+'\n        name: '+JSON.stringify(label))
    .replace('order: 1','order: '+order).replace(roots,()=>paths)
    .replace(skill,()=>skill+'\n            config:\n              catalogDescriptionMaxLength: '+pin.descriptionLimit+
      (search?"\n          - id: local-skill-discovery\n            name: '@local/dsh-tool-search/skill-search'":''));
  return "- insert:\n    - id: local-tool-search-runtime\n      name: '@local/dsh-tool-search'\n\n"+
    derive(pin.toolSearch,'Tool Search',20,false)+'\n'+derive(pin.skillSearch,'Tool Search + Skill Search',21,true);
}

export function build(appPath,output) {
  const app=resolve(appPath);
  const target=resolve(output);
  if(existsSync(target)) throw new Error('Build output must be a new directory');
  let harnessVersion;
  const standard=asar(app,read=>{
    for(const manifest of ['package.json','dsh/package.json']){
      const version=JSON.parse(read(manifest)).version;
      if(![pin.harnessVersion, ...pin.additionalHarnessVersions].includes(version) || (harnessVersion && harnessVersion!==version)) throw new Error('Unsupported Harness version');
      harnessVersion=version;
    }
    return read(standardPath);
  });
  const patch=generatePresets(standard,app);
  const files=['index.mjs','skill-search.mjs','icon.svg','locale'];
  mkdirSync(target,{recursive:true});
  for(const file of files) cpSync(join(root,'src',file),join(target,file),{recursive:true});
  writeFileSync(join(target,'cordis.patch.yml'),patch);
  const pkg={name:pin.packageName,private:true,version:pin.bundleVersion,type:'module',license:'UNLICENSED',
    exports:{'.':'./index.mjs','./skill-search':'./skill-search.mjs','./locale/*.json':'./locale/*.json','./icon':'./icon.svg'},
    files:[...files,'cordis.patch.yml'],
    dsh:{bundle:{patch:'./cordis.patch.yml'}}};
  writeFileSync(join(target,'package.json'),JSON.stringify(pkg,null,2)+'\n');
  const hashes={};
  for(const relative of readdirSync(target,{recursive:true}).sort()){
    const file=relative.replaceAll('\\','/');
    if(file==='locale') continue;
    hashes[file]=sha(readFileSync(join(target,relative)));
  }
  return {harnessVersion,bundleVersion:pin.bundleVersion,upstreamStandardSha256:sha(standard),files:hashes};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [app,output]=process.argv.slice(2);
    if(app==='--help'||!app||!output) {
      console.log('Usage: node scripts/build.mjs <app.asar> <new-output-directory>');
      process.exitCode=app==='--help'?0:2;
    } else console.log(JSON.stringify(build(app,output),null,2));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
