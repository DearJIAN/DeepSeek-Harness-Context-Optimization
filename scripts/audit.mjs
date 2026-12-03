import {execFileSync} from 'node:child_process';
const run=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024});
const allowed=/^(?:AGENTS\.md|EXECUTION_PLAN\.md|README(?:\.zh-CN)?\.md|CURRENT_STATE\.md|COMPATIBILITY\.md|CHANGELOG\.md|\.git(?:ignore|attributes)|package(?:-lock)?\.json|\.github\/workflows\/ci\.yml|\.agents\/skills\/harness-maintenance\/SKILL\.md|(?:src|presets|scripts|tests|benchmarks|docs)\/[\w./-]+\.(?:mjs|ps1|json|md|svg))$/;
const patterns={
  credential:/(?:gh[pousr]_[a-zA-Z0-9]{25,}|github_pat_[a-zA-Z0-9_]{30,}|sk-(?:proj-)?[a-zA-Z0-9_-]{24,}|AKIA[A-Z0-9]{16}|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:authorization\s*:\s*)?bearer\s+[a-zA-Z0-9_.-]{25,})/i,
  absoluteLocal:/(?:[a-z]:[\\/](?:users|tools|temp|documents|program files)[\\/]|\/(?:home|Users)\/[A-Za-z_][\w.-]+\/)/i,
  rawSession:/(?:^|\n)\{"(?:type":"request\/header"|\$schema":"dsh\/session")/,
  localConfiguration:/(?:^|\n)\s*(?:cookie|api[_-]?key|client[_-]?secret|password|access[_-]?token)\s*:\s*["']?[\w./+=-]{12,}/i
};
const names=run(['ls-files','-z']).split('\0').filter(Boolean);
let failed=false;
for(const path of names){
  if(!allowed.test(path)||/(?:^|\/)(?:\.env[^/]*|\.credentials[^/]*|node_modules)(?:\/|$)/.test(path)){
    console.error('Unapproved tracked path: '+path);failed=true;continue;
  }
  const content=run(['show',':'+path]);
  if(content.includes('\uFFFD')||content.includes('\0')){console.error('Unexpected binary: '+path);failed=true;}
  for(const [name,pattern] of Object.entries(patterns)){
    if(pattern.test(content)){console.error(name+' in '+path);failed=true;}
  }
}
console.log('Audited '+names.length+' tracked files from the Git index.');
if(failed)process.exitCode=1;
