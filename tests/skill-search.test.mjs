import test from 'node:test';
import assert from 'node:assert/strict';
import {searchSkills, withoutCatalog} from '../src/skill-search.mjs';

const skill=(name,description,modelInvocable=true)=>({name,description,invocation:{modelInvocable}});
const inventory=[
  skill('ccf-humanization','Required first preflight.'),
  skill('ccf-common','Required shared preflight.'),
  skill('ccf-idea-reviewer','Assess a research idea for novelty.'),
  skill('paper-writer','Draft research manuscripts and introductions.'),
  skill('paper-polish','Polish English research papers.'),
  skill('ccf-paper-reviewer','Assess manuscript quality and evidence.'),
  skill('ccf-literature-searcher','Find relevant literature and citations.'),
  skill('nature-figure','Scientific plots for research.'),
  skill('presentation-skill','Create editable PowerPoint presentations.'),
  skill('office-docx','Edit Word documents.'),
  skill('lark-wiki','指南：知识库和节点。'),
  skill('lark-doc','指南：飞书文档。'),
  skill('liminalos-development','LiminalOS engineering workflow.'),
  skill('reverse-engineer-anything','Reverse engineering.'),
  skill('tail-match','General background. '.repeat(12)+' calibrate hyperspectral.'),
  skill('hidden','calibrate hyperspectral',false)
];

test('full original descriptions are indexed beyond 160 characters',()=>{
  const [result]=searchSkills(['calibrate hyperspectral'],inventory);
  assert.equal(result.matches[0].name,'tail-match');
  assert.match(result.matches[0].summary,/hyperspectral/);
  assert.ok(!result.matches.some(hit=>hit.name==='hidden'));
});

test('CCFA prerequisites have the original ordered bootstrap',()=>{
  const [result]=searchSkills(['这个科研 idea 靠谱吗'],inventory);
  assert.equal(result.matches[0].name,'ccf-idea-reviewer');
  assert.deepEqual(result.matches[0].loadFirst.map(x=>x.name),['ccf-humanization','ccf-common']);
});

test('Chinese and English queries resolve independent parts of a task',()=>{
  const result=searchSkills(['draft a paper introduction','润色英文论文','论文审稿','相关工作文献检索'],inventory);
  assert.deepEqual(result.map(x=>x.matches[0].name),['paper-writer','paper-polish','ccf-paper-reviewer','ccf-literature-searcher']);
});

test('recognizes specific scientific, office and platform tasks',()=>{
  const result=searchSkills(['科研绘图','PPT 幻灯片','Word 文档','飞书知识库 Wiki','灵眸平台开发','reverse engineering'],inventory);
  assert.deepEqual(result.map(x=>x.matches[0].name),
    ['nature-figure','presentation-skill','office-docx','lark-wiki','liminalos-development','reverse-engineer-anything']);
});

test('unknown queries and excluded metadata do not disclose an inventory',()=>{
  assert.deepEqual(searchSkills(['zqxvsyntheticnohit991','hidden'],inventory).map(x=>x.matches),[[],[]]);
});

test('filters only catalog proposals and keeps explicit invocation, flags and rejection intact',()=>{
  const explicit={source:{kind:'skill-invocation'}};
  const user={source:{kind:'user'}};
  const catalog={source:{kind:'skill-catalog'}};
  const decision={kind:'enter',startsRequestSeries:true,messages:[catalog,user,explicit]};
  assert.deepEqual(withoutCatalog(decision),{...decision,messages:[user,explicit]});
  assert.equal(decision.messages.length,3);
  const rejected={kind:'reject'};
  assert.equal(withoutCatalog(rejected),rejected);
});
