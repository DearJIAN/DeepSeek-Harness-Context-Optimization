export const name = 'local-tool-search';
export const inject = ['agents', 'agentPresets', 'tools', 'systemPrompt'];

const WORDS = /[a-z0-9]+|[\p{Script=Han}]+/gu;
const aliases = [
  [/仓库|项目|提交|分支|拉取请求|问题单/, 'github repository commit branch pull request issue'],
  [/列出|查询|读取|获取|查看/, 'list get read'],
  [/反编译|反向工程|逆向|二进制|静态分析/, 'rea binary decompile disassemble inspect'],
  [/文件类型|文件格式|识别文件/, 'file identify format metadata inspect']
];

function words(text) {
  return [...new Set(text.toLowerCase().match(WORDS) ?? [])];
}

export function searchTools(query, definitions, limit = 6) {
  const exact = definitions.find(tool => tool.name.toLowerCase() === query.trim().toLowerCase());
  if (exact) return [exact];
  const original = words(query);
  const expanded = words(aliases.filter(([pattern]) => pattern.test(query)).map(([, value]) => value).join(' '));
  const results = [];
  const readIntent = /只读|查询|读取|查看|(?:^|\W)(?:read|list|get|inspect|lookup)(?:$|\W)/i.test(query);
  const providers = new Set(definitions.map(tool=>tool.name.split("__")[1]));
  const requested = new Set([...original,...expanded].filter(word=>providers.has(word)));
  if (original.includes("github")) requested.add("github");
  for (const tool of definitions) {
    if (requested.size && !requested.has(tool.name.split("__")[1])) continue;
    const toolWords = new Set(words(tool.name));
    const description = new Set(words(tool.description ?? ''));
    const direct = original.reduce((n, word) => n + (toolWords.has(word) ? 6 : description.has(word) ? 2 : 0), 0);
    const related = expanded.reduce((n, word) => n + (toolWords.has(word) ? 2 : description.has(word) ? 1 : 0), 0);
    const action = tool.name.split("__").at(-1);
    const mutating = /^(create|update|delete|remove|replace|push|merge|assign|add|close|write|act|run|execute|install|upload|send)_/.test(action);
    if (readIntent && mutating) continue;
    if (direct || related) results.push({tool, score: direct + related});
  }
  return results.sort((a,b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    .slice(0,limit).map(({tool}) => tool);
}

const searchPresets = new Set(['local-tool-search','local-skill-search']);

export function reconcileSearchBinding(bindings,agent,active,attach) {
  if (active) {
    if (!bindings.has(agent)) bindings.set(agent,attach(agent));
  } else {
    const dispose=bindings.get(agent);
    bindings.delete(agent);
    dispose?.();
  }
}

export function apply(ctx) {
  const disposers = new Map();
  ctx.effect(() => () => { for (const dispose of disposers.values()) dispose(); });
  ctx.on('agent/disposed', ({agent}) => disposers.delete(agent));
  ctx.systemPrompt.section({
    name:'local:tool-search',
    order:4600,
    text:({scope})=>disposers.has(scope) ? 'Use tool_search to find a task-specific tool when the tools already visible cannot perform the request. Search with the service and desired action. Use the returned original tool on the next step. Ordinary conversation does not need tool search.' : ''
  });
  function attach(agent) {
    const runtime = agent.ctx.tools;
    const initial = typeof runtime.view === 'function' ? runtime.view(agent) : {visible: new Map(runtime.getAll(agent).map(tool => [tool.name, tool])), restrictableNames: runtime.names(agent).restrictable};
    const hidden = new Map([...initial.visible].filter(([name]) =>
      name.startsWith('mcp__') && initial.restrictableNames.has(name)));
    const allowed = new Set([...initial.restrictableNames].filter(name =>
      initial.visible.has(name) && !name.startsWith('mcp__')));
    for (const tool of agent.session.requestHeader()?.tools ?? []) {
      if (tool.name.startsWith('mcp__') && initial.restrictableNames.has(tool.name)) allowed.add(tool.name);
    }
    return agent.ctx.effect(() => {
      let release = runtime.restrict({allow:[...allowed]});
      const unregister = runtime.register({
        name:'tool_search',
        description:'Find and activate relevant MCP tools by service and action. Returns tool names and brief descriptions. Use the original tool on the next step.',
        parameters:{
          type:'object',
          properties:{query:{type:'string'}},
          required:['query'], additionalProperties:false
        },
        output:{
          schema:{
            type:'array', items:{
              type:'object', additionalProperties:false, required:['name','description'],
              properties:{name:{type:'string'},description:{type:'string'}}
            }
          },
          render:(_args,value)=>[{type:'text',text:value.length
            ? value.map(x=>x.name+' — '+x.description).join('\n')
            : 'No matching hidden tools. Try the MCP service name and a more specific action. The service may be unavailable in this run.'}]
        },
        execute({query},execution) {
          execution.signal?.throwIfAborted();
          if (typeof query !== 'string' || !query.trim() || query.length > 240) return [];
          const current = typeof runtime.view === 'function' ? runtime.view(agent) : {visible: new Map(runtime.getAll(agent).map(tool => [tool.name, tool])), restrictableNames: runtime.names(agent).restrictable};
          const discovered = new Map(hidden);
          for (const tool of (typeof runtime.definitions === 'function' ? runtime.definitions() : runtime.getAll())) {
            if (tool.name.startsWith('mcp__')) discovered.set(tool.name,tool);
          }
          const catalog = [...discovered.values()].filter(tool =>
            current.restrictableNames.has(tool.name) &&
            (!allowed.has(tool.name) || current.visible.get(tool.name) === tool));
          const results = searchTools(query,catalog,4);
          const additions = results.filter(tool=>!allowed.has(tool.name));
          if (additions.length) {
            // Intersect with existing restrictions by replacing only this plugin's mask.
            const next = [...allowed,...additions.map(tool=>tool.name)]
              .filter(toolName=>current.restrictableNames.has(toolName));
            const replacement = runtime.restrict({allow:next});
            release();
            release = replacement;
            for (const tool of additions) allowed.add(tool.name);
          }
          return results.filter(tool=>runtime.get(tool.name,agent)===tool)
            .map(tool=>({name:tool.name,description:(tool.description??'').replace(/\s+/g,' ').slice(0,160)}));
        }
      });
      return () => { unregister(); release(); };
    });
  }
  function reconcile(agent) {
    reconcileSearchBinding(disposers,agent,
      searchPresets.has(ctx.agentPresets.composedPreset(agent.ctx)),attach);
  }
  ctx.on('agent/created',({agent})=>reconcile(agent));
  // The Desktop can recompose the same Agent before its first turn.
  ctx.on('agent-preset/selected',sessionId=>{
    const agent=ctx.agents.get(sessionId);
    if (agent) reconcile(agent);
  });
}

