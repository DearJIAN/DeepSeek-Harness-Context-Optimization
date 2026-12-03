export const name = 'local-skill-search';
export const inject = ['skills','workingDirectory','tools','agents','systemPrompt'];

const routes = [
  [/idea.{0,24}(评|审|novel|review|assess)|idea review|思路审核|靠谱|创新够不够|点子.{0,10}(评|审)|研究构想.{0,12}(评|审)/i,['ccf-idea-reviewer','idea-evaluator']],
  [/论文.{0,10}(撰写|写作|起草)|学术.{0,10}(撰写|写作)|draft.{0,24}(paper|manuscript|abstract|introduction)|academic writing/i,['paper-writer','ccf-paper-writer','aiwrite-skill-dearjian']],
  [/润色|精炼.{0,10}(英文|摘要)|polish|proofread|revise.{0,18}(abstract|manuscript|english)/i,['paper-polish','nature-polishing','aiwrite-skill-dearjian']],
  [/审稿|稿件.{0,12}(评估|审核|评审)|peer review|review.{0,18}manuscript/i,['ccf-paper-reviewer','nature-reviewer','pre-submission-reviewer']],
  [/文献检索|检索.{0,12}(论文|文献)|相关工作|literature search|search.{0,18}(papers|literature)|prior art/i,['ccf-literature-searcher','nature-academic-search','deep-research']],
  [/自然.{0,10}(绘图|配图)|nature.{0,20}(figure|plot|绘图|配图)|科研绘图|scientific figure/i,['nature-figure','ccf-visual-composer']],
  [/pptx?|powerpoint|幻灯片|答辩演示|presentation deck/i,['presentation-skill','ppt-master','nature-paper2ppt']],
  [/word|docx|稿件转文档/i,['documents','nature-paper2word','office-docx']],
  [/飞书.{0,18}(知识库|wiki)|(?:lark|feishu).{0,18}(wiki|knowledge base)|wiki.{0,18}(飞书|节点)/i,['lark-wiki','lark-doc']],
  [/飞书.{0,18}(文档|云文档)|(?:lark|feishu).{0,18}(docs|document)/i,['lark-doc','lark-wiki']],
  [/灵眸|liminalos/i,['liminalos-development']],
  [/逆向工程|反向工程|反编译|reverse engineering|decompil/i,['reverse-engineer-anything']]
];

const words = value => [
  ...new Set((value.toLowerCase().match(/[a-z0-9][a-z0-9.+#-]*|[\p{Script=Han}]+/gu) ?? [])
    .flatMap(term => /^[\p{Script=Han}]+$/u.test(term) && term.length>2
      ? Array.from({length:term.length-1},(_,i)=>term.slice(i,i+2))
      : [term])
    .filter(term=>term.length>=2 && !['the','for','and','use','to','of','in','an','this','需要','可以','使用','帮我','如何','完成','一下','一个','进行'].includes(term)))
];

function prerequisites(skill, available) {
  if (!skill.name.startsWith('ccf-') || skill.name==='ccf-humanization') return [];
  const required = skill.name==='ccf-common' ? ['ccf-humanization'] : ['ccf-humanization','ccf-common'];
  return required.map(name=>({name,available:available.has(name)}));
}

function excerpt(description, terms) {
  const text = description.replace(/\s+/g,' ').trim();
  const lower = text.toLowerCase();
  const later = terms.map(term=>lower.indexOf(term)).find(index=>index>150);
  const start = later===undefined ? 0 : Math.max(0,later-42);
  return (start?'…':'')+text.slice(start,start+185)+(text.length>start+185?'…':'');
}

export function searchSkills(queries, inventory) {
  const eligible = inventory.filter(skill=>skill.invocation?.modelInvocable===true);
  const byName = new Map(eligible.map(skill=>[skill.name,skill]));
  return queries.map(query=>{
    const normalized = query.trim().toLowerCase();
    const exact = byName.get(normalized.replace(/^\//,''));
    const terms = words(normalized);
    const scores = new Map();
    for (const [pattern,names] of routes) {
      if (!pattern.test(query)) continue;
      for (const [index,skillName] of names.entries()) {
        scores.set(skillName,Math.max(scores.get(skillName)??0,36-index*7));
      }
    }
    const ranked=eligible.map(skill=>{
      const title = skill.name.toLowerCase();
      const description = skill.description.toLowerCase();
      const lexical = terms.reduce((sum,term)=>sum+(title.includes(term)?6:description.includes(term)?2:0),0);
      const named = normalized.includes(title) ? 90 : 0;
      return {skill,score:(scores.get(skill.name)??0)+lexical+named};
    }).filter(item=>item.score>=4).sort((a,b)=>b.score-a.score||a.skill.name.localeCompare(b.skill.name));
    const selected=exact?[exact]:ranked.slice(0,3).map(({skill})=>skill);
    return {query,matches:selected.map(skill=>({
      name:skill.name,summary:excerpt(skill.description,terms),loadFirst:prerequisites(skill,byName)
    }))};
  });
}

export function withoutCatalog(decision) {
  if (decision.kind==='reject') return decision;
  const messages=decision.messages.filter(message=>message.source?.kind!=='skill-catalog');
  return messages.length===decision.messages.length ? decision : {...decision,messages};
}

export function apply(ctx) {
  // Prepend so this wraps the native catalog listener. Filter after its final
  // decision and preserve explicit skill-invocation and all unrelated state.
  ctx.on('agent/pre-step',async (_,next)=>withoutCatalog(await next()),{prepend:true});
  ctx.systemPrompt.section({
    name:'local:skill-search',
    order:4601,
    text:'For specialist work, first use skill_search with one short query per task (Chinese or English). Use native skill(name) to load the chosen full instructions before acting. Load all loadFirst prerequisites in order before the matching skill; follow any further dependencies in its body. Reuse still-visible skill instructions. For multi-part work, find the relevant skills together. If no match, refine the query once or proceed with ordinary guidance; do not invent skill names. Explicit /skill-name already loads that skill. Ordinary conversation requires no search.'
  });
  ctx.tools.register({
    name:'skill_search',
    description:'Discover applicable skills by natural language using their full metadata. Send separate short queries for distinct parts. Then use native skill(name) to load the selected instructions.',
    parameters:{
      type:'object',properties:{queries:{type:'array',items:{type:'string'}}},
      required:['queries'],additionalProperties:false
    },
    output:{
      schema:{type:'string'},
      render:(_args,value)=>[{type:'text',text:value}]
    },
    async execute({queries},{agent,signal}) {
      if (!Array.isArray(queries)||!queries.length||queries.length>4 ||
          queries.some(query=>typeof query!=='string'||!query.trim()||query.length>240)) {
        return 'Provide 1–4 nonempty queries, each up to 240 characters.';
      }
      signal.throwIfAborted();
      const cwd=await ctx.workingDirectory.ensure(agent,signal);
      const inventory=await ctx.skills.snapshot({cwd,scope:agent,signal});
      signal.throwIfAborted();
      const report=searchSkills(queries,inventory.skills);
      return JSON.stringify({
        discoveryComplete:inventory.complete,
        results:report,
        next:report.some(x=>!x.matches.length)
          ? 'For an empty query result try a shorter or alternative query once. If still empty, continue without inventing a skill.'
          : 'Load only the applicable matches with skill(name), applying loadFirst in order.'
      });
    }
  });
}

