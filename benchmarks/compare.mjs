import {readFileSync} from 'node:fs';
export const median=values=>{
  const list=[...values].sort((a,b)=>a-b), middle=Math.floor(list.length/2);
  return list.length?list.length%2?list[middle]:(list[middle-1]+list[middle])/2:null;
};
const sum=(rows,index)=>rows.reduce((n,row)=>n+row[index],0);
const totals=rows=>{
  const miss=sum(rows,2),hit=sum(rows,3),write=sum(rows,4);
  return {input:miss+hit+write,miss,hit,write,output:sum(rows,5),cachePct:miss+hit+write?100*hit/(miss+hit+write):null};
};
const file=process.argv[2];
if(!file||file==='--help'){
  console.log('Usage: node benchmarks/compare.mjs <public-data-or-local-benchmark.json>');
  process.exitCode=file?0:2;
}else{
  const {runs}=JSON.parse(readFileSync(file,'utf8'));
  const scenarios=Object.groupBy(runs,row=>[row.scenario??'fixture',row.mode,row.preset,row.cache??'unspecified'].join('/'));
  const result=Object.entries(scenarios).map(([group,rows])=>{
    const samples=rows.map(r=>{
      const usage=r.usage??[];
      return {run:r.run,success:r.success,elapsedMs:r.elapsedMs??null,searches:r.searchCalls??null,skillLoads:r.skillLoads??null,
        tools:r.requests?.[0]?.tools??null,skillCatalogBytes:r.skillCatalogBytes??null,
        observedRequests:r.wire?.length?r.wire:r.requests??[],
        turns:Object.fromEntries([...new Set(usage.map(x=>x[0]))].map(turn=>[turn,totals(usage.filter(x=>x[0]===turn))])),
        totals:usage.length?totals(usage):null};
    });
    return {group,samples,successRate:samples.filter(x=>x.success).length/samples.length,
      medianInput:median(samples.flatMap(x=>x.totals?[x.totals.input]:[])),
      medianMiss:median(samples.flatMap(x=>x.totals?[x.totals.miss]:[])),
      medianElapsedMs:median(samples.flatMap(x=>Number.isFinite(x.elapsedMs)?[x.elapsedMs]:[]))};
  });
  console.log(JSON.stringify(result,null,2));
}
