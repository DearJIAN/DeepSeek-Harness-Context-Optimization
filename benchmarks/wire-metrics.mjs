// Local live benchmark instrumentation for the validated Anthropic-compatible route.
export function wireMetrics(input,init){
  const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
  if(url.origin!=='https://api.deepseek.com'||url.pathname!=='/anthropic/v1/messages'||typeof init?.body!=='string')return null;
  const data=JSON.parse(init.body);
  if(data.output_config?.effort!=='high')return null;
  let additions=0,references=0;
  for(const message of data.messages??[]){
    if(!Array.isArray(message.content))continue;
    for(const item of message.content){
      if(item.type==='tool_addition')additions++;
      if(item.tool?.type==='tool_reference'||item.type==='tool_reference')references++;
    }
  }
  const tools=data.tools??[];
  return {bodyBytes:Buffer.byteLength(init.body),tools:tools.length,
    deferred:tools.filter(tool=>tool.defer_loading===true).length,additions,references};
}

export function attachWireMetrics(ctx,results){
  const original=globalThis.fetch;
  const wrapped=(input,init)=>{
    try{
      const row=wireMetrics(input,init);
      if(row)results.push(row);
    }catch { /* Observability never changes the upstream call. */ }
    return original(input,init);
  };
  globalThis.fetch=wrapped;
  ctx.effect(()=>()=>{if(globalThis.fetch===wrapped)globalThis.fetch=original;});
}
