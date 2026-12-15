import test from 'node:test';
import assert from 'node:assert/strict';
import {lstatSync,mkdtempSync,readFileSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {build,pin,standardPath} from '../scripts/build.mjs';
import {manage} from '../scripts/profile.mjs';
import {diagnose} from '../scripts/diagnose.mjs';
import {wireMetrics} from '../benchmarks/wire-metrics.mjs';

const declaration=[
  '- insert:',
  '    - id: preset-standard',
  '      config:',
  '        id: standard',
  '        order: 1',
  '        patch:',
  "            name: '@deepseek-ai/dsh-tool-skill'",
  '                - !!js process.getBuiltinModule("path")'
].join('\n');

function fixture(file,version){
  const tree={files:{}}, chunks=[];
  let offset=0;
  for(const [path,value] of [['package.json',JSON.stringify({version})],['dsh/package.json',JSON.stringify({version})],[standardPath,declaration]]){
    const parts=path.split('/'),name=parts.pop();
    const folder=parts.reduce((node,part)=>(node.files[part]??={files:{}}),tree);
    const bytes=Buffer.from(value);
    folder.files[name]={offset:String(offset),size:bytes.length};
    chunks.push(bytes);
    offset+=bytes.length;
  }
  const header=Buffer.from(JSON.stringify(tree)),prefix=Buffer.alloc(16);
  prefix.writeUInt32LE(8+header.length,4);
  prefix.writeUInt32LE(header.length,12);
  writeFileSync(file,Buffer.concat([prefix,header,...chunks]));
}

test('build, checked install, degraded link repair, rollback and uninstall',t=>{
  const root=mkdtempSync(join(tmpdir(),'context-opt-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const app=join(root,'fixture.asar'),invalid=join(root,'invalid.asar'),dist=join(root,'bundle'),lab=join(root,'lab');
  fixture(app,pin.harnessVersion);
  fixture(invalid,'99.0.0');
  assert.throws(()=>build(invalid,dist),/Unsupported Harness version/);
  const built=build(app,dist);
  assert.match(built.files['index.mjs'],/^[a-f0-9]{64}$/);
  const patch=readFileSync(join(dist,'cordis.patch.yml'),'utf8');
  for(const id of [pin.toolSearch,pin.skillSearch]) assert.ok(patch.includes('id: '+id));
  assert.ok(patch.includes('catalogDescriptionMaxLength: 160'));
  assert.throws(()=>build(app,dist),/new directory/);
  assert.equal(manage('init',lab).applied,false);
  assert.throws(()=>manage('check',lab),/marker/);
  manage('init',lab,undefined,true);
  const profile=join(lab,'profiles','headless'),manifest=join(profile,'package.json');
  const link=join(profile,'node_modules','@local','dsh-tool-search');
  const pristine=readFileSync(manifest,'utf8');
  assert.equal(manage('install',lab,dist).applied,false);
  manage('install',lab,dist,true);
  assert.equal(manage('check',lab).integrity,true);
  assert.equal(manage('install',lab,dist,true).changed,false);
  assert.ok(lstatSync(link).isSymbolicLink());
  unlinkSync(link);
  assert.throws(()=>manage('check',lab),/ENOENT/);
  assert.equal(manage('repair',lab,undefined).applied,false);
  manage('repair',lab,undefined,true);
  assert.equal(manage('check',lab).integrity,true);
  const changed=readFileSync(manifest,'utf8');
  writeFileSync(manifest,changed+' ');
  assert.throws(()=>manage('uninstall',lab,undefined,true),/Managed profile changed/);
  writeFileSync(manifest,changed);
  assert.equal(manage('rollback',lab).applied,false);
  manage('rollback',lab,undefined,true);
  assert.equal(readFileSync(manifest,'utf8'),pristine);
  manage('install',lab,dist,true);
  manage('uninstall',lab,undefined,true);
  assert.equal(manage('check',lab).installed,false);
  assert.equal(readFileSync(manifest,'utf8'),pristine);
});

test('build accepts the 0.3.0-rc.2 manifest pair',t=>{
  const root=mkdtempSync(join(tmpdir(),'context-opt-030-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const app=join(root,'fixture.asar');
  fixture(app,'0.3.0-rc.2');
  assert.equal(build(app,join(root,'bundle')).harnessVersion,'0.3.0-rc.2');
});

test('diagnostics export counts and allowlisted route only',()=>{
  const result=diagnose([{agentPreset:'local-skill-search'},
    {type:'request/header',data:{header:{config:{provider:'opaque-provider',credential:'sensitive-marker'},tools:[{name:'mcp__hidden__private',description:'sensitive-marker'}]}}},
    {type:'user/message',data:{source:{kind:'skill-catalog'},content:[{type:'text',text:'sensitive-marker'}]}},
    {type:'tool/result',data:{error:{code:'opaque-error',details:'sensitive-marker'}}}
  ]);
  assert.equal(result.mismatch,true);
  assert.equal(result.headers[0].mcp,1);
  assert.equal(result.headers[0].provider,'other');
  assert.deepEqual(result.errors,['other']);
  assert.doesNotMatch(JSON.stringify(result),/opaque|sensitive|hidden/);
});

test('stdio MCP rejects invalid arguments and unknown operations',()=>{
  const calls=[{id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}},
    {id:2,method:'tools/list'},{id:3,method:'tools/call',params:{name:'lookup',arguments:{key:'invalid'}}},
    {id:4,method:'unknown'}];
  const result=spawnSync(process.execPath,['benchmarks/mcp-stdio.mjs'],{encoding:'utf8',input:calls.map(x=>JSON.stringify(x)).join('\n')+'\n'});
  assert.equal(result.status,0);
  const responses=result.stdout.trim().split('\n').map(JSON.parse);
  assert.equal(responses[1].result.tools[0].name,'lookup');
  assert.equal(responses[2].result.isError,true);
  assert.equal(responses[3].error.code,-32601);
});

test('live wire measurements use UTF-8 counts and omit endpoint and content',()=>{
  const endpoint='https://api.deepseek.com/anthropic/v1/messages';
  const body=JSON.stringify({output_config:{effort:'high'},tools:[{defer_loading:true,name:'sensitive'}],
    messages:[{content:[{type:'tool_addition',text:'中文'},{type:'tool_reference'}]}]});
  assert.deepEqual(wireMetrics(endpoint,{body}),{bodyBytes:Buffer.byteLength(body),tools:1,deferred:1,additions:1,references:1});
  assert.equal(wireMetrics('https://example.org/anthropic/v1/messages',{body}),null);
});
