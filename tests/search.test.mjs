import test from 'node:test';
import assert from 'node:assert/strict';
import {searchTools,reconcileSearchBinding} from '../src/index.mjs';

const tools = [
  {name:'mcp__github__get_commit',description:'Read a git commit by SHA or ref.'},
  {name:'mcp__github__create_branch',description:'Create a git branch from a commit.'},
  {name:'mcp__rea__inspect_byte_entropy',description:'Read file byte entropy.'}
];

test('prefer explicit service and omit mutating results for read intent',()=>{
  assert.deepEqual(searchTools('GitHub 只读查询 commit',tools),[tools[0]]);
});

test('exact lookup retains existing capabilities',()=>{
  assert.deepEqual(searchTools(tools[1].name,tools),[tools[1]]);
});

test('does not fall through to another service when GitHub is unavailable',()=>{
  assert.deepEqual(searchTools('GitHub read branch',tools.slice(2)),[]);
});

test('can find the read-only REA entropy tool',()=>{
  assert.deepEqual(searchTools('REA inspect byte entropy',tools),[tools[2]]);
});

test('limits results and returns no matches for unrelated terms',()=>{
  assert.deepEqual(searchTools('weather',tools),[]);
  assert.equal(searchTools('read',tools,1).length,1);
});


test('same-agent preset switches dispose each former restriction and reattach once',()=>{
  const bindings=new Map(),agent={}, events=[];
  const attach=()=>{events.push('attach');return ()=>events.push('dispose');};
  for(const active of [true,true,false,false,true,false]){
    reconcileSearchBinding(bindings,agent,active,attach);
    assert.equal(bindings.has(agent),active);
  }
  assert.deepEqual(events,['attach','dispose','attach','dispose']);
});
