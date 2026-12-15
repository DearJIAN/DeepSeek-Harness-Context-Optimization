import {readFileSync} from 'node:fs';
import {zstdDecompressSync} from 'node:zlib';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pin} from './build.mjs';

const safe=(value,allowed)=>allowed.includes(value)?value:'other';
const count=(items,fn)=>items.filter(fn).length;
export function diagnose(events){
  const headers=[],usage=[],errors=new Set(),calls={toolSearch:0,skillSearch:0,skill:0,mcp:0};
  let skillCatalogEntries=0,skillCatalogBytes=0,skillCatalogEvents=0;
  const presets=['standard',pin.toolSearch,pin.skillSearch];
  let preset=safe(events[0]?.agentPreset,presets);
  for(const {type,data} of events){
    if(!data)continue;
    if(type==='agent-preset/selected')preset=safe(data.agentPreset,presets);
    if(type==='request/header'){
      const tools=data.header?.tools??[];
      const config=data.header?.config??{};
      headers.push({seq:headers.length+1,tools:tools.length,mcp:count(tools,t=>t.name?.startsWith('mcp__')),
        wireDeferredBeforeProjection:count(tools,t=>t.deferLoading===true),
        schemaBytes:Buffer.byteLength(JSON.stringify(tools)),
        toolSearch:tools.some(t=>t.name==='tool_search'),skillSearch:tools.some(t=>t.name==='skill_search'),
        provider:safe(config.provider,['deepseek-account','deepseek','context-fixture']),
        model:safe(config.model,['deepseek-flash','deepseek-v4-pro','deterministic']),
        effort:safe(config.reasoningEffort,['low','medium','high','max'])});
    }
    if(type==='user/message'&&data.source?.kind==='skill-catalog'){
      skillCatalogEvents++;
      skillCatalogEntries=data.source.entries?.length??0;
      skillCatalogBytes=Buffer.byteLength((data.content??[]).map(x=>x.text??'').join(''));
    }
    if(type==='tool/call'){
      if(data.name==='tool_search')calls.toolSearch++;
      if(data.name==='skill_search')calls.skillSearch++;
      if(data.name==='skill')calls.skill++;
      if(data.name?.startsWith('mcp__'))calls.mcp++;
    }
    if(type==='assistant/message'&&data.usage){
      const v=data.usage;
      usage.push({turn:data.turn,step:data.step,miss:v.inputTokens,hit:v.cacheReadTokens??0,
        write:v.cacheWriteTokens??0,output:v.outputTokens});
    }
    if(data.error?.code) errors.add(safe(data.error.code,[
      'UNKNOWN_TOOL','TOOL_ARGS_INVALID','FS_SANDBOX_DENIED','APPROVAL_REJECTED','ACCOUNT_SIGN_IN_REQUIRED',
      'NO_ADAPTER','CONTEXT_WINDOW_EXCEEDED','SEARCH_FAILED','EMPTY_RESPONSE','INVALID_REQUEST']));
  }
  return {format:'context-opt-diagnostics-v1',expectedHarness:pin.harnessVersion,
    logFormat:Number.isInteger(events[0]?.version)?events[0].version:null,source:'explicit local session log',preset,
    headers,skillCatalogEvents,skillCatalogEntries,skillCatalogBytes,calls,usage,errors:[...errors],
    searchExpected:preset===pin.toolSearch||preset===pin.skillSearch,
    mismatch:headers.length>0&&(preset===pin.skillSearch&&(!headers[0].skillSearch||skillCatalogEvents>0)||
      preset===pin.toolSearch&&!headers[0].toolSearch||
      preset==='standard'&&headers.some(h=>h.toolSearch||h.skillSearch))};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const file=process.argv[2];
    if(!file||file==='--help'){
      console.log('Usage: node scripts/diagnose.mjs <explicit-session.v4.jsonl.zstd-or-jsonl-path>');
      process.exitCode=file?0:2;
    }else{
      const raw=readFileSync(file);
      if(raw.length>32*1024*1024)throw Error('Input exceeds diagnostic limit');
      const data=file.endsWith('.zstd')?zstdDecompressSync(raw,{maxOutputLength:128*1024*1024}):raw;
      const result=diagnose(data.toString('utf8').trim().split('\n').filter(Boolean).map(JSON.parse));
      console.log(JSON.stringify(result,null,2));
      if(result.mismatch)process.exitCode=3;
    }
  }catch{console.error('Unable to read the specified session or unsupported log format');process.exitCode=1;}
}
