import {fileURLToPath} from 'node:url';
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,symlinkSync,unlinkSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {pin,sha} from './build.mjs';

const marker='context-optimization-lab-v1';
const key=pin.packageName;
const base=['@deepseek-ai/dsh-base','@deepseek-ai/dsh-headless'];
const readJson=file=>JSON.parse(readFileSync(file,'utf8'));
const json=value=>JSON.stringify(value,null,2)+'\n';
function save(file,body) {
  const pending=file+'.context-opt.tmp';
  writeFileSync(pending,body,{flag:'wx'});
  try {renameSync(pending,file);} catch(error){unlinkSync(pending);throw error;}
}
function present(file){try{lstatSync(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
function labPath(input){
  const root=resolve(input);
  const home=resolve(homedir());
  const low=root.toLowerCase();
  if(low===home.toLowerCase()||low.split(/[\\/]+/).some(x=>x==='.dsh'||x==='.agents')) throw new Error('Refusing protected profile path');
  return root;
}
export function manage(action,input,bundlePath,apply=false){
  const root=labPath(input);
  const tag=join(root,marker);
  const profile=join(root,'profiles','headless');
  const manifest=join(profile,'package.json');
  const receipt=join(root,'context-opt-receipt.json');
  const link=join(profile,'node_modules','@local','dsh-tool-search');
  if(action==='init'){
    if(existsSync(root)) throw new Error('Lab must be a new directory');
    if(apply){
      mkdirSync(profile,{recursive:true});
      writeFileSync(manifest,json({name:'context-opt-isolated-lab',private:true,dsh:{profile:{bundles:base}}}));
      writeFileSync(join(profile,'cordis.yml'),'[]\n');
      writeFileSync(tag,marker+'\n');
    }
    return {action,applied:apply,isolated:true};
  }
  if(!existsSync(tag)||readFileSync(tag,'utf8').trim()!==marker) throw new Error('Isolated lab marker missing');
  for(const path of [root,profile,manifest,receipt,join(profile,'node_modules'),join(profile,'node_modules','@local')]){
    if(present(path)&&realpathSync(path).toLowerCase()!==resolve(path).toLowerCase()) throw new Error('Unexpected profile link');
  }
  const original=readFileSync(manifest,'utf8');
  const current=JSON.parse(original);
  const state=existsSync(receipt)?readJson(receipt):null;
  function validateExisting(){
    if(!state||sha(original)!==state.after||!lstatSync(link).isSymbolicLink()||
      realpathSync(link)!==state.source) throw new Error('Managed profile changed; inspect and restore manually');
    if(sha(state.before)!==state.beforeHash) throw new Error('Invalid backup');
  }
  if(action==='check') return {action,applied:false,isolated:true,installed:!!state,
    integrity:state?(validateExisting(),true):null};
  if(action==='install'){
    const source=realpathSync(bundlePath);
    const pkg=readJson(join(source,'package.json'));
    if(pkg.name!==key||pkg.version!==pin.bundleVersion||
      !readFileSync(join(source,'cordis.patch.yml'),'utf8').includes('preset-'+pin.skillSearch)) throw new Error('Incompatible bundle');
    if(state){validateExisting();if(source!==state.source) throw new Error('Another bundle is installed');return {action,changed:false};}
    if(present(link)||current.dsh.profile.bundles.includes(key)||current.dependencies?.[key]) throw new Error('Unmanaged existing installation');
    current.dependencies={...current.dependencies,[key]:'link:'+source.replaceAll('\\','/')};
    current.dsh.profile.bundles.push(key);
    const next=json(current);
    if(apply){
      mkdirSync(join(profile,'node_modules','@local'),{recursive:true});
      save(receipt,json({before:original,beforeHash:sha(original),after:sha(next),source}));
      let linked=false;
      try{
        symlinkSync(source,link,process.platform==='win32'?'junction':'dir');
        linked=true;
        save(manifest,next);
      }catch(e){if(linked)unlinkSync(link);unlinkSync(receipt);throw e;}
    }
    return {action,applied:apply,changed:apply};
  }
  if(!['rollback','uninstall','repair'].includes(action)) throw new Error('Unknown operation');
  if(!state) return {action,changed:false};
  if(action==='repair'){
    if(sha(original)!==state.after||present(link)||!existsSync(state.source)) throw new Error('Only a missing link with unchanged managed profile is repairable');
    const pkg=readJson(join(state.source,'package.json'));
    if(pkg.name!==key||pkg.version!==pin.bundleVersion) throw new Error('Saved bundle no longer matches');
    if(apply)symlinkSync(state.source,link,process.platform==='win32'?'junction':'dir');
    return {action,applied:apply,changed:apply};
  }
  validateExisting();
  if(apply){
    save(manifest,state.before);
    try {unlinkSync(link);} catch(error){save(manifest,original);throw error;}
    unlinkSync(receipt);
  }
  return {action,applied:apply,changed:apply};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [action,home,...rest]=process.argv.slice(2);
    if(action==='--help'||!action||!home){
      console.log('Usage: node scripts/profile.mjs <init|check|install|repair|uninstall|rollback> <isolated-home> [bundle] [--apply]');
      process.exitCode=action==='--help'?0:2;
    } else console.log(JSON.stringify(manage(action,home,rest.find(x=>x!=='--apply'),rest.includes('--apply'))));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
