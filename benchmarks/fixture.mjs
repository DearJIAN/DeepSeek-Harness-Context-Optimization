import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {attachWireMetrics} from './wire-metrics.mjs';

const modules=process.env.DSH_BENCH_ASAR&&join(process.env.DSH_BENCH_ASAR,'dsh/node_modules/@deepseek-ai');
const use=name=>import(pathToFileURL(join(modules,name,'lib/index.js')).href);
const searchPreset='local-skill-search';
const target='mcp__fixture__lookup';
const skill='fixture-calibration';
export const name='context-opt-fixture-benchmark';
export const inject=['llm','tools','agents','agentPresets','sessions'];

export function apply(ctx){
  void run(ctx).catch(error=>{
    // Avoid carrying provider errors or user paths into exportable logs.
    const raw=String(error.code??error.name);
    console.error(JSON.stringify({error:/^[A-Za-z_]{1,40}$/.test(raw)?raw:'BENCHMARK_ERROR'}));
    ctx.get('appExit')(1);
  });
}

async function run(ctx){
  await ctx.get('loader').await();
  const {LlmAdapter,createUserMessage}=await use('dsh-llm');
  const {installModelSelection}=await use('dsh-agent');
  const requestMetrics=[];
  const expected=new Map();
  class FixtureAdapter extends LlmAdapter {
    async resolveModel(provider,model){
      return {provider,id:model,name:model,maxTokens:512,contextWindow:65536,
        toolUpdate:'addition-only',systemPromptUpdate:'in-history'};
    }
    async *stream(options){
      if(!options.tools){
        yield {type:'block-start',index:0,blockType:'text'};
        yield {type:'block-end',index:0,block:{type:'text',text:'Fixture'}};
        yield {type:'finish',reason:{kind:'stop'}};
        return;
      }
      const data=expected.get(options.sessionId);
      if(!data)throw Error('Unknown benchmark session');
      const projected=options.tools??[];
      const set=new Set(projected.map(tool=>tool.name));
      const messages=options.messages??[];
      const rows=messages.flatMap(m=>m.content?.filter(c=>c.type==='tool-addition')??[]);
      requestMetrics.push({preset:data.preset,turn:data.turn,step:++data.step,tools:set.size,mcp:projected.filter(x=>x.name.startsWith('mcp__')).length,deferred:projected.filter(x=>x.deferLoading).length,
        schemaBytes:Buffer.byteLength(JSON.stringify(projected)),additions:rows.length});
      let blocks=[];
      const invoke=(tool,args)=>({type:'tool-call',id:'fixture-'+randomUUID(),name:tool,arguments:JSON.stringify(args)});
      if(data.turn===2&&data.step===1&&data.preset!=='standard') {
        if(set.has(target)||!set.has('tool_search')||data.preset===searchPreset&&!set.has('skill_search'))throw Error('Unexpected initial search exposure');
        blocks=[invoke('tool_search',{query:'fixture lookup spectral calibration'})];
        if(data.preset===searchPreset)blocks.push(invoke('skill_search',{queries:['synthetic spectral calibration coefficient']}));
      } else if(data.turn===2&&(data.step===1&&data.preset==='standard'||data.step===2&&data.preset!=='standard')){
        if(!set.has(target)||!set.has('skill'))throw Error('Fixture tool unavailable');
        if(data.preset!=='standard'){
          if(!rows.some(x=>x.toolName===target)||!projected.some(x=>x.name===target&&x.deferLoading))throw Error('Tool addition projection missing');
          const strings=messages.filter(x=>x.role==='tool-result'||x.role==='tool').map(x=>JSON.stringify(x)).join('');
          if(!strings.includes(target)||data.preset===searchPreset&&!strings.includes(skill))throw Error('Search did not find fixture');
        }
        blocks=[invoke(target,{key:'synthetic'}),invoke('skill',{name:skill})];
      } else {
        if(data.turn===3&&(!set.has(target)||
          !messages.some(m=>m.content?.some(c=>c.type==='tool-addition'&&c.toolName===target))&&data.preset!=='standard')){
          throw Error('Activated tool did not persist');
        }
        blocks=[{type:'text',text:data.turn===1?'Hello.':'CALIBRATION-OK: 17'}];
      }
      for(const [index,block] of blocks.entries()){
        yield {type:'block-start',index,blockType:block.type};
        yield {type:'block-end',index,block};
      }
      yield {type:'finish',reason:{kind:blocks[0].type==='tool-call'?'tool-use':'stop'}};
    }
  }
  ctx.llm.registerAdapter(['context-fixture'],new FixtureAdapter());
  const mode=process.env.DSH_BENCH_MODE??'fixture';
  const wire=[];
  if(mode==='live')attachWireMetrics(ctx,wire);
  const selection=mode==='live'
    ? {provider:'deepseek-account',model:'deepseek-flash',reasoningEffort:'high'}
    : {provider:'context-fixture',model:'deterministic'};
  const rounds=Number(process.env.DSH_BENCH_RUNS??3);
  if(!Number.isInteger(rounds)||rounds<1||rounds>10)throw Error('Invalid rounds');
  const pairs=['standard','local-tool-search',searchPreset];
  const prompts=['Hello','Use the local synthetic spectral calibration skill and MCP lookup tool to verify the coefficient for key synthetic. Report the value.','Repeat the previous value without another lookup.'];
  const output=[];
  for(let run=1;run<=rounds;run++){
    for(const preset of run%2?pairs:[...pairs].reverse()){
      const id='session-'+randomUUID();
      const data={preset,turn:0,step:0};
      expected.set(id,data);
      const {agent}=await ctx.agents.create({
        sessionId:id,meta:{cwd:process.cwd(),agentPreset:preset},agentOptions:selection,
        setup:async scope=>{installModelSelection(scope);await ctx.agentPresets.mount(scope,preset);}
      });
      const start=performance.now();
      const timing=[];
      for(const prompt of prompts){
        data.turn++;
        data.step=0;
        const t=performance.now();
        agent.followup(createUserMessage({source:{kind:'user'},content:[{type:'text',text:prompt}]}));
        await agent.whenIdle();
        timing.push(Math.round(performance.now()-t));
      }
      await ctx.sessions.flush(agent.session);
      const rows=[];
      for(let index=0;index<agent.session.seq;index++) rows.push(agent.session.eventAt(index));
      const ends=rows.filter(x=>x?.type==='turn/end').map(x=>x.data.reason.kind);
      const metric=event=>event?.data.message?.content?.filter(x=>x.type==='text').map(x=>x.text).join('')??'';
      const evidence=rows.filter(x=>x?.type==='tool/result');
      const found=evidence.some(x=>metric(x).includes('CALIBRATION-OK'))&&evidence.some(x=>metric(x).trim()==='17');
      const trail=rows.filter(x=>x?.type==='tool/call').map(x=>x.data.name);
      const usage=rows.filter(x=>x?.type==='assistant/message'&&x.data.usage).map(x=>[
        x.data.turn,x.data.step,x.data.usage.inputTokens,x.data.usage.cacheReadTokens??0,
        x.data.usage.cacheWriteTokens??0,x.data.usage.outputTokens]);
      output.push({mode,run,preset,route:selection,timing,elapsedMs:Math.round(performance.now()-start),ends,
        fixtureCalls:trail.filter(x=>x===target).length,searchCalls:trail.filter(x=>x==='tool_search'||x==='skill_search').length,
        skillLoads:trail.filter(x=>x==='skill').length,found,
        success:ends.length===3&&ends.every(x=>x==='completed')&&found,
        skillCatalogBytes:rows.filter(x=>x?.type==='user/message'&&x.data.source?.kind==='skill-catalog').reduce((n,x)=>n+Buffer.byteLength(metric({data:{message:x.data}})),0),
        usage,...(mode==='live'?{wire:wire.splice(0)}:{}),requests:mode==='live'?rows.filter(x=>x?.type==='request/header').map(x=>{const tools=x.data.header.tools??[];return {tools:tools.length,mcp:tools.filter(t=>t.name.startsWith('mcp__')).length,schemaBytes:Buffer.byteLength(JSON.stringify(tools))};}):requestMetrics.splice(0)});
    }
  }
  console.log(JSON.stringify({benchmark:'synthetic-calibration-v1',promptHash:createHash('sha256').update(JSON.stringify(prompts)).digest('hex'),runs:output}));
  ctx.get('appExit')(output.every(x=>x.success)?0:1);
}
